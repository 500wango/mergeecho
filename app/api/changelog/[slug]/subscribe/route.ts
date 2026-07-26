import { escapeEmailHtml, sendEmail } from "@/lib/email";
import { captureError } from "@/lib/monitor";
import { prisma } from "@/lib/prisma";
import { getClientIP, rateLimit } from "@/lib/rate-limit";
import { createSubscriptionToken } from "@/lib/subscription-token";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const SubscriptionSchema = z.object({
  email: z.string().trim().email().max(320),
});

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const parsed = SubscriptionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  const limit = await rateLimit(`changelog-subscribe:${getClientIP(request)}:${email}`, {
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.success) {
    return NextResponse.json({ error: "Too many subscription attempts. Try again later." }, { status: 429 });
  }

  const { slug } = await params;
  const project = await prisma.project.findUnique({ where: { slug }, select: { id: true, name: true } });
  if (!project) return NextResponse.json({ error: "Changelog not found." }, { status: 404 });

  const existingSubscriber = await prisma.changelogSubscriber.findUnique({
    where: { projectId_email: { projectId: project.id, email } },
    select: { status: true },
  });
  if (existingSubscriber?.status === "ACTIVE") {
    return NextResponse.json({ success: true });
  }

  const subscriber = await prisma.changelogSubscriber.upsert({
    where: { projectId_email: { projectId: project.id, email } },
    create: { projectId: project.id, email, status: "PENDING" },
    update: { status: "PENDING", verifiedAt: null },
  });
  const token = createSubscriptionToken(subscriber.id, "confirm");
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/$/, "");
  const confirmationUrl = `${appUrl}/api/changelog/subscriptions/confirm?token=${encodeURIComponent(token)}`;

  try {
    await sendEmail({
      to: email,
      subject: `Confirm updates from ${project.name}`,
      text: `Confirm your subscription to ${project.name} updates: ${confirmationUrl}`,
      html: `<p>Confirm your subscription to <strong>${escapeEmailHtml(project.name)}</strong> updates.</p><p><a href="${escapeEmailHtml(confirmationUrl)}">Confirm subscription</a></p><p>If you did not request this, you can ignore this email.</p>`,
    });
  } catch (error) {
    captureError(error instanceof Error ? error : new Error(String(error)), {
      operation: "send_subscription_confirmation",
      projectId: project.id,
    });
    return NextResponse.json({ error: "The confirmation email could not be sent. Try again shortly." }, { status: 503 });
  }

  return NextResponse.json({ success: true });
}
