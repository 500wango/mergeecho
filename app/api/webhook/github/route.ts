import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyGitHubWebhookSignature } from "@/lib/github";
import { inngest } from "@/lib/inngest";
import { Prisma } from "@/app/generated/prisma/client";

export async function POST(req: NextRequest) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;

  if (!secret) {
    console.error("GITHUB_WEBHOOK_SECRET is not configured");
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  // Read raw body for signature verification
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");
  const githubEvent = req.headers.get("x-github-event");
  const deliveryId = req.headers.get("x-github-delivery");

  // Verify signature
  if (!verifyGitHubWebhookSignature(rawBody, signature, secret)) {
    console.warn("Invalid GitHub webhook signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // Parse payload
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  // We are primarily interested in merged pull requests
  if (githubEvent !== "pull_request") {
    // Acknowledge other events quickly but do nothing
    return NextResponse.json({ received: true, ignored: true });
  }

  if (!isGitHubWebhookPayload(payload)) {
    return NextResponse.json({ error: "Invalid GitHub webhook payload" }, { status: 400 });
  }

  const action = payload.action;
  const pullRequest = payload.pull_request;

  // Only process merged PRs
  if (action !== "closed" || !pullRequest?.merged) {
    return NextResponse.json({ received: true, ignored: "not a merged PR" });
  }

  const repoFullName = payload.repository?.full_name;
  const installationId = payload.installation?.id;

  if (!repoFullName || !installationId) {
    return NextResponse.json({ error: "Missing repo or installation data" }, { status: 400 });
  }

  // Find the project that has this repository integrated
  const integration = await prisma.repositoryIntegration.findFirst({
    where: {
      repoFullName,
      githubInstallationId: String(installationId),
      isActive: true,
    },
    include: { project: true },
  });

  if (!integration) {
    // Not tracking this repo (or app not connected to a project yet)
    return NextResponse.json({ received: true, ignored: "no matching integration" });
  }

  // Idempotency: check if we already processed this GitHub delivery / event
  let sourceEvent = deliveryId
    ? await prisma.sourceEvent.findUnique({ where: { githubEventId: deliveryId } })
    : null;
  const wasDuplicate = Boolean(sourceEvent);

  if (!sourceEvent) {
    try {
      sourceEvent = await prisma.sourceEvent.create({
        data: {
          projectId: integration.projectId,
          eventType: "WEBHOOK",
          githubEventId: deliveryId || undefined,
          repoFullName,
          githubInstallationId: String(installationId),
          pullNumber: pullRequest.number,
          payload: payload as Prisma.InputJsonValue,
          processedAt: null,
        },
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002" || !deliveryId) {
        throw error;
      }
      sourceEvent = await prisma.sourceEvent.findUnique({ where: { githubEventId: deliveryId } });
      if (!sourceEvent) throw error;
    }
  }

  // Trigger async processing via Inngest (fire and forget)
  // This keeps the webhook response under 3 seconds
  await inngest.send({
    id: `github-pr-merged:${sourceEvent.id}`,
    name: "github/pr.merged",
    data: {
      sourceEventId: sourceEvent.id,
      projectId: integration.projectId,
      repoFullName,
      pullNumber: pullRequest.number,
      installationId,
      retryKey: `initial:${sourceEvent.id}`,
    },
  });

  // Important: return 200 quickly
  return NextResponse.json({ received: true, sourceEventId: sourceEvent.id, duplicate: wasDuplicate });
}

// GitHub sometimes sends a ping on first setup
export async function GET() {
  return NextResponse.json({ ok: true, message: "MergeEcho GitHub webhook endpoint" });
}

type GitHubWebhookPayload = {
  action?: string;
  pull_request?: { merged?: boolean; number?: number };
  repository?: { full_name?: string };
  installation?: { id?: number };
};

function isGitHubWebhookPayload(value: unknown): value is GitHubWebhookPayload {
  return typeof value === "object" && value !== null;
}
