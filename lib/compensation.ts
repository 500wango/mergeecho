import { Prisma, type RepositoryIntegration } from "@/app/generated/prisma/client";
import {
  getInstallationOctokit,
  scanMissedMergedPRs,
  scanRecentCommits,
  type CommitData,
  type PRData,
} from "@/lib/github";
import { inngest } from "@/lib/inngest";
import { prisma } from "@/lib/prisma";

type ScannableIntegration = Pick<
  RepositoryIntegration,
  "id" | "projectId" | "githubInstallationId" | "repoFullName" | "isActive" | "sourceMode" | "watchedBranches"
>;

export type CompensationScanResult = {
  integrationId: string;
  repository: string;
  queued: number;
  skipped?: string;
};

/**
 * Queues source changes missed by webhooks. Every scan event gets a stable
 * idempotency key, so a cron run and a manual retry cannot queue it twice.
 */
export async function queueMissedMergedPrsForIntegration(
  integration: ScannableIntegration,
  lookbackDays = 7,
  maxChanges?: number,
  backfillRunId?: string,
): Promise<CompensationScanResult> {
  if (!integration.isActive || !integration.githubInstallationId || integration.repoFullName.startsWith("__installation_")) {
    return { integrationId: integration.id, repository: integration.repoFullName, queued: 0, skipped: "integration is incomplete" };
  }

  const [owner, repo] = integration.repoFullName.split("/");
  const installationId = Number(integration.githubInstallationId);
  if (!owner || !repo || !Number.isSafeInteger(installationId)) {
    return { integrationId: integration.id, repository: integration.repoFullName, queued: 0, skipped: "repository configuration is invalid" };
  }
  if (maxChanges !== undefined && maxChanges <= 0) {
    return { integrationId: integration.id, repository: integration.repoFullName, queued: 0, skipped: "no AI generations remaining" };
  }

  const octokit = await getInstallationOctokit(installationId);
  const since = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);
  if (integration.sourceMode === "DIRECT_COMMITS") {
    return queueMissedDirectCommits(
      integration,
      octokit,
      owner,
      repo,
      installationId,
      since,
      maxChanges,
      backfillRunId,
    );
  }

  const existingEvents = await prisma.sourceEvent.findMany({
    where: { projectId: integration.projectId },
    select: { payload: true },
  });
  const existingUrls = existingEvents.map((event) => getPullRequestUrl(event.payload)).filter((url): url is string => Boolean(url));
  const missed = await scanMissedMergedPRs(octokit, owner, repo, since, existingUrls, maxChanges);

  let queued = 0;
  for (const prData of missed) {
    const scanEventId = `compensation:${integration.id}:${prData.number}`;
    const alreadyQueued = await prisma.sourceEvent.findUnique({ where: { githubEventId: scanEventId } });
    if (alreadyQueued) continue;

    let sourceEvent: { id: string };
    try {
      sourceEvent = await prisma.sourceEvent.create({
        data: {
          projectId: integration.projectId,
          eventType: "SCAN",
          githubEventId: scanEventId,
          repoFullName: integration.repoFullName,
          githubInstallationId: integration.githubInstallationId,
          pullNumber: prData.number,
          backfillRunId,
          payload: toScanPayload(prData),
        },
        select: { id: true },
      });
    } catch (error) {
      // The read above is only an optimization: a manual scan and the daily
      // cron may race after it. The unique event key is the actual guard.
      if (isUniqueConstraintError(error)) continue;
      throw error;
    }

    await inngest.send({
      id: `compensation-pr:${sourceEvent.id}`,
      name: "github/pr.merged",
      data: {
        sourceEventId: sourceEvent.id,
        projectId: integration.projectId,
        repoFullName: integration.repoFullName,
        pullNumber: prData.number,
        installationId,
        retryKey: `scan:${sourceEvent.id}`,
      },
    });
    queued++;
  }

  return { integrationId: integration.id, repository: integration.repoFullName, queued };
}

async function queueMissedDirectCommits(
  integration: ScannableIntegration,
  octokit: Awaited<ReturnType<typeof getInstallationOctokit>>,
  owner: string,
  repo: string,
  installationId: number,
  since: Date,
  maxChanges: number | undefined,
  backfillRunId: string | undefined,
): Promise<CompensationScanResult> {
  const existingEvents = await prisma.sourceEvent.findMany({
    where: { projectId: integration.projectId, commitSha: { not: null } },
    select: { commitSha: true },
  });
  const existingCommitShas = existingEvents.flatMap((event) => event.commitSha ? [event.commitSha] : []);
  const branches = integration.watchedBranches.length > 0 ? integration.watchedBranches : ["main"];
  let queued = 0;

  for (const branch of branches) {
    const remaining = maxChanges === undefined ? undefined : Math.max(maxChanges - queued, 0);
    if (remaining === 0) break;
    const commits = await scanRecentCommits(octokit, owner, repo, branch, since, existingCommitShas, remaining);

    for (const commitData of commits) {
      const scanEventId = `commit-scan:${integration.id}:${commitData.sha}`;
      try {
        const sourceEvent = await prisma.sourceEvent.create({
          data: {
            projectId: integration.projectId,
            eventType: "COMMIT",
            githubEventId: scanEventId,
            repoFullName: integration.repoFullName,
            githubInstallationId: integration.githubInstallationId,
            commitSha: commitData.sha,
            backfillRunId,
            payload: toCommitScanPayload(commitData, integration.repoFullName),
          },
          select: { id: true },
        });
        await inngest.send({
          id: `compensation-commit:${sourceEvent.id}`,
          name: "github/commit.pushed",
          data: {
            sourceEventId: sourceEvent.id,
            projectId: integration.projectId,
            repoFullName: integration.repoFullName,
            commitSha: commitData.sha,
            branch,
            installationId,
            retryKey: `scan:${sourceEvent.id}`,
          },
        });
        queued++;
      } catch (error) {
        if (isUniqueConstraintError(error)) continue;
        throw error;
      }
    }
  }

  return { integrationId: integration.id, repository: integration.repoFullName, queued };
}

export async function runCompensationScan() {
  const integrations = await prisma.repositoryIntegration.findMany({
    where: { isActive: true },
    select: {
      id: true,
      projectId: true,
      githubInstallationId: true,
      repoFullName: true,
      isActive: true,
      sourceMode: true,
      watchedBranches: true,
    },
  });

  const results: Array<CompensationScanResult & { error?: string }> = [];
  for (const integration of integrations) {
    try {
      results.push(await queueMissedMergedPrsForIntegration(integration));
    } catch (error) {
      results.push({
        integrationId: integration.id,
        repository: integration.repoFullName,
        queued: 0,
        error: error instanceof Error ? error.message : "Compensation scan failed",
      });
    }
  }

  return {
    integrations: results.length,
    queued: results.reduce((total, result) => total + result.queued, 0),
    failures: results.filter((result) => result.error).length,
    results,
  };
}

function toScanPayload(prData: PRData): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify({
    pull_request: {
      ...prData,
      html_url: prData.htmlUrl,
      base: { ref: prData.baseRef },
      labels: prData.labels.map((name) => ({ name })),
    },
  })) as Prisma.InputJsonValue;
}

function toCommitScanPayload(commitData: CommitData, repoFullName: string): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify({
    ref: `refs/heads/${commitData.branch}`,
    commit: {
      id: commitData.sha,
      message: commitData.message,
      timestamp: commitData.committedAt,
      url: commitData.htmlUrl,
    },
    repository: { full_name: repoFullName },
  })) as Prisma.InputJsonValue;
}

function getPullRequestUrl(payload: Prisma.JsonValue | null | undefined) {
  if (!isJsonObject(payload) || !isJsonObject(payload.pull_request)) return undefined;
  const pullRequest = payload.pull_request;
  if (typeof pullRequest.html_url === "string") return pullRequest.html_url;
  return typeof pullRequest.htmlUrl === "string" ? pullRequest.htmlUrl : undefined;
}

function isJsonObject(value: Prisma.JsonValue | null | undefined): value is Prisma.JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
