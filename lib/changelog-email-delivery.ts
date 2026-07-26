import { escapeEmailHtml, renderEmailMarkdown, sendEmail } from "@/lib/email";
import { captureError } from "@/lib/monitor";
import { prisma } from "@/lib/prisma";
import { createSubscriptionToken } from "@/lib/subscription-token";

export async function deliverReleaseEmails(postId: string) {
  const post = await prisma.changelogPost.findFirst({
    where: { id: postId, status: "PUBLISHED" },
    include: {
      project: {
        select: {
          name: true,
          slug: true,
          changelogSubscribers: {
            where: { status: "ACTIVE" },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
  });
  if (!post) return { sent: 0, skipped: 0, failed: 0 };

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
  if (!appUrl) throw new Error("NEXT_PUBLIC_APP_URL is required for release emails");
  const releaseUrl = `${appUrl}/changelog/${post.project.slug}`;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const subscriber of post.project.changelogSubscribers) {
    const existing = await prisma.changelogEmailDelivery.findUnique({
      where: { subscriberId_postId: { subscriberId: subscriber.id, postId: post.id } },
      select: { status: true },
    });
    if (existing?.status === "SENT") {
      skipped += 1;
      continue;
    }

    await prisma.changelogEmailDelivery.upsert({
      where: { subscriberId_postId: { subscriberId: subscriber.id, postId: post.id } },
      create: { subscriberId: subscriber.id, postId: post.id, status: "PENDING" },
      update: {},
    });
    const leaseDeadline = new Date(Date.now() - 10 * 60 * 1000);
    const claim = await prisma.changelogEmailDelivery.updateMany({
      where: {
        subscriberId: subscriber.id,
        postId: post.id,
        OR: [
          { status: { in: ["PENDING", "FAILED"] } },
          { status: "PROCESSING", updatedAt: { lt: leaseDeadline } },
        ],
      },
      data: { status: "PROCESSING", attempts: { increment: 1 }, errorMessage: null },
    });
    if (claim.count !== 1) {
      skipped += 1;
      continue;
    }

    const unsubscribeToken = createSubscriptionToken(subscriber.id, "unsubscribe");
    const unsubscribeUrl = `${appUrl}/api/changelog/subscriptions/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`;
    const metadata = [post.version, post.publishedAt?.toISOString().slice(0, 10)].filter(Boolean).join(" | ");

    try {
      await sendEmail({
        to: subscriber.email,
        subject: `${post.project.name}: ${post.title}`,
        idempotencyKey: `mergeecho-release-${post.id}-${subscriber.id}`,
        text: `${post.title}\n${metadata ? `${metadata}\n` : ""}\n${post.bodyMarkdown}\n\nView all updates: ${releaseUrl}\nUnsubscribe: ${unsubscribeUrl}`,
        html: `<h1>${escapeEmailHtml(post.title)}</h1>${metadata ? `<p>${escapeEmailHtml(metadata)}</p>` : ""}${renderEmailMarkdown(post.bodyMarkdown)}<p><a href="${escapeEmailHtml(releaseUrl)}">View all updates</a></p><hr><p><a href="${escapeEmailHtml(unsubscribeUrl)}">Unsubscribe</a></p>`,
      });
      await prisma.changelogEmailDelivery.update({
        where: { subscriberId_postId: { subscriberId: subscriber.id, postId: post.id } },
        data: { status: "SENT", sentAt: new Date(), errorMessage: null },
      });
      sent += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await prisma.changelogEmailDelivery.update({
        where: { subscriberId_postId: { subscriberId: subscriber.id, postId: post.id } },
        data: { status: "FAILED", errorMessage: message.slice(0, 2_000) },
      });
      captureError(error instanceof Error ? error : new Error(message), {
        operation: "deliver_release_email",
        postId: post.id,
        subscriberId: subscriber.id,
      });
      failed += 1;
    }
  }

  if (failed > 0) throw new Error(`${failed} release email deliveries failed`);
  return { sent, skipped, failed };
}
