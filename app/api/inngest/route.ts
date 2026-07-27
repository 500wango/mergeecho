import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest";
import { prisma } from "@/lib/prisma";
import {
  getInstallationOctokit,
  fetchCommitData,
  fetchPullRequestData,
  createDiffSummary,
  createCommitSummary,
} from "@/lib/github";
import { generateCandidatesForSourceEvent } from "@/lib/ai";
import { Prisma } from "@/app/generated/prisma/client";
import { captureError } from "@/lib/monitor";
import { publishChangelogDraft } from "@/lib/publishing";
import {
  queueMissedMergedPrsForIntegration,
  runCompensationScan,
} from "@/lib/compensation";
import { INITIAL_BACKFILL_LOOKBACK_DAYS } from "@/lib/initial-backfill";
import { getRepositoryIgnoreReason, getRepositoryIgnoreRules } from "@/lib/repository-filters";
import { deliverReleaseEmails } from "@/lib/changelog-email-delivery";
import {
  markBackfillRunFailed,
  markBackfillRunRunning,
  refreshBackfillRun,
  refreshBackfillRunForSourceEvent,
} from "@/lib/backfill-run";
import { aggregateCandidatesIntoAutomaticDraft } from "@/lib/automatic-release-draft";

type MergedPREventData = {
  sourceEventId: string;
  projectId: string;
  repoFullName: string;
  pullNumber: number;
  installationId: number;
  retryKey: string;
};

type DirectCommitEventData = {
  sourceEventId: string;
  projectId: string;
  repoFullName: string;
  commitSha: string;
  branch: string;
  installationId: number;
  retryKey: string;
};

type RepositoryConnectedEventData = {
  integrationId: string;
  projectId: string;
  maxPullRequests: number;
  scanKey: string;
  backfillRunId: string;
};

type InngestStep = {
  run<T>(id: string, handler: () => Promise<T>): Promise<T>;
};

type MergedPRContext = {
  event: { data: MergedPREventData };
  step: InngestStep;
};

type DirectCommitContext = {
  event: { data: DirectCommitEventData };
  step: InngestStep;
};

type RepositoryConnectedContext = {
  event: { data: RepositoryConnectedEventData };
  step: InngestStep;
};

// This is the Inngest serve handler for Next.js App Router
export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    // A newly connected repository should demonstrate the product immediately.
    // The scan runs off the request path and creates the same source events as
    // the daily recovery scan, so all evidence and quota handling stay shared.
    inngest.createFunction(
      {
        id: "backfill-connected-repository",
        name: "Backfill Recent Repository Changes After Connection",
        triggers: [{ event: "github/repository.connected" }],
        retries: 2,
        idempotency: "event.data.scanKey",
      },
      async ({ event, step }: RepositoryConnectedContext) => {
        await step.run("mark-backfill-running", () => markBackfillRunRunning(event.data.backfillRunId));
        const integration = await step.run("load-connected-repository", async () => (
          prisma.repositoryIntegration.findFirst({
            where: {
              id: event.data.integrationId,
              projectId: event.data.projectId,
              isActive: true,
            },
            select: {
              id: true,
              projectId: true,
              githubInstallationId: true,
              repoFullName: true,
              isActive: true,
              sourceMode: true,
              watchedBranches: true,
            },
          })
        ));

        if (!integration) {
          await step.run("mark-backfill-unavailable", () => (
            markBackfillRunFailed(event.data.backfillRunId, "Repository is no longer connected")
          ));
          return { queued: 0, skipped: "repository is no longer connected" };
        }

        try {
          const result = await step.run("queue-recent-merged-prs", () => (
            queueMissedMergedPrsForIntegration(
              integration,
              INITIAL_BACKFILL_LOOKBACK_DAYS,
              event.data.maxPullRequests,
              event.data.backfillRunId,
            )
          ));
          await step.run("refresh-backfill-run", () => refreshBackfillRun(event.data.backfillRunId));
          return result;
        } catch (error) {
          const message = error instanceof Error ? error.message : "Initial repository scan failed";
          await markBackfillRunFailed(event.data.backfillRunId, message);
          throw error;
        }
      },
    ),
    // Process a merged PR after webhook received it
    inngest.createFunction(
      {
        id: "process-merged-pr", 
        name: "Process Merged PR and create SourceEvidence",
        triggers: [{ event: "github/pr.merged" }],
        retries: 3,
        // The initial delivery and a deliberate manual retry need different
        // keys. GitHub duplicate deliveries still share the initial key.
        idempotency: "event.data.retryKey",
      },
      async (ctx: MergedPRContext) => {
        const { event, step } = ctx;
        const { sourceEventId, projectId, repoFullName, pullNumber, installationId } = event.data;

        try {
          await step.run("mark-processing", async () => {
            await prisma.sourceEvent.update({
              where: { id: sourceEventId },
              data: {
                processingStatus: "PROCESSING",
                processingAttempts: { increment: 1 },
                processingStartedAt: new Date(),
                lastError: null,
                processedAt: null,
              },
            });
          });

          // Step 1: Apply filters. An event is marked completed only after every
          // downstream step succeeds, so failures remain visible and recoverable.
          const filterResult = await step.run("apply-filters", async () => {
            const integration = await prisma.repositoryIntegration.findFirst({
              where: {
                projectId,
                repoFullName,
                githubInstallationId: String(installationId),
                sourceMode: "PR_MERGES",
                isActive: true,
              },
            });

            if (!integration) return { shouldProcess: false, reason: "repository is no longer connected" };

            const sourceEvent = await prisma.sourceEvent.findUnique({ where: { id: sourceEventId } });
            const pr = sourceEvent?.payload as {
              pull_request?: {
                base?: { ref?: string };
                labels?: Array<{ name?: string }>;
                title?: string;
                body?: string | null;
                user?: { login?: string };
              };
            } | undefined;
            const branch = pr?.pull_request?.base?.ref || "main";
            const labels = (pr?.pull_request?.labels || []).flatMap((label) => label.name ? [label.name] : []);

            if (integration.watchedBranches.length > 0 && !integration.watchedBranches.includes(branch)) {
              return { shouldProcess: false, reason: `branch ${branch} is not watched` };
            }
            if (integration.labelFilters.length > 0 && !labels.some((label) => integration.labelFilters.includes(label))) {
              return { shouldProcess: false, reason: "PR does not have a required label" };
            }
            const ignoreReason = getRepositoryIgnoreReason(getRepositoryIgnoreRules(integration.ignoreRules), {
              title: pr?.pull_request?.title,
              body: pr?.pull_request?.body,
              labels,
              author: pr?.pull_request?.user?.login,
            });
            if (ignoreReason) return { shouldProcess: false, reason: ignoreReason };

            return { shouldProcess: true, reason: null };
          });

          if (!filterResult.shouldProcess) {
            await step.run("mark-ignored", async () => {
              await prisma.sourceEvent.update({
                where: { id: sourceEventId },
                data: {
                  processingStatus: "IGNORED",
                  lastError: filterResult.reason,
                  processedAt: new Date(),
                },
              });
            });
            await step.run("refresh-backfill-after-ignore", () => refreshBackfillRunForSourceEvent(sourceEventId));
            return { success: true, ignored: filterResult.reason };
          }

          // Step 2: Extract PR data using GitHub API
          const prData = await step.run("fetch-pr-data", async () => {
            const octokit = await getInstallationOctokit(installationId);
            const [owner, repo] = repoFullName.split("/");
            return await fetchPullRequestData(octokit, owner, repo, pullNumber);
          });

          const contentIgnoreReason = await step.run("apply-content-filters", async () => {
            const integration = await prisma.repositoryIntegration.findFirst({
              where: {
                projectId,
                repoFullName,
                githubInstallationId: String(installationId),
                sourceMode: "PR_MERGES",
                isActive: true,
              },
              select: { ignoreRules: true },
            });
            if (!integration) return "repository is no longer connected";
            return getRepositoryIgnoreReason(getRepositoryIgnoreRules(integration.ignoreRules), {
              title: prData.title,
              body: prData.body,
              labels: prData.labels,
              author: prData.author,
              files: prData.files.map((file) => file.filename),
            });
          });

          if (contentIgnoreReason) {
            await step.run("mark-content-ignored", async () => {
              await prisma.sourceEvent.update({
                where: { id: sourceEventId },
                data: {
                  processingStatus: "IGNORED",
                  lastError: contentIgnoreReason,
                  processedAt: new Date(),
                },
              });
            });
            await step.run("refresh-backfill-after-content-ignore", () => refreshBackfillRunForSourceEvent(sourceEventId));
            return { success: true, ignored: contentIgnoreReason };
          }

          // Step 3: Create SourceEvidence records
          const evidenceRecords = await step.run("create-evidence", async () => {
            // A step only receives its completion checkpoint after its handler
            // returns. Keep all evidence writes in one transaction so a failed
            // handler cannot leave a partial set that is duplicated on retry.
            return prisma.$transaction(async (tx) => {
              const expectedEvidenceCount = 2 + Math.min(prData.commits.length, 5);
              const existingEvidence = await tx.sourceEvidence.findMany({
                where: { sourceEventId },
                select: { id: true, evidenceType: true, title: true },
              });
              if (existingEvidence.length === expectedEvidenceCount) {
                return existingEvidence.map((evidence) => ({
                  id: evidence.id,
                  type: evidence.evidenceType,
                  title: evidence.title || evidence.evidenceType,
                }));
              }
              if (existingEvidence.length > 0) {
                // This can only be an interrupted earlier attempt: candidates
                // run in the following step, after this one has checkpointed.
                await tx.sourceEvidence.deleteMany({ where: { sourceEventId } });
              }

              const evidence: Array<{ id: string; type: string; title: string }> = [];
              const prEvidence = await tx.sourceEvidence.create({
                data: {
                  sourceEventId,
                  evidenceType: "PR",
                  githubUrl: prData.htmlUrl,
                  title: prData.title,
                  bodySnippet: prData.body ? prData.body.slice(0, 500) : null,
                  metadata: {
                    number: prData.number,
                    author: prData.author,
                    mergedAt: prData.mergedAt,
                    labels: prData.labels,
                  } as Prisma.InputJsonValue,
                },
              });
              evidence.push({ id: prEvidence.id, type: "PR", title: prEvidence.title || `PR #${prData.number}` });

              for (const commit of prData.commits.slice(0, 5)) {
                const commitEvidence = await tx.sourceEvidence.create({
                  data: {
                    sourceEventId,
                    evidenceType: "COMMIT",
                    githubUrl: `${prData.htmlUrl}/commits/${commit.sha}`,
                    title: commit.message.split("\n")[0],
                    metadata: { sha: commit.sha, author: commit.author },
                  },
                });
                evidence.push({ id: commitEvidence.id, type: "COMMIT", title: commitEvidence.title || commit.sha.slice(0, 7) });
              }

              const diffText = createDiffSummary(prData.files);
              const diffEvidence = await tx.sourceEvidence.create({
                data: {
                  sourceEventId,
                  evidenceType: "DIFF_SUMMARY",
                  title: `Changed ${prData.files.length} files`,
                  bodySnippet: diffText.slice(0, 800),
                  metadata: {
                    totalFiles: prData.files.length,
                    summary: diffText,
                  } as Prisma.InputJsonValue,
                },
              });
              evidence.push({ id: diffEvidence.id, type: "DIFF_SUMMARY", title: diffEvidence.title || "Diff summary" });

              return evidence;
            });
          });

          // Step 4: Generate ChangeCandidates using AI
          const aiResult = await step.run("generate-ai-candidates", async () => {
            const commitsSummary = createCommitSummary(prData.commits);
            const diffSummary = createDiffSummary(prData.files);

            return await generateCandidatesForSourceEvent({
              projectId,
              sourceEventId,
              evidenceIds: evidenceRecords.map((evidence) => evidence.id),
              evidenceReferences: evidenceRecords,
              prData: {
                ...prData,
                commitsSummary,
                diffSummary,
              },
            });
          });

          const automaticDraft = await step.run("aggregate-release-draft", () => (
            aggregateCandidatesIntoAutomaticDraft({
              projectId,
              candidateIds: aiResult.candidates.map((candidate) => candidate.id),
            })
          ));

          await step.run("log-completion", async () => {
            console.log(`[Inngest] Finished PR #${pullNumber}. Created ${aiResult.candidates.length} ChangeCandidates.`);
          });

          await step.run("mark-processed", async () => {
            await prisma.sourceEvent.update({
              where: { id: sourceEventId },
              data: { processingStatus: "COMPLETED", processedAt: new Date(), lastError: null },
            });
          });
          await step.run("refresh-backfill-after-completion", () => refreshBackfillRunForSourceEvent(sourceEventId));

          return {
            success: true,
            sourceEventId,
            evidenceCount: evidenceRecords.length,
            candidatesCreated: aiResult.candidates.length,
            automaticDraft,
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : "Unknown event processing error";
          await prisma.sourceEvent.updateMany({
            where: { id: sourceEventId },
            data: { processingStatus: "FAILED", lastError: message.slice(0, 2_000) },
          });
          await refreshBackfillRunForSourceEvent(sourceEventId);
          captureError(error instanceof Error ? error : new Error(message), { sourceEventId, projectId, pullNumber });
          throw error;
        }
      }
    ),

    // Process a direct commit pushed to a watched branch. It deliberately uses
    // the same evidence, AI quota, and release-draft flow as merged PRs.
    inngest.createFunction(
      {
        id: "process-direct-commit",
        name: "Process Direct Commit and create SourceEvidence",
        triggers: [{ event: "github/commit.pushed" }],
        retries: 3,
        idempotency: "event.data.retryKey",
      },
      async (ctx: DirectCommitContext) => {
        const { event, step } = ctx;
        const { sourceEventId, projectId, repoFullName, commitSha, branch, installationId } = event.data;

        try {
          await step.run("mark-processing", () => prisma.sourceEvent.update({
            where: { id: sourceEventId },
            data: {
              processingStatus: "PROCESSING",
              processingAttempts: { increment: 1 },
              processingStartedAt: new Date(),
              lastError: null,
              processedAt: null,
            },
          }));

          const filterResult = await step.run("apply-filters", async () => {
            const integration = await prisma.repositoryIntegration.findFirst({
              where: {
                projectId,
                repoFullName,
                githubInstallationId: String(installationId),
                sourceMode: "DIRECT_COMMITS",
                isActive: true,
              },
            });
            if (!integration) return { shouldProcess: false, reason: "repository is no longer configured for direct commits" };
            if (integration.watchedBranches.length > 0 && !integration.watchedBranches.includes(branch)) {
              return { shouldProcess: false, reason: `branch ${branch} is not watched` };
            }
            const sourceEvent = await prisma.sourceEvent.findUnique({ where: { id: sourceEventId }, select: { payload: true } });
            const payload = sourceEvent?.payload as { commit?: { message?: string }; sender?: { login?: string } } | undefined;
            const ignoreReason = getRepositoryIgnoreReason(getRepositoryIgnoreRules(integration.ignoreRules), {
              title: payload?.commit?.message,
              author: payload?.sender?.login,
            });
            return ignoreReason ? { shouldProcess: false, reason: ignoreReason } : { shouldProcess: true, reason: null };
          });

          if (!filterResult.shouldProcess) {
            await step.run("mark-ignored", () => prisma.sourceEvent.update({
              where: { id: sourceEventId },
              data: { processingStatus: "IGNORED", lastError: filterResult.reason, processedAt: new Date() },
            }));
            await step.run("refresh-backfill-after-ignore", () => refreshBackfillRunForSourceEvent(sourceEventId));
            return { success: true, ignored: filterResult.reason };
          }

          const commitData = await step.run("fetch-commit-data", async () => {
            const octokit = await getInstallationOctokit(installationId);
            const [owner, repo] = repoFullName.split("/");
            return fetchCommitData(octokit, owner, repo, commitSha, branch);
          });

          const contentIgnoreReason = await step.run("apply-content-filters", async () => {
            const integration = await prisma.repositoryIntegration.findFirst({
              where: { projectId, repoFullName, githubInstallationId: String(installationId), sourceMode: "DIRECT_COMMITS", isActive: true },
              select: { ignoreRules: true },
            });
            if (!integration) return "repository is no longer configured for direct commits";
            return getRepositoryIgnoreReason(getRepositoryIgnoreRules(integration.ignoreRules), {
              title: commitData.message,
              body: commitData.body,
              author: commitData.author,
              files: commitData.files.map((file) => file.filename),
            });
          });
          if (contentIgnoreReason) {
            await step.run("mark-content-ignored", () => prisma.sourceEvent.update({
              where: { id: sourceEventId },
              data: { processingStatus: "IGNORED", lastError: contentIgnoreReason, processedAt: new Date() },
            }));
            await step.run("refresh-backfill-after-content-ignore", () => refreshBackfillRunForSourceEvent(sourceEventId));
            return { success: true, ignored: contentIgnoreReason };
          }

          const evidenceRecords = await step.run("create-evidence", () => prisma.$transaction(async (tx) => {
            const existing = await tx.sourceEvidence.findMany({
              where: { sourceEventId },
              select: { id: true, evidenceType: true, title: true },
            });
            if (existing.length === 2) {
              return existing.map((evidence) => ({ id: evidence.id, type: evidence.evidenceType, title: evidence.title || evidence.evidenceType }));
            }
            if (existing.length > 0) await tx.sourceEvidence.deleteMany({ where: { sourceEventId } });
            const commitEvidence = await tx.sourceEvidence.create({
              data: {
                sourceEventId,
                evidenceType: "COMMIT",
                githubUrl: commitData.htmlUrl,
                title: commitData.message,
                bodySnippet: commitData.body?.slice(0, 500) || null,
                metadata: { sha: commitData.sha, author: commitData.author, committedAt: commitData.committedAt, branch } as Prisma.InputJsonValue,
              },
            });
            const diffText = createDiffSummary(commitData.files);
            const diffEvidence = await tx.sourceEvidence.create({
              data: {
                sourceEventId,
                evidenceType: "DIFF_SUMMARY",
                title: `Changed ${commitData.files.length} files`,
                bodySnippet: diffText.slice(0, 800),
                metadata: { totalFiles: commitData.files.length, summary: diffText } as Prisma.InputJsonValue,
              },
            });
            return [
              { id: commitEvidence.id, type: "COMMIT", title: commitEvidence.title || commitData.sha.slice(0, 7) },
              { id: diffEvidence.id, type: "DIFF_SUMMARY", title: diffEvidence.title || "Diff summary" },
            ];
          }));

          const aiResult = await step.run("generate-ai-candidates", () => generateCandidatesForSourceEvent({
            projectId,
            sourceEventId,
            evidenceIds: evidenceRecords.map((evidence) => evidence.id),
            evidenceReferences: evidenceRecords,
            prData: {
              ...commitData,
              title: commitData.message,
              commitsSummary: createCommitSummary(commitData.commits),
              diffSummary: createDiffSummary(commitData.files),
            },
          }));
          const automaticDraft = await step.run("aggregate-release-draft", () => aggregateCandidatesIntoAutomaticDraft({
            projectId,
            candidateIds: aiResult.candidates.map((candidate) => candidate.id),
          }));
          await step.run("mark-processed", () => prisma.sourceEvent.update({
            where: { id: sourceEventId },
            data: { processingStatus: "COMPLETED", processedAt: new Date(), lastError: null },
          }));
          await step.run("refresh-backfill-after-completion", () => refreshBackfillRunForSourceEvent(sourceEventId));
          return { success: true, sourceEventId, evidenceCount: evidenceRecords.length, candidatesCreated: aiResult.candidates.length, automaticDraft };
        } catch (error) {
          const message = error instanceof Error ? error.message : "Unknown event processing error";
          await prisma.sourceEvent.updateMany({
            where: { id: sourceEventId },
            data: { processingStatus: "FAILED", lastError: message.slice(0, 2_000) },
          });
          await refreshBackfillRunForSourceEvent(sourceEventId);
          captureError(error instanceof Error ? error : new Error(message), { sourceEventId, projectId, commitSha });
          throw error;
        }
      },
    ),

    // Every five minutes, publish release batches whose scheduled time has
    // arrived. A quality-gate failure pauses the schedule and leaves a visible
    // reason on the draft for an owner or admin to resolve.
    inngest.createFunction(
      {
        id: "deliver-changelog-release-emails",
        name: "Deliver changelog release emails",
        triggers: [{ event: "changelog/release.published" }],
        retries: 4,
        idempotency: "event.data.postId",
      },
      async ({ event, step }) => {
        const postId = String(event.data.postId || "");
        if (!postId) throw new Error("Release email event is missing postId");
        return step.run("deliver-release-emails", () => deliverReleaseEmails(postId));
      },
    ),

    // Reconcile recent releases in case the publish event could not be queued.
    inngest.createFunction(
      {
        id: "reconcile-changelog-release-emails",
        name: "Reconcile changelog release emails",
        triggers: [{ cron: "*/15 * * * *" }],
      },
      async ({ step }) => {
        const recentPosts = await step.run("find-recent-published-releases", () => prisma.changelogPost.findMany({
          where: {
            status: "PUBLISHED",
            publishedAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
          },
          select: { id: true },
          orderBy: { publishedAt: "asc" },
          take: 100,
        }));
        const results = [];
        for (const post of recentPosts) {
          results.push(await step.run(`reconcile-email-${post.id}`, () => deliverReleaseEmails(post.id)));
        }
        return { releases: recentPosts.length, results };
      },
    ),

    inngest.createFunction(
      {
        id: "publish-scheduled-releases",
        name: "Publish scheduled changelog releases",
        triggers: [{ cron: "*/5 * * * *" }],
      },
      async ({ step }) => {
        const dueDrafts = await step.run("find-due-drafts", async () => {
          return prisma.changelogPost.findMany({
            where: {
              status: "DRAFT",
              scheduledFor: { lte: new Date() },
            },
            select: { id: true, projectId: true, authorId: true },
            take: 50,
            orderBy: { scheduledFor: "asc" },
          });
        });

        const results = [] as Array<{ draftId: string; status: "published" | "skipped" | "failed" }>;
        for (const draft of dueDrafts) {
          const result = await step.run(`publish-${draft.id}`, async () => {
            try {
              await publishChangelogDraft({
                projectId: draft.projectId,
                draftId: draft.id,
                actorId: draft.authorId,
                actionType: "scheduled_publish",
              });
              return { draftId: draft.id, status: "published" as const };
            } catch (error) {
              const message = error instanceof Error ? error.message : "Scheduled publish failed";
              const currentDraft = await prisma.changelogPost.findUnique({
                where: { id: draft.id },
                select: { status: true },
              });

              // A person may publish or archive the draft after this cron run
              // fetched it. That is an expected race, not a failed release.
              if (!currentDraft || currentDraft.status !== "DRAFT") {
                return { draftId: draft.id, status: "skipped" as const };
              }

              await prisma.changelogPost.updateMany({
                where: { id: draft.id, status: "DRAFT" },
                data: { scheduledFor: null, publishError: message.slice(0, 2_000) },
              });
              captureError(error instanceof Error ? error : new Error(message), {
                projectId: draft.projectId,
                draftId: draft.id,
                scheduledPublish: true,
              });
              return { draftId: draft.id, status: "failed" as const };
            }
          });
          results.push(result);
        }

        return {
          processed: results.length,
          published: results.filter((result) => result.status === "published").length,
          skipped: results.filter((result) => result.status === "skipped").length,
          failed: results.filter((result) => result.status === "failed").length,
        };
      },
    ),

    // Reconcile GitHub merges daily. This removes the operational dependency
    // on a host-level cron job while preserving the same downstream pipeline.
    inngest.createFunction(
      {
        id: "compensate-missed-merged-prs",
        name: "Compensate missed merged pull requests",
        triggers: [{ cron: "15 2 * * *" }],
      },
      async ({ step }) => {
        const summary = await step.run("scan-active-integrations", runCompensationScan);
        if (summary.failures > 0) {
          captureError(new Error("One or more compensation scans failed"), {
            failures: summary.failures,
            integrations: summary.integrations,
          });
        }
        return summary;
      },
    ),
  ],
});
