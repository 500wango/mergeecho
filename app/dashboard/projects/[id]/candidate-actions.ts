"use server"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { MemberRole, Prisma } from "@/app/generated/prisma/client"
import { z } from "zod"
import { redirect } from "next/navigation"
import { appendCandidateToReleaseDraft, buildReleaseDraftMarkdown } from "@/lib/release-draft"

const CandidateSelectionSchema = z.array(z.string().cuid()).min(2).max(12)
const FeedbackSchema = z.object({
  note: z.string().trim().max(1_000),
})

function assertWriteRole(role: MemberRole | undefined) {
  if (role !== MemberRole.OWNER && role !== MemberRole.ADMIN) {
    throw new Error("Administrator access is required")
  }
}

export async function updateCandidateStatus(candidateId: string, newStatus: "DRAFT" | "HIDDEN" | "REJECTED" | "PUBLISHED") {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const candidate = await prisma.changeCandidate.findUnique({
    where: { id: candidateId },
    include: { project: { include: { workspace: { include: { members: true } } } } }
  })

  if (!candidate) throw new Error("Candidate not found")

  const isMember = candidate.project.workspace.members.some(m => m.userId === session.user!.id)
  if (!isMember) throw new Error("Access denied")
  assertWriteRole(candidate.project.workspace.members.find((member) => member.userId === session.user!.id)?.role)

  if (newStatus === "PUBLISHED") {
    throw new Error("Publish a changelog draft instead of publishing a candidate directly")
  }

  await prisma.changeCandidate.update({
    where: { id: candidateId },
    data: { 
      status: newStatus,
      editedByUserId: session.user.id,
    },
  })

  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId: candidate.projectId,
      targetType: "ChangeCandidate",
      targetId: candidateId,
      actionType: newStatus.toLowerCase(),
    }
  })

  revalidatePath(`/dashboard/projects/${candidate.projectId}`)
}

export async function deleteCandidate(candidateId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const candidate = await prisma.changeCandidate.findUnique({
    where: { id: candidateId },
    include: { project: { include: { workspace: { include: { members: true } } } } }
  })

  if (!candidate) throw new Error("Candidate not found")

  const isMember = candidate.project.workspace.members.some(m => m.userId === session.user!.id)
  if (!isMember) throw new Error("Access denied")
  assertWriteRole(candidate.project.workspace.members.find((member) => member.userId === session.user!.id)?.role)

  await prisma.changeCandidate.update({
    where: { id: candidateId },
    data: { status: "REJECTED", editedByUserId: session.user.id },
  })

  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId: candidate.projectId,
      targetType: "ChangeCandidate",
      targetId: candidateId,
      actionType: "delete",
    }
  })

  revalidatePath(`/dashboard/projects/${candidate.projectId}`)
}

export async function restoreCandidate(candidateId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const candidate = await prisma.changeCandidate.findUnique({
    where: { id: candidateId },
    include: { project: { include: { workspace: { include: { members: true } } } } },
  })
  if (!candidate) throw new Error("Candidate not found")
  const role = candidate.project.workspace.members.find((member) => member.userId === session.user!.id)?.role
  assertWriteRole(role)

  await prisma.changeCandidate.update({
    where: { id: candidate.id },
    data: {
      status: "DRAFT",
      feedbackStatus: "NONE",
      feedbackNote: null,
      editedByUserId: session.user.id,
    },
  })
  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId: candidate.projectId,
      targetType: "ChangeCandidate",
      targetId: candidate.id,
      actionType: "restore",
    }
  })
  revalidatePath(`/dashboard/projects/${candidate.projectId}`)
}

export async function markCandidateInaccurate(candidateId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const parsed = FeedbackSchema.safeParse({ note: formData.get("feedbackNote") || "" })
  if (!parsed.success) throw new Error("Feedback note is too long")

  const candidate = await prisma.changeCandidate.findUnique({
    where: { id: candidateId },
    include: { project: { include: { workspace: { include: { members: true } } } } },
  })
  if (!candidate) throw new Error("Candidate not found")
  const role = candidate.project.workspace.members.find((member) => member.userId === session.user!.id)?.role
  assertWriteRole(role)

  await prisma.changeCandidate.update({
    where: { id: candidateId },
    data: {
      status: "HIDDEN",
      feedbackStatus: "INACCURATE",
      feedbackNote: parsed.data.note || null,
      requiresHumanReview: true,
      editedByUserId: session.user.id,
    },
  })

  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId: candidate.projectId,
      targetType: "ChangeCandidate",
      targetId: candidateId,
      actionType: "mark_inaccurate",
      beforeText: JSON.stringify({ title: candidate.title, summary: candidate.summary }),
      afterText: parsed.data.note || null,
    },
  })

  revalidatePath(`/dashboard/projects/${candidate.projectId}`)
}

export async function mergeSelectedCandidates(projectId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const candidateIds = [...new Set(formData.getAll("candidateIds").map(String))]
  const ids = CandidateSelectionSchema.safeParse(candidateIds)
  if (!ids.success) throw new Error("Select between 2 and 12 candidates to merge")

  const mergeTitle = String(formData.get("mergeTitle") || "").trim()
  if (mergeTitle.length > 120) throw new Error("Merged title must be 120 characters or fewer")

  await requireProjectWriteAccess(projectId, session.user.id)
  const activeDrafts = await prisma.changelogPost.findMany({
    where: { projectId, status: "DRAFT" },
    select: { sourceCandidateIds: true },
  })
  const reservedCandidateIds = new Set(activeDrafts.flatMap((draft) => stringArray(draft.sourceCandidateIds)))
  if (ids.data.some((candidateId) => reservedCandidateIds.has(candidateId))) {
    throw new Error("Remove candidates from their release batch before merging them")
  }

  const candidates = await prisma.changeCandidate.findMany({
    where: { id: { in: ids.data }, projectId },
  })
  if (candidates.length !== ids.data.length || candidates.some((candidate) => candidate.status !== "DRAFT")) {
    throw new Error("Only active candidates from this project can be merged")
  }

  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]))
  const orderedCandidates = ids.data.map((candidateId) => byId.get(candidateId)).filter((candidate): candidate is typeof candidates[number] => Boolean(candidate))
  const primary = orderedCandidates[0]
  const others = orderedCandidates.slice(1)
  const sourceEvidenceIds = uniqueStrings(orderedCandidates.flatMap((candidate) => stringArray(candidate.sourceEvidenceIds)))
  const claimEvidence = uniqueClaimEvidence(orderedCandidates.flatMap((candidate) => claimEvidenceArray(candidate.claimEvidence)))
  const risks = uniqueStrings(orderedCandidates.flatMap((candidate) => stringArray(candidate.risks)))
  const confidenceReasons = uniqueStrings(orderedCandidates.flatMap((candidate) => stringArray(candidate.confidenceReasons)))

  await prisma.$transaction([
    prisma.changeCandidate.update({
      where: { id: primary.id },
      data: {
        title: mergeTitle || primary.title,
        summary: orderedCandidates.map((candidate) => candidate.summary).join("\n\n"),
        sourceEvidenceIds,
        claimEvidence: claimEvidence.length > 0 ? claimEvidence : Prisma.DbNull,
        risks,
        confidenceReasons,
        requiresHumanReview: true,
        editedByUserId: session.user.id,
      },
    }),
    prisma.changeCandidate.updateMany({
      where: { id: { in: others.map((candidate) => candidate.id) } },
      data: { status: "HIDDEN", editedByUserId: session.user.id },
    }),
    prisma.userActionLog.create({
      data: {
        userId: session.user.id,
        projectId,
        targetType: "ChangeCandidate",
        targetId: primary.id,
        actionType: "merge",
        beforeText: JSON.stringify(ids.data),
        afterText: JSON.stringify({ title: mergeTitle || primary.title, mergedIds: ids.data }),
      },
    }),
  ])

  revalidatePath(`/dashboard/projects/${projectId}`)
}

export async function editCandidate(candidateId: string, formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const candidate = await prisma.changeCandidate.findUnique({
    where: { id: candidateId },
    include: { project: { include: { workspace: { include: { members: true } } } } }
  })

  if (!candidate) throw new Error("Candidate not found")

  const isMember = candidate.project.workspace.members.some(m => m.userId === session.user!.id)
  if (!isMember) throw new Error("Access denied")
  assertWriteRole(candidate.project.workspace.members.find((member) => member.userId === session.user!.id)?.role)

  const title = formData.get("title") as string
  const summary = formData.get("summary") as string

  if (!title || !summary) throw new Error("Title and summary are required")

  const before = { title: candidate.title, summary: candidate.summary }

  await prisma.changeCandidate.update({
    where: { id: candidateId },
    data: {
      title,
      summary,
      requiresHumanReview: true,
      editedByUserId: session.user.id,
    },
  })

  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId: candidate.projectId,
      targetType: "ChangeCandidate",
      targetId: candidateId,
      actionType: "edit",
      beforeText: JSON.stringify(before),
      afterText: JSON.stringify({ title, summary }),
    }
  })

  revalidatePath(`/dashboard/projects/${candidate.projectId}`)
}

async function requireProjectWriteAccess(projectId: string, userId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, workspace: { members: { some: { userId } } } },
    include: { workspace: { include: { members: { where: { userId }, select: { role: true } } } } },
  })
  if (!project) throw new Error("Project not found or access denied")
  assertWriteRole(project.workspace.members[0]?.role)
  return project
}

function stringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []
}

function uniqueStrings(values: string[]) {
  return [...new Set(values)]
}

function claimEvidenceArray(value: unknown) {
  if (!Array.isArray(value)) return [] as Array<{ text: string; evidenceIds: string[] }>
  return value.flatMap((claim) => {
    if (!claim || typeof claim !== "object" || Array.isArray(claim)) return []
    const record = claim as Record<string, unknown>
    const text = typeof record.text === "string" ? record.text.trim() : ""
    const evidenceIds = stringArray(record.evidenceIds)
    return text && evidenceIds.length > 0 ? [{ text, evidenceIds }] : []
  })
}

function uniqueClaimEvidence(claims: Array<{ text: string; evidenceIds: string[] }>) {
  const seen = new Set<string>()
  return claims.filter((claim) => {
    const key = `${claim.text}\u0000${claim.evidenceIds.join("\u0000")}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export async function addCandidateToDraft(projectId: string, candidateId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireProjectWriteAccess(projectId, session.user.id)

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`mergeecho:draft:${projectId}`}))`

    const candidate = await tx.changeCandidate.findFirst({
      where: { id: candidateId, projectId, status: "DRAFT", feedbackStatus: "NONE" },
      select: { id: true, title: true, summary: true },
    })
    if (!candidate) throw new Error("Candidate is no longer available for a release")

    const drafts = await tx.changelogPost.findMany({
      where: { projectId, status: "DRAFT" },
      orderBy: { updatedAt: "desc" },
      select: { id: true, bodyMarkdown: true, sourceCandidateIds: true },
    })
    const existingDraft = drafts.find((draft) => stringArray(draft.sourceCandidateIds).includes(candidateId))
    if (existingDraft) return
    if (drafts.length > 1 && drafts.slice(1).some((draft) => stringArray(draft.sourceCandidateIds).includes(candidateId))) {
      throw new Error("Candidate already belongs to another release batch")
    }

    const activeDraft = drafts[0]
    if (!activeDraft) {
      await tx.changelogPost.create({
        data: {
          projectId,
          title: "New Release",
          slug: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          bodyMarkdown: buildReleaseDraftMarkdown([candidate]),
          status: "DRAFT",
          authorId: session.user.id,
          sourceCandidateIds: [candidateId],
        },
      })
    } else {
      await tx.changelogPost.update({
        where: { id: activeDraft.id },
        data: {
          sourceCandidateIds: [...stringArray(activeDraft.sourceCandidateIds), candidateId],
          bodyMarkdown: appendCandidateToReleaseDraft(activeDraft.bodyMarkdown, candidate),
        },
      })
    }

    await tx.userActionLog.create({
      data: {
        userId: session.user.id,
        projectId,
        targetType: "ChangeCandidate",
        targetId: candidateId,
        actionType: "add_to_draft",
      },
    })
  })

  revalidatePath(`/dashboard/projects/${projectId}`)
}

/**
 * Creates an editable release draft from the strongest unassigned candidates.
 * Publishing still runs the full Quality Gate and always requires a human
 * decision, but assembling a first draft should not require manual copying.
 */
export async function createDraftFromPendingCandidates(projectId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireProjectWriteAccess(projectId, session.user.id)

  const draft = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`mergeecho:draft:${projectId}`}))`

    const drafts = await tx.changelogPost.findMany({
      where: { projectId, status: "DRAFT" },
      select: { sourceCandidateIds: true },
    })
    const reservedCandidateIds = new Set(drafts.flatMap((item) => stringArray(item.sourceCandidateIds)))
    const candidates = await tx.changeCandidate.findMany({
      where: {
        projectId,
        status: "DRAFT",
        feedbackStatus: "NONE",
        userImpactScore: { in: ["HIGH", "MEDIUM"] },
      },
      orderBy: [{ userImpactScore: "asc" }, { createdAt: "asc" }],
      take: 24,
      select: { id: true, title: true, summary: true },
    })
    const selected = candidates.filter((candidate) => !reservedCandidateIds.has(candidate.id)).slice(0, 12)
    if (selected.length === 0) {
      throw new Error("No high- or medium-impact candidates are available for a release draft")
    }

    const created = await tx.changelogPost.create({
      data: {
        projectId,
        title: "Release draft",
        slug: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        bodyMarkdown: buildReleaseDraftMarkdown(selected),
        status: "DRAFT",
        authorId: session.user.id,
        sourceCandidateIds: selected.map((candidate) => candidate.id),
      },
    })
    await tx.userActionLog.create({
      data: {
        userId: session.user.id,
        projectId,
        targetType: "ChangelogPost",
        targetId: created.id,
        actionType: "create_draft",
        afterText: JSON.stringify({ sourceCandidateIds: selected.map((candidate) => candidate.id), generatedFromCandidates: true }),
      },
    })
    return created
  })

  revalidatePath(`/dashboard/projects/${projectId}`)
  redirect(`/dashboard/projects/${projectId}?draft=${draft.id}`)
}

export async function loadSampleCandidates(projectId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const project = await prisma.project.findFirst({
    where: { id: projectId, workspace: { members: { some: { userId: session.user.id } } } },
    include: { workspace: { include: { members: { where: { userId: session.user.id }, select: { role: true } } } } }
  })

  if (!project) throw new Error("Project not found")

  const canWrite = ["OWNER", "ADMIN"].includes(project.workspace.members[0]?.role || "")
  if (!canWrite) throw new Error("Write access required")

  // Check if samples already exist to avoid duplicates
  const existing = await prisma.changeCandidate.count({
    where: { projectId, title: { startsWith: "[Demo] " } }
  })
  if (existing > 0) {
    revalidatePath(`/dashboard/projects/${projectId}`)
    return
  }

  // Demo source event + evidence so Quality Gate (requires evidence chain) can pass.
  const demoEvent = await prisma.sourceEvent.create({
    data: {
      projectId,
      eventType: "SCAN",
      repoFullName: "demo/mergeecho-sample",
      pullNumber: 42,
      payload: {
        demo: true,
        pull_request: {
          title: "feat: demo sample PR",
          body: "Synthetic PR used by Load sample data (demo).",
          base: { ref: "main" },
          labels: [{ name: "demo" }],
          merged: true,
        },
      },
      processingStatus: "COMPLETED",
      processedAt: new Date(),
    },
  })

  const prEvidence = await prisma.sourceEvidence.create({
    data: {
      sourceEventId: demoEvent.id,
      evidenceType: "PR",
      githubUrl: "https://github.com/demo/mergeecho-sample/pull/42",
      title: "feat: demo sample PR #42",
      bodySnippet: "Synthetic PR used by Load sample data (demo).",
      metadata: { demo: true, number: 42 },
    },
  })
  const commitEvidence = await prisma.sourceEvidence.create({
    data: {
      sourceEventId: demoEvent.id,
      evidenceType: "COMMIT",
      githubUrl: "https://github.com/demo/mergeecho-sample/commit/demo0001",
      title: "feat: add real-time collaboration",
      metadata: { demo: true, sha: "demo0001" },
    },
  })
  const diffEvidence = await prisma.sourceEvidence.create({
    data: {
      sourceEventId: demoEvent.id,
      evidenceType: "DIFF_SUMMARY",
      title: "Changed 6 files",
      bodySnippet: "- app/collab.ts (added)\n- app/sync.ts (modified)\n- app/billing/copy.tsx (modified)",
      metadata: { demo: true, totalFiles: 6 },
    },
  })
  const allEvidenceIds = [prEvidence.id, commitEvidence.id, diffEvidence.id]

  const samples = [
    {
      title: "[Demo] Add real-time collaboration to documents",
      summary: "Users can now edit the same document simultaneously with live cursors and presence indicators. Conflicts are resolved automatically using operational transformation.",
      category: "feature",
      userImpactScore: "HIGH" as const,
      aiConfidence: "HIGH" as const,
      confidenceReasons: ["Clear feature addition in PR title and description", "Multiple commits with detailed explanations", "Linked issue describes user request"],
      risks: [] as string[],
      requiresHumanReview: false,
      // Clean sample — safe for one-click demo publish
      includeInDemoDraft: true,
    },
    {
      title: "[Demo] Fix race condition in sync engine",
      summary: "Resolved a timing issue that could cause data loss when multiple users edited the same section at the same time.",
      category: "fix",
      userImpactScore: "HIGH" as const,
      aiConfidence: "MEDIUM" as const,
      confidenceReasons: ["Bug fix pattern in commits", "Test coverage mentioned"],
      risks: ["Low confidence on exact user impact without more context"],
      requiresHumanReview: true,
      // Left pending so users can explore review / warning UI
      includeInDemoDraft: false,
    },
    {
      title: "[Demo] Update billing page copy for clarity",
      summary: "Minor improvements to wording on the pricing and billing screens to reduce confusion for new users.",
      category: "improvement",
      userImpactScore: "LOW" as const,
      aiConfidence: "HIGH" as const,
      confidenceReasons: ["Small text changes", "No user-facing behavior change"],
      risks: [] as string[],
      requiresHumanReview: false,
      includeInDemoDraft: false,
    },
  ]

  const createdCandidates = [] as Array<{ id: string; title: string; summary: string; includeInDemoDraft: boolean }>
  for (const s of samples) {
    const candidate = await prisma.changeCandidate.create({
      data: {
        projectId,
        sourceEventId: demoEvent.id,
        title: s.title,
        summary: s.summary,
        category: s.category,
        audience: "customer",
        userImpactScore: s.userImpactScore,
        aiConfidence: s.aiConfidence,
        confidenceReasons: s.confidenceReasons,
        risks: s.risks,
        requiresHumanReview: s.requiresHumanReview,
        sourceEvidenceIds: allEvidenceIds,
        claimEvidence: [{ text: s.summary, evidenceIds: allEvidenceIds }],
        status: "DRAFT",
        feedbackStatus: "NONE",
      },
    })
    createdCandidates.push({ ...candidate, includeInDemoDraft: s.includeInDemoDraft })
  }

  // Draft only includes gate-clean samples so "Publish demo release" works without extra clicks.
  const draftCandidates = createdCandidates.filter((c) => c.includeInDemoDraft)
  const draftCandidateIds = draftCandidates.map((c) => c.id)
  await prisma.changelogPost.create({
    data: {
      projectId,
      title: "v1.4.0 - Collaboration & Fixes",
      slug: `demo-draft-${Date.now()}`,
      bodyMarkdown: "# What's new\n\n" + draftCandidates.map((c) => `### ${c.title}\n\n${c.summary}`).join("\n\n"),
      status: "DRAFT",
      authorId: session.user.id,
      sourceCandidateIds: draftCandidateIds,
      version: "v1.4.0",
    },
  })

  // Also create one published example so users can immediately see the public output
  const publishedCandidate = createdCandidates[2]
  await prisma.changeCandidate.update({
    where: { id: publishedCandidate.id },
    data: { status: "PUBLISHED" },
  })
  await prisma.changelogPost.create({
    data: {
      projectId,
      title: "v1.3.2 - Billing improvements",
      slug: `demo-published-${Date.now()}`,
      bodyMarkdown: `# What's new\n\n### ${publishedCandidate.title}\n\n${publishedCandidate.summary}\n\nPublished from demo data.`,
      status: "PUBLISHED",
      authorId: session.user.id,
      sourceCandidateIds: [publishedCandidate.id],
      version: "v1.3.2",
      publishedAt: new Date(),
    },
  })

  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId,
      targetType: "ChangeCandidate",
      targetId: "demo",
      actionType: "create",
      afterText: JSON.stringify({ count: samples.length, type: "demo", draftCreated: true, evidenceAttached: true }),
    },
  })

  revalidatePath(`/dashboard/projects/${projectId}`)
  revalidatePath(`/changelog/${project.slug}`)
}

export async function clearSampleCandidates(projectId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const project = await prisma.project.findFirst({
    where: { id: projectId, workspace: { members: { some: { userId: session.user.id } } } },
    include: { workspace: { include: { members: { where: { userId: session.user.id }, select: { role: true } } } } }
  })

  if (!project) throw new Error("Project not found")

  const canWrite = ["OWNER", "ADMIN"].includes(project.workspace.members[0]?.role || "")
  if (!canWrite) throw new Error("Write access required")

  // Delete demo candidates first (FK to source events)
  await prisma.changeCandidate.deleteMany({
    where: { projectId, title: { startsWith: "[Demo] " } }
  })

  // Demo posts (draft + published samples)
  await prisma.changelogPost.deleteMany({
    where: {
      projectId,
      OR: [
        { slug: { startsWith: "demo-" } },
        { title: { startsWith: "New Release" }, bodyMarkdown: "" },
      ],
    },
  })

  // Demo synthetic source events (+ cascade evidence)
  await prisma.sourceEvent.deleteMany({
    where: {
      projectId,
      OR: [
        { repoFullName: "demo/mergeecho-sample" },
        { payload: { path: ["demo"], equals: true } },
      ],
    },
  })

  await prisma.userActionLog.create({
    data: {
      userId: session.user.id,
      projectId,
      targetType: "ChangeCandidate",
      targetId: "demo",
      actionType: "delete",
      afterText: JSON.stringify({ type: "cleared demo" }),
    },
  })

  revalidatePath(`/dashboard/projects/${projectId}`)
  revalidatePath(`/changelog/${project.slug}`)
}
