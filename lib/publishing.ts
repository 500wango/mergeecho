import { prisma } from "@/lib/prisma";
import { runPublishContentGate, runQualityGate } from "@/lib/quality-gate";
import { inngest } from "@/lib/inngest";
import { captureError } from "@/lib/monitor";

export type PublishDraftInput = {
  projectId: string;
  draftId: string;
  actorId?: string;
  actionType?: "publish" | "scheduled_publish";
  acknowledgeWarnings?: boolean;
};

function stringList(value: unknown) {
  return Array.isArray(value)
    ? [...new Set(value.filter((item): item is string => typeof item === "string"))]
    : [];
}

export type DraftPublishReadiness = {
  projectSlug: string;
  draft: NonNullable<Awaited<ReturnType<typeof prisma.changelogPost.findFirst>>>;
  sourceCandidateIds: string[];
  errors: string[];
  warnings: string[];
};

/**
 * Evaluates the exact set of candidates attached to a release batch. Keeping
 * this server-side ensures scheduled and manual publishes apply identical
 * trust rules.
 */
export async function getDraftPublishReadiness(projectId: string, draftId: string): Promise<DraftPublishReadiness> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      slug: true,
      releaseStage: true,
      availabilityNote: true,
      releaseLimitations: true,
    },
  });
  if (!project) throw new Error("Project not found");

  const draft = await prisma.changelogPost.findFirst({
    where: { id: draftId, projectId, status: "DRAFT" },
  });
  if (!draft) throw new Error("Draft not found or no longer publishable");

  const errors: string[] = [];
  const warnings: string[] = [];
  const contentGate = runPublishContentGate(draft.bodyMarkdown);
  errors.push(...contentGate.errors);
  warnings.push(...contentGate.warnings);

  const sourceCandidateIds = stringList(draft.sourceCandidateIds);
  const releaseCandidates = sourceCandidateIds.length > 0
    ? await prisma.changeCandidate.findMany({
      where: {
        id: { in: sourceCandidateIds },
        projectId,
        status: "DRAFT",
        feedbackStatus: "NONE",
      },
    })
    : [];

  if (releaseCandidates.length !== sourceCandidateIds.length) {
    errors.push("A release candidate is no longer available. Save the draft again before publishing.");
  }

  for (const candidate of releaseCandidates) {
    const gate = runQualityGate(candidate, project);
    errors.push(...gate.errors);
    warnings.push(...gate.warnings);
  }

  return {
    projectSlug: project.slug,
    draft,
    sourceCandidateIds,
    errors: [...new Set(errors)],
    warnings: [...new Set(warnings)],
  };
}

/**
 * Publishes one release batch after validating only the candidates explicitly
 * linked to that draft. It is shared by a human-triggered action and the
 * scheduled Inngest job so both paths enforce the same quality rules.
 */
export async function publishChangelogDraft({
  projectId,
  draftId,
  actorId,
  actionType = "publish",
  acknowledgeWarnings = false,
}: PublishDraftInput) {
  const readiness = await getDraftPublishReadiness(projectId, draftId);
  if (readiness.errors.length > 0) {
    throw new Error(`Quality Gate failed: ${readiness.errors.join("; ")}`);
  }
  if (readiness.warnings.length > 0 && !acknowledgeWarnings) {
    throw new Error(`Quality Gate needs explicit review: ${readiness.warnings.join("; ")}`);
  }

  const publishingUserId = actorId || readiness.draft.authorId;
  const publishedAt = new Date();
  await prisma.$transaction(async (tx) => {
    // The readiness check happens before the transaction for clear errors, but
    // manual publishing and the scheduled job can still race afterwards. Only
    // one caller may transition this exact DRAFT to PUBLISHED.
    const postUpdate = await tx.changelogPost.updateMany({
      where: { id: readiness.draft.id, projectId, status: "DRAFT" },
      data: {
        status: "PUBLISHED",
        publishedAt,
        authorId: publishingUserId,
        scheduledFor: null,
        publishError: null,
      },
    });
    if (postUpdate.count !== 1) {
      throw new Error("Draft is no longer publishable. Reload the page before trying again.");
    }

    if (readiness.sourceCandidateIds.length > 0) {
      const candidateUpdate = await tx.changeCandidate.updateMany({
        where: {
          id: { in: readiness.sourceCandidateIds },
          projectId,
          status: "DRAFT",
          feedbackStatus: "NONE",
        },
        data: { status: "PUBLISHED", editedByUserId: publishingUserId },
      });
      if (candidateUpdate.count !== readiness.sourceCandidateIds.length) {
        throw new Error("A release candidate changed during publishing. Reload the draft and review it again.");
      }
    }

    await tx.userActionLog.create({
      data: {
        userId: publishingUserId,
        projectId,
        targetType: "ChangelogPost",
        targetId: readiness.draft.id,
        actionType,
        afterText: JSON.stringify({
          sourceCandidateIds: readiness.sourceCandidateIds,
          version: readiness.draft.version,
          acknowledgedWarnings: readiness.warnings,
        }),
      },
    });

  });

  try {
    await inngest.send({
      id: `release-published:${readiness.draft.id}`,
      name: "changelog/release.published",
      data: { postId: readiness.draft.id, projectId },
    });
  } catch (error) {
    captureError(error instanceof Error ? error : new Error(String(error)), {
      operation: "queue_release_email",
      postId: readiness.draft.id,
      projectId,
    });
  }

  return { projectSlug: readiness.projectSlug };
}

export async function archiveChangelogPost(projectId: string, postId: string, actorId: string) {
  const post = await prisma.changelogPost.findFirst({
    where: { id: postId, projectId, status: "PUBLISHED" },
    include: { project: { select: { slug: true } } },
  });
  if (!post) throw new Error("Published release not found");

  await prisma.$transaction(async (tx) => {
    const archive = await tx.changelogPost.updateMany({
      where: { id: post.id, projectId, status: "PUBLISHED" },
      data: { status: "ARCHIVED", scheduledFor: null },
    });
    if (archive.count !== 1) throw new Error("Release is no longer available to archive");

    await tx.userActionLog.create({
      data: {
        userId: actorId,
        projectId,
        targetType: "ChangelogPost",
        targetId: post.id,
        actionType: "archive",
      },
    });
  });

  return { projectSlug: post.project.slug };
}

export async function restoreArchivedChangelogPost(projectId: string, postId: string, actorId: string) {
  const post = await prisma.changelogPost.findFirst({
    where: { id: postId, projectId, status: "ARCHIVED" },
    include: { project: { select: { slug: true } } },
  });
  if (!post) throw new Error("Archived release not found");

  await prisma.$transaction(async (tx) => {
    const restore = await tx.changelogPost.updateMany({
      where: { id: post.id, projectId, status: "ARCHIVED" },
      data: { status: "PUBLISHED", publishedAt: post.publishedAt || new Date(), publishError: null },
    });
    if (restore.count !== 1) throw new Error("Release is no longer available to restore");

    await tx.userActionLog.create({
      data: {
        userId: actorId,
        projectId,
        targetType: "ChangelogPost",
        targetId: post.id,
        actionType: "restore_publish",
      },
    });
  });

  return { projectSlug: post.project.slug };
}
