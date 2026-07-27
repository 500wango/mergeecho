import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@/app/generated/prisma/client";
import { verifyGitHubWebhookSignature } from "@/lib/github";
import { inngest } from "@/lib/inngest";
import { prisma } from "@/lib/prisma";

const ZERO_SHA = "0000000000000000000000000000000000000000";
const MAX_DIRECT_PUSH_COMMITS = 10;

export async function POST(req: NextRequest) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) {
    console.error("GITHUB_WEBHOOK_SECRET is not configured");
    return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");
  const githubEvent = req.headers.get("x-github-event");
  const deliveryId = req.headers.get("x-github-delivery");
  if (!verifyGitHubWebhookSignature(rawBody, signature, secret)) {
    console.warn("Invalid GitHub webhook signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: GitHubWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as GitHubWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  // GitHub sends ping and installation events that do not carry a repository.
  // Acknowledge them so App configuration checks remain healthy.
  if (githubEvent !== "pull_request" && githubEvent !== "push") {
    return NextResponse.json({ received: true, ignored: "unsupported event" });
  }

  const repoFullName = payload.repository?.full_name;
  const installationId = payload.installation?.id;
  if (!repoFullName || !installationId) {
    return NextResponse.json({ error: "Missing repo or installation data" }, { status: 400 });
  }

  const integration = await prisma.repositoryIntegration.findFirst({
    where: {
      repoFullName,
      githubInstallationId: String(installationId),
      isActive: true,
    },
  });
  if (!integration) return NextResponse.json({ received: true, ignored: "no matching integration" });

  if (githubEvent === "pull_request") {
    return handleMergedPullRequest(payload, deliveryId, integration, repoFullName, installationId);
  }
  return handleDirectPush(payload, integration, repoFullName, installationId);
}

async function handleMergedPullRequest(
  payload: GitHubWebhookPayload,
  deliveryId: string | null,
  integration: { id: string; projectId: string; sourceMode: "PR_MERGES" | "DIRECT_COMMITS" },
  repoFullName: string,
  installationId: number,
) {
  if (integration.sourceMode !== "PR_MERGES") {
    return NextResponse.json({ received: true, ignored: "repository listens for direct commits" });
  }
  const pullRequest = payload.pull_request;
  if (payload.action !== "closed" || !pullRequest?.merged || !pullRequest.number) {
    return NextResponse.json({ received: true, ignored: "not a merged PR" });
  }

  const sourceEvent = await createSourceEvent({
    projectId: integration.projectId,
    eventType: "WEBHOOK",
    githubEventId: deliveryId || undefined,
    repoFullName,
    githubInstallationId: String(installationId),
    pullNumber: pullRequest.number,
    payload,
  });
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
  return NextResponse.json({ received: true, sourceEventId: sourceEvent.id });
}

async function handleDirectPush(
  payload: GitHubWebhookPayload,
  integration: {
    id: string;
    projectId: string;
    sourceMode: "PR_MERGES" | "DIRECT_COMMITS";
    watchedBranches: string[];
  },
  repoFullName: string,
  installationId: number,
) {
  if (integration.sourceMode !== "DIRECT_COMMITS") {
    return NextResponse.json({ received: true, ignored: "repository listens for merged PRs" });
  }
  const branch = payload.ref?.startsWith("refs/heads/") ? payload.ref.slice("refs/heads/".length) : null;
  if (!branch || payload.deleted || !integration.watchedBranches.includes(branch)) {
    return NextResponse.json({ received: true, ignored: "branch is not watched" });
  }

  const commits = (payload.commits || [])
    .filter((commit) => commit.id && commit.id !== ZERO_SHA)
    .slice(-MAX_DIRECT_PUSH_COMMITS);
  if (commits.length === 0 && payload.after && payload.after !== ZERO_SHA) {
    commits.push({ id: payload.after, message: payload.head_commit?.message });
  }
  if (commits.length === 0) return NextResponse.json({ received: true, ignored: "no commits" });

  let queued = 0;
  for (const commit of commits) {
    const sourceEvent = await createSourceEvent({
      projectId: integration.projectId,
      eventType: "COMMIT",
      githubEventId: `commit:${integration.id}:${commit.id}`,
      repoFullName,
      githubInstallationId: String(installationId),
      commitSha: commit.id,
      payload: { ...payload, commitSha: commit.id } as Prisma.InputJsonValue,
    });
    if (!sourceEvent.created) continue;
    await inngest.send({
      id: `github-commit-pushed:${sourceEvent.id}`,
      name: "github/commit.pushed",
      data: {
        sourceEventId: sourceEvent.id,
        projectId: integration.projectId,
        repoFullName,
        commitSha: commit.id,
        branch,
        installationId,
        retryKey: `initial:${sourceEvent.id}`,
      },
    });
    queued++;
  }
  return NextResponse.json({ received: true, queued });
}

async function createSourceEvent(data: Prisma.SourceEventUncheckedCreateInput & { githubEventId?: string }) {
  try {
    const event = await prisma.sourceEvent.create({ data });
    return { ...event, created: true };
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002" || !data.githubEventId) throw error;
    const event = await prisma.sourceEvent.findUnique({ where: { githubEventId: data.githubEventId } });
    if (!event) throw error;
    return { ...event, created: false };
  }
}

// GitHub sometimes sends a ping on first setup.
export async function GET() {
  return NextResponse.json({ ok: true, message: "MergeEcho GitHub webhook endpoint" });
}

type GitHubWebhookPayload = {
  action?: string;
  pull_request?: { merged?: boolean; number?: number };
  repository?: { full_name?: string };
  installation?: { id?: number };
  ref?: string;
  after?: string;
  deleted?: boolean;
  commits?: Array<{ id?: string; message?: string }>;
  head_commit?: { id?: string; message?: string };
};
