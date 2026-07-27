"use server"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { requireProjectAccess } from "@/lib/access"
import { listInstallationRepositories } from "@/lib/github"
import { inngest } from "@/lib/inngest"
import {
  archiveChangelogPost,
  getDraftPublishReadiness,
  publishChangelogDraft,
  restoreArchivedChangelogPost,
} from "@/lib/publishing"
import { redirect } from "next/navigation"
import { z } from "zod"
import { getRepositoryIgnoreRules } from "@/lib/repository-filters"
import { getUsageStatus } from "@/lib/billing"
import { getInitialBackfillLimit } from "@/lib/initial-backfill"
import {
  markBackfillRunFailed,
  markBackfillRunRunning,
  refreshBackfillRun,
  refreshBackfillRunForSourceEvent,
} from "@/lib/backfill-run"

const ProjectSettingsSchema = z.object({
  description: z.string().trim().max(500),
  defaultAudience: z.enum(["customer", "developer", "internal", "support"]),
  defaultTone: z.enum(["plain", "professional", "friendly", "technical"]),
  releaseStage: z.enum(["general_availability", "beta", "private_preview", "alpha"]),
  availabilityNote: z.string().trim().max(1_000),
  releaseLimitations: z.string().trim().max(1_000),
  autoCreateReleaseDrafts: z.boolean(),
})

const RepositorySettingsSchema = z.object({
  sourceMode: z.enum(["PR_MERGES", "DIRECT_COMMITS"]),
  watchedBranches: z.string().trim().max(500),
  labelFilters: z.string().trim().max(500),
  ignoredKeywords: z.string().trim().max(500),
  ignoredLabels: z.string().trim().max(500),
  ignoredAuthors: z.string().trim().max(500),
  ignoredPaths: z.string().trim().max(500),
})

const ReleaseDraftSchema = z.object({
  title: z.string().trim().min(1).max(160),
  version: z.string().trim().max(80),
})

const ScheduleSchema = z.object({
  scheduledFor: z.string().trim().min(1).max(64),
})

function listFromInput(value: string) {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))]
}

function revalidateProject(projectId: string) {
  revalidatePath(`/dashboard/projects/${projectId}`)
  revalidatePath(`/dashboard/projects/${projectId}/settings`)
}

export async function connectRepository(
  projectId: string,
  repoFullName: string,
  selectedInstallationId?: string,
  sourceMode: "PR_MERGES" | "DIRECT_COMMITS" = "PR_MERGES",
) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const project = await requireProjectAccess(projectId, session.user.id, { write: true })
  const integrations = await prisma.repositoryIntegration.findMany({ where: { projectId } })

  const existingInstall = selectedInstallationId
    ? integrations.find((integration) => integration.githubInstallationId === selectedInstallationId)
    : integrations.find((integration) => integration.githubInstallationId)

  if (!existingInstall?.githubInstallationId) {
    throw new Error("Please install the GitHub App first")
  }

  const installationId = existingInstall.githubInstallationId

  const [owner, repo] = repoFullName.split("/")
  if (!owner || !repo || repoFullName !== `${owner}/${repo}`) {
    throw new Error("Repository must use the owner/repository format")
  }

  const repositories = await listInstallationRepositories(Number(installationId))
  const repository = repositories.find((item) => item.fullName.toLowerCase() === repoFullName.toLowerCase())
  if (!repository) {
    throw new Error("The installed GitHub App cannot access this repository")
  }

  const existingIntegration = integrations.find((integration) => integration.repoFullName.toLowerCase() === repository.fullName.toLowerCase())
  const integration = await prisma.repositoryIntegration.upsert({
    where: { projectId_repoFullName: { projectId, repoFullName: repository.fullName } },
    create: {
      projectId,
      githubInstallationId: installationId,
      githubRepoId: repository.id,
      repoFullName: repository.fullName,
      watchedBranches: repository.defaultBranch ? [repository.defaultBranch] : ["main", "master"],
      labelFilters: [],
      ignoreRules: { ignoredKeywords: [] },
      sourceMode,
      isActive: true,
    },
    update: {
      githubInstallationId: installationId,
      githubRepoId: repository.id,
      sourceMode,
      isActive: true,
    },
  })

  let backfill: "started" | "limit" | "already-connected" = "already-connected"
  if (!existingIntegration?.isActive) {
    const subscription = await prisma.subscription.findUnique({ where: { workspaceId: project.workspaceId } })
    const maxPullRequests = getInitialBackfillLimit(subscription ? getUsageStatus(subscription).remaining : undefined)

    if (maxPullRequests > 0) {
      const run = await prisma.backfillRun.create({
        data: {
          projectId,
          integrationId: integration.id,
          requestedLimit: maxPullRequests,
        },
      })
      try {
        await inngest.send({
          id: `repository-connected:${run.id}`,
          name: "github/repository.connected",
          data: {
            integrationId: integration.id,
            projectId,
            maxPullRequests,
            scanKey: `initial-backfill:${run.id}`,
            backfillRunId: run.id,
          },
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not queue the initial repository scan"
        await markBackfillRunFailed(run.id, message)
      }
      backfill = "started"
    } else {
      backfill = "limit"
    }
  }

  revalidateProject(projectId)
  return { backfill }
}

export async function connectRepositoryFromSelection(projectId: string, formData: FormData) {
  const selection = String(formData.get("repository") || "")
  const separator = selection.indexOf("::")
  if (separator <= 0) throw new Error("Choose a repository")

  const installationId = selection.slice(0, separator)
  const repoFullName = selection.slice(separator + 2)
  const sourceMode = formData.get("sourceMode") === "DIRECT_COMMITS" ? "DIRECT_COMMITS" : "PR_MERGES"
  const { backfill } = await connectRepository(projectId, repoFullName, installationId, sourceMode)
  redirect(`/dashboard/projects/${projectId}?backfill=${backfill}`)
}

export async function connectRepositoryManually(projectId: string, formData: FormData) {
  const repoFullName = String(formData.get("repoFullName") || "").trim()
  const installationId = String(formData.get("installationId") || "").trim() || undefined
  const sourceMode = formData.get("sourceMode") === "DIRECT_COMMITS" ? "DIRECT_COMMITS" : "PR_MERGES"
  const { backfill } = await connectRepository(projectId, repoFullName, installationId, sourceMode)
  redirect(`/dashboard/projects/${projectId}?backfill=${backfill}`)
}

export async function updateProjectSettings(projectId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireProjectAccess(projectId, session.user.id, { write: true })
  const parsed = ProjectSettingsSchema.safeParse({
    description: formData.get("description"),
    defaultAudience: formData.get("defaultAudience"),
    defaultTone: formData.get("defaultTone"),
    releaseStage: formData.get("releaseStage"),
    availabilityNote: formData.get("availabilityNote"),
    releaseLimitations: formData.get("releaseLimitations"),
    autoCreateReleaseDrafts: formData.get("autoCreateReleaseDrafts") === "on",
  })
  if (!parsed.success) throw new Error("Invalid project settings")

  await prisma.project.update({
    where: { id: projectId },
    data: {
      description: parsed.data.description || null,
      defaultAudience: parsed.data.defaultAudience,
      defaultTone: parsed.data.defaultTone,
      releaseStage: parsed.data.releaseStage,
      availabilityNote: parsed.data.availabilityNote || null,
      releaseLimitations: parsed.data.releaseLimitations || null,
      autoCreateReleaseDrafts: parsed.data.autoCreateReleaseDrafts,
    },
  })

  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId,
      targetType: "Project",
      targetId: projectId,
      actionType: "update_settings",
    },
  })

  revalidateProject(projectId)
}

export async function updateRepositorySettings(projectId: string, integrationId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireProjectAccess(projectId, session.user.id, { write: true })
  const parsed = RepositorySettingsSchema.safeParse({
    sourceMode: formData.get("sourceMode"),
    watchedBranches: formData.get("watchedBranches"),
    labelFilters: formData.get("labelFilters"),
    ignoredKeywords: formData.get("ignoredKeywords"),
    ignoredLabels: formData.get("ignoredLabels"),
    ignoredAuthors: formData.get("ignoredAuthors"),
    ignoredPaths: formData.get("ignoredPaths"),
  })
  if (!parsed.success) throw new Error("Invalid repository settings")

  const watchedBranches = listFromInput(parsed.data.watchedBranches)
  if (watchedBranches.length === 0) throw new Error("Track at least one branch")

  const integration = await prisma.repositoryIntegration.findFirst({
    where: { id: integrationId, projectId },
  })
  if (!integration || !integration.isActive) throw new Error("Repository integration not found")
  const existingIgnoreRules = getRepositoryIgnoreRules(integration.ignoreRules)

  const updatedIntegration = await prisma.repositoryIntegration.update({
    where: { id: integrationId },
    data: {
      sourceMode: parsed.data.sourceMode,
      watchedBranches,
      labelFilters: listFromInput(parsed.data.labelFilters),
      ignoreRules: {
        ...existingIgnoreRules,
        ignoredKeywords: listFromInput(parsed.data.ignoredKeywords),
        ignoredLabels: listFromInput(parsed.data.ignoredLabels),
        ignoredAuthors: listFromInput(parsed.data.ignoredAuthors),
        ignoredPaths: listFromInput(parsed.data.ignoredPaths),
      },
    },
  })

  if (integration.sourceMode !== "DIRECT_COMMITS" && updatedIntegration.sourceMode === "DIRECT_COMMITS") {
    const project = await prisma.project.findUnique({ where: { id: projectId }, select: { workspaceId: true } })
    const subscription = project ? await prisma.subscription.findUnique({ where: { workspaceId: project.workspaceId } }) : null
    const maxChanges = getInitialBackfillLimit(subscription ? getUsageStatus(subscription).remaining : undefined)
    if (maxChanges > 0) {
      const run = await prisma.backfillRun.create({
        data: { projectId, integrationId, requestedLimit: maxChanges },
      })
      try {
        await inngest.send({
          id: `repository-direct-commits:${run.id}`,
          name: "github/repository.connected",
          data: {
            integrationId,
            projectId,
            maxPullRequests: maxChanges,
            scanKey: `direct-commit-backfill:${run.id}`,
            backfillRunId: run.id,
          },
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not queue the direct commit scan"
        await markBackfillRunFailed(run.id, message)
      }
    }
  }

  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId,
      targetType: "RepositoryIntegration",
      targetId: integrationId,
      actionType: "update_rules",
    },
  })

  revalidateProject(projectId)
}

export async function disconnectRepository(projectId: string, integrationId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireProjectAccess(projectId, session.user.id, { write: true })
  const integration = await prisma.repositoryIntegration.findFirst({
    where: { id: integrationId, projectId },
  })
  if (!integration) throw new Error("Repository integration not found")

  await prisma.repositoryIntegration.update({
    where: { id: integrationId },
    data: { isActive: false },
  })

  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId,
      targetType: "RepositoryIntegration",
      targetId: integrationId,
      actionType: "disconnect",
    },
  })

  revalidateProject(projectId)
}

/** Drop inactive placeholders and unreachable GitHub App installations. */
export async function pruneStaleGitHubInstallations(projectId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")
  await requireProjectAccess(projectId, session.user.id, { write: true })

  const integrations = await prisma.repositoryIntegration.findMany({ where: { projectId } })
  const installationIds = [
    ...new Set(integrations.flatMap((i) => (i.githubInstallationId ? [i.githubInstallationId] : []))),
  ]

  const staleIds: string[] = []
  for (const installationId of installationIds) {
    try {
      await listInstallationRepositories(Number(installationId))
    } catch {
      staleIds.push(installationId)
    }
  }

  await prisma.repositoryIntegration.deleteMany({
    where: {
      projectId,
      OR: [
        { repoFullName: { startsWith: "__installation_" } },
        ...(staleIds.length ? [{ githubInstallationId: { in: staleIds } }] : []),
      ],
    },
  })

  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId,
      targetType: "RepositoryIntegration",
      targetId: "stale-install",
      actionType: "prune_stale_installations",
      afterText: JSON.stringify({ staleIds }),
    },
  })

  revalidateProject(projectId)
}

export async function retrySourceEvent(projectId: string, sourceEventId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireProjectAccess(projectId, session.user.id, { write: true })
  const sourceEvent = await prisma.sourceEvent.findFirst({
    where: { id: sourceEventId, projectId },
    select: {
      id: true,
      processingStatus: true,
      repoFullName: true,
      githubInstallationId: true,
      pullNumber: true,
      commitSha: true,
      payload: true,
    },
  })

  if (!sourceEvent) throw new Error("Source event not found")
  if (sourceEvent.processingStatus !== "FAILED") {
    throw new Error("Only failed events can be retried manually")
  }
  if (!sourceEvent.repoFullName || !sourceEvent.githubInstallationId || (!sourceEvent.pullNumber && !sourceEvent.commitSha)) {
    throw new Error("This event is missing GitHub retry information")
  }

  // A failure can occur after partial evidence was stored. Remove only data
  // associated with this failed event so a retry produces one clean candidate set.
  await prisma.$transaction([
    prisma.changeCandidate.deleteMany({ where: { sourceEventId } }),
    prisma.sourceEvidence.deleteMany({ where: { sourceEventId } }),
    prisma.sourceEvent.update({
      where: { id: sourceEventId },
      data: {
        processingStatus: "PENDING",
        processingStartedAt: null,
        processedAt: null,
        lastError: null,
      },
    }),
  ])
  await refreshBackfillRunForSourceEvent(sourceEventId)

  const retryAt = Date.now()
  if (sourceEvent.commitSha) {
    await inngest.send({
      id: `github-commit-manual-retry:${sourceEventId}:${retryAt}`,
      name: "github/commit.pushed",
      data: {
        sourceEventId,
        projectId,
        repoFullName: sourceEvent.repoFullName,
        commitSha: sourceEvent.commitSha,
        branch: getSourceEventBranch(sourceEvent.payload),
        installationId: Number(sourceEvent.githubInstallationId),
        retryKey: `manual:${sourceEventId}:${retryAt}`,
      },
    })
  } else {
    await inngest.send({
      id: `github-pr-manual-retry:${sourceEventId}:${retryAt}`,
      name: "github/pr.merged",
      data: {
        sourceEventId,
        projectId,
        repoFullName: sourceEvent.repoFullName,
        pullNumber: sourceEvent.pullNumber!,
        installationId: Number(sourceEvent.githubInstallationId),
        retryKey: `manual:${sourceEventId}:${retryAt}`,
      },
    })
  }

  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId,
      targetType: "SourceEvent",
      targetId: sourceEventId,
      actionType: "retry",
    },
  })

  revalidateProject(projectId)
}

/** Retry a failed initial backfill without bypassing the workspace's current AI quota. */
export async function retryBackfillRun(projectId: string, backfillRunId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const project = await requireProjectAccess(projectId, session.user.id, { write: true })
  const run = await prisma.backfillRun.findFirst({
    where: { id: backfillRunId, projectId },
    include: {
      integration: {
        select: {
          id: true,
          githubInstallationId: true,
          repoFullName: true,
          isActive: true,
          sourceMode: true,
        },
      },
    },
  })
  if (!run) throw new Error("Backfill run not found")
  if (run.status !== "FAILED") throw new Error("Only failed backfill runs can be retried")

  const subscription = await prisma.subscription.findUnique({ where: { workspaceId: project.workspaceId } })
  const maxPullRequests = getInitialBackfillLimit(subscription ? getUsageStatus(subscription).remaining : undefined)
  if (maxPullRequests <= 0) throw new Error("No AI generations remaining for a backfill retry")

  const failedEvents = await prisma.sourceEvent.findMany({
    where: { backfillRunId, processingStatus: "FAILED" },
    orderBy: { createdAt: "asc" },
    take: maxPullRequests,
    select: { id: true, repoFullName: true, githubInstallationId: true, pullNumber: true, commitSha: true, payload: true },
  })

  if (failedEvents.length > 0) {
    const eventIds = failedEvents.map((event) => event.id)
    await prisma.$transaction([
      prisma.changeCandidate.deleteMany({ where: { sourceEventId: { in: eventIds } } }),
      prisma.sourceEvidence.deleteMany({ where: { sourceEventId: { in: eventIds } } }),
      prisma.sourceEvent.updateMany({
        where: { id: { in: eventIds }, backfillRunId, processingStatus: "FAILED" },
        data: {
          processingStatus: "PENDING",
          processingStartedAt: null,
          processedAt: null,
          lastError: null,
        },
      }),
      prisma.backfillRun.update({
        where: { id: backfillRunId },
        data: { status: "RUNNING", completedAt: null, lastError: null },
      }),
    ])
    await refreshBackfillRun(backfillRunId)

    try {
      for (const event of failedEvents) {
        if (!event.repoFullName || !event.githubInstallationId || (!event.pullNumber && !event.commitSha)) {
          throw new Error("A failed change is missing GitHub retry information")
        }
        const retryAt = Date.now()
        await inngest.send(event.commitSha ? {
          id: `github-commit-backfill-retry:${event.id}:${retryAt}`,
          name: "github/commit.pushed",
          data: {
            sourceEventId: event.id,
            projectId,
            repoFullName: event.repoFullName,
            commitSha: event.commitSha,
            branch: getSourceEventBranch(event.payload),
            installationId: Number(event.githubInstallationId),
            retryKey: `backfill-retry:${event.id}:${retryAt}`,
          },
        } : {
          id: `github-pr-backfill-retry:${event.id}:${retryAt}`,
          name: "github/pr.merged",
          data: {
            sourceEventId: event.id,
            projectId,
            repoFullName: event.repoFullName,
            pullNumber: event.pullNumber!,
            installationId: Number(event.githubInstallationId),
            retryKey: `backfill-retry:${event.id}:${retryAt}`,
          },
        })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not queue a backfill retry"
      await prisma.sourceEvent.updateMany({
        where: { id: { in: eventIds }, processingStatus: "PENDING" },
        data: { processingStatus: "FAILED", lastError: message.slice(0, 2_000) },
      })
      await refreshBackfillRun(backfillRunId)
      throw error
    }
  } else {
    if (!run.integration?.isActive || !run.integration.githubInstallationId) {
      await markBackfillRunFailed(backfillRunId, "Repository is no longer connected")
      throw new Error("Repository is no longer connected")
    }
    await markBackfillRunRunning(backfillRunId)
    await prisma.backfillRun.update({ where: { id: backfillRunId }, data: { requestedLimit: maxPullRequests } })
    try {
      await inngest.send({
        id: `repository-backfill-retry:${backfillRunId}:${Date.now()}`,
        name: "github/repository.connected",
        data: {
          integrationId: run.integration.id,
          projectId,
          maxPullRequests,
          scanKey: `backfill-retry:${backfillRunId}:${Date.now()}`,
          backfillRunId,
        },
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not queue a backfill retry"
      await markBackfillRunFailed(backfillRunId, message)
      throw error
    }
  }

  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId,
      targetType: "BackfillRun",
      targetId: backfillRunId,
      actionType: "retry_backfill",
    },
  })
  revalidateProject(projectId)
}

function getSourceEventBranch(payload: unknown) {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) return "main"
  const ref = (payload as { ref?: unknown }).ref
  return typeof ref === "string" && ref.startsWith("refs/heads/") ? ref.slice("refs/heads/".length) : "main"
}

export async function createReleaseDraft(projectId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireProjectAccess(projectId, session.user.id, { write: true })
  const parsed = ReleaseDraftSchema.safeParse({
    title: formData.get("title") || "Draft Release",
    version: formData.get("version") || "",
  })
  if (!parsed.success) throw new Error("Invalid release details")

  const draft = await prisma.changelogPost.create({
    data: {
      projectId,
      title: parsed.data.title,
      version: parsed.data.version || null,
      slug: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      bodyMarkdown: "# What’s new\n\n",
      status: "DRAFT",
      authorId: session.user.id,
      sourceCandidateIds: [],
    },
  })

  revalidateProject(projectId)
  redirect(`/dashboard/projects/${projectId}?draft=${draft.id}`)
}

export async function scheduleDraft(projectId: string, draftId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireProjectAccess(projectId, session.user.id, { write: true })
  const parsed = ScheduleSchema.safeParse({ scheduledFor: formData.get("scheduledFor") })
  if (!parsed.success) throw new Error("Choose a valid publishing time")

  const scheduledFor = new Date(parsed.data.scheduledFor)
  if (Number.isNaN(scheduledFor.getTime()) || scheduledFor <= new Date()) {
    throw new Error("Scheduled publishing time must be in the future")
  }

  const draft = await prisma.changelogPost.findFirst({ where: { id: draftId, projectId, status: "DRAFT" } })
  if (!draft) throw new Error("Draft not found")

  const readiness = await getDraftPublishReadiness(projectId, draftId)
  if (readiness.errors.length > 0) {
    throw new Error(`Quality Gate failed: ${readiness.errors.join("; ")}`)
  }
  if (readiness.warnings.length > 0) {
    throw new Error("Resolve the release review warnings before scheduling. Scheduled releases cannot acknowledge warnings automatically.")
  }

  await prisma.$transaction(async (tx) => {
    const schedule = await tx.changelogPost.updateMany({
      where: { id: draftId, projectId, status: "DRAFT", scheduledFor: null },
      data: { scheduledFor, publishError: null },
    })
    if (schedule.count !== 1) {
      throw new Error("Draft is no longer available to schedule. Reload the page before trying again.")
    }

    await tx.userActionLog.create({
      data: {
        userId: session.user.id,
        projectId,
        targetType: "ChangelogPost",
        targetId: draftId,
        actionType: "schedule_publish",
        afterText: scheduledFor.toISOString(),
      },
    })
  })

  revalidateProject(projectId)
}

export async function cancelDraftSchedule(projectId: string, draftId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireProjectAccess(projectId, session.user.id, { write: true })
  await prisma.$transaction(async (tx) => {
    const canceled = await tx.changelogPost.updateMany({
      where: { id: draftId, projectId, status: "DRAFT", scheduledFor: { not: null } },
      data: { scheduledFor: null },
    })
    if (canceled.count !== 1) throw new Error("Draft is not currently scheduled")

    await tx.userActionLog.create({
      data: {
        userId: session.user.id,
        projectId,
        targetType: "ChangelogPost",
        targetId: draftId,
        actionType: "cancel_schedule",
      },
    })
  })

  revalidateProject(projectId)
}

export async function publishDraft(projectId: string, draftId: string | undefined, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireProjectAccess(projectId, session.user.id, { write: true })
  if (!draftId) throw new Error("Save a draft before publishing")

  const { projectSlug } = await publishChangelogDraft({
    projectId,
    draftId,
    actorId: session.user.id,
    acknowledgeWarnings: formData.get("acknowledgeWarnings") === "on",
  })

  revalidateProject(projectId)
  revalidatePath(`/changelog/${projectSlug}`)
}

export async function archiveRelease(projectId: string, postId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireProjectAccess(projectId, session.user.id, { write: true })
  const { projectSlug } = await archiveChangelogPost(projectId, postId, session.user.id)
  revalidateProject(projectId)
  revalidatePath(`/changelog/${projectSlug}`)
}

export async function restoreArchivedRelease(projectId: string, postId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireProjectAccess(projectId, session.user.id, { write: true })
  const { projectSlug } = await restoreArchivedChangelogPost(projectId, postId, session.user.id)
  revalidateProject(projectId)
  revalidatePath(`/changelog/${projectSlug}`)
}
