import { auth } from "@/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { prisma } from "@/lib/prisma"
import {
  archiveRelease,
  cancelDraftSchedule,
  connectRepositoryFromSelection,
  connectRepositoryManually,
  createReleaseDraft,
  disconnectRepository,
  pruneStaleGitHubInstallations,
  publishDraft,
  retrySourceEvent,
  restoreArchivedRelease,
  scheduleDraft,
  updateRepositorySettings,
} from "./actions"
import {
  addCandidateToDraft,
  clearSampleCandidates,
  deleteCandidate,
  editCandidate,
  loadSampleCandidates,
  markCandidateInaccurate,
  mergeSelectedCandidates,
  restoreCandidate,
  updateCandidateStatus,
} from "./candidate-actions"
import { runQualityGate, getQualityGateSummary } from "@/lib/quality-gate"
import { getDraftPublishReadiness } from "@/lib/publishing"
import DraftEditor from "@/components/DraftEditor"
import CopyLink from "@/components/CopyLink"
import { listInstallationRepositories } from "@/lib/github"
import { getRepositoryIgnoreRules } from "@/lib/repository-filters"

export default async function ProjectPage({ 
  params, 
  searchParams 
}: { 
  params: Promise<{ id: string }>,
  searchParams: Promise<{ tab?: string; installed?: string; draft?: string; sort?: string }>
}) {
  const session = await auth()
  const { id } = await params
  const { tab, installed, draft: requestedDraftId, sort } = await searchParams
  const justInstalled = installed === "true"
  const sortBy = sort === 'impact' ? 'impact' : 'default'
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://mergeecho.com").replace(/\/$/, "")

  if (!session?.user) redirect("/login")

  const project = await prisma.project.findUnique({
    where: { id },
    include: { 
      workspace: { include: { members: { where: { userId: session.user.id }, select: { role: true } } } },
      integrations: true,
    },
  })

  if (!project || project.workspace.members.length === 0) {
    return <div className="p-10 text-white">Project not found.</div>
  }

  // Load recent ChangeCandidates for this project
  let pendingCandidates = await prisma.changeCandidate.findMany({
    where: { 
      projectId: id,
      status: { in: ["DRAFT", "HIDDEN"] }
    },
    orderBy: { createdAt: "desc" },
    take: 12,
    include: {
      sourceEvent: {
        include: {
          evidences: true,
        }
      },
    }
  })

  if (sortBy === 'impact') {
    const impactOrder = { HIGH: 3, MEDIUM: 2, LOW: 1 }
    pendingCandidates = [...pendingCandidates].sort((a, b) => {
      return (impactOrder[b.userImpactScore] || 0) - (impactOrder[a.userImpactScore] || 0) || a.createdAt.getTime() - b.createdAt.getTime()
    })
  }

  const publishedPosts = await prisma.changelogPost.findMany({
    where: { projectId: id, status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
    take: 5,
  })

  const draftPosts = await prisma.changelogPost.findMany({
    where: { projectId: id, status: "DRAFT" },
    orderBy: { updatedAt: "desc" },
  })
  const activeDraft = requestedDraftId
    ? draftPosts.find((draft) => draft.id === requestedDraftId) || draftPosts[0]
    : draftPosts[0]
  const activeDraftReadiness = activeDraft
    ? await getDraftPublishReadiness(id, activeDraft.id)
    : null

  const archivedPosts = await prisma.changelogPost.findMany({
    where: { projectId: id, status: "ARCHIVED" },
    orderBy: { updatedAt: "desc" },
    take: 5,
  })

  const recentSourceEvents = await prisma.sourceEvent.findMany({
    where: { projectId: id },
    orderBy: { createdAt: "desc" },
    take: 8,
    select: {
      id: true,
      eventType: true,
      repoFullName: true,
      pullNumber: true,
      processingStatus: true,
      processingAttempts: true,
      lastError: true,
      createdAt: true,
      processedAt: true,
    },
  })

  const canWrite = ["OWNER", "ADMIN"].includes(project.workspace.members[0]?.role || "")
  const mergeableCandidates = pendingCandidates.filter((candidate) => (
    candidate.status === "DRAFT" && candidate.feedbackStatus === "NONE"
  ))
  const currentDraftCandidateIds = new Set(stringList(activeDraft?.sourceCandidateIds))
  const candidateIdsReservedByOtherDrafts = new Set(
    draftPosts
      .filter((draft) => draft.id !== activeDraft?.id)
      .flatMap((draft) => stringList(draft.sourceCandidateIds)),
  )
  const candidatesAvailableForActiveDraft = mergeableCandidates.filter((candidate) => !candidateIdsReservedByOtherDrafts.has(candidate.id))
  const mergeSelectableCandidates = candidatesAvailableForActiveDraft.filter((candidate) => !currentDraftCandidateIds.has(candidate.id))
  const activeDraftWarnings = activeDraftReadiness?.warnings || []
  const activeDraftErrors = activeDraftReadiness?.errors || []
  const draftDefaultTone = getDraftTone(project.defaultTone)
  const draftDefaultAudience = getDraftAudience(project.defaultAudience)

  const activeTab = tab === "repositories" || tab === "insights" ? tab : "overview"

  const insights = activeTab === "insights" ? await getProjectInsights(id) : null

  const sourceEventsByStatus = Object.fromEntries(
    (insights?.[0] || []).map((item) => [item.processingStatus, item._count._all]),
  ) as Record<string, number>
  const aiJobsByStatus = Object.fromEntries(
    (insights?.[1] || []).map((item) => [item.status, item._count._all]),
  ) as Record<string, number>
  const candidatesByStatus = Object.fromEntries(
    (insights?.[3] || []).map((item) => [item.status, item._count._all]),
  ) as Record<string, number>
  const actionsByType = Object.fromEntries(
    (insights?.[5] || []).map((item) => [item.actionType, item._count._all]),
  ) as Record<string, number>
  const recentActivity = insights?.[6] || []
  const sourceEventTotal = Object.values(sourceEventsByStatus).reduce((total, count) => total + count, 0)
  const aiJobTotal = Object.values(aiJobsByStatus).reduce((total, count) => total + count, 0)
  const candidateTotal = Object.values(candidatesByStatus).reduce((total, count) => total + count, 0)
  const completedAiJobs = aiJobsByStatus.COMPLETED || 0
  const completedEvents = sourceEventsByStatus.COMPLETED || 0
  const averageAiDuration = insights?.[2]._avg.durationMs || null
  const aiTokenTotal = (insights?.[2]._sum.inputTokens || 0) + (insights?.[2]._sum.outputTokens || 0)

  const integrations = project.integrations.filter(i => i.isActive)
  const installationIds = [...new Set(project.integrations.flatMap((integration) => (
    integration.githubInstallationId ? [integration.githubInstallationId] : []
  )))]
  const repositoryLookups = activeTab === "repositories"
    ? await Promise.all(installationIds.map(async (installationId) => {
      try {
        const repositories = await listInstallationRepositories(Number(installationId))
        return { installationId, ok: true as const, repositories: repositories.map((repository) => ({ ...repository, installationId })) }
      } catch {
        // Stale/uninstalled GitHub App must not break the project page.
        return { installationId, ok: false as const, repositories: [] as Array<Awaited<ReturnType<typeof listInstallationRepositories>>[number] & { installationId: string }> }
      }
    }))
    : []
  const staleInstallationIds = repositoryLookups.filter((lookup) => !lookup.ok).map((lookup) => lookup.installationId)
  const connectedRepositoryNames = new Set(integrations.map((integration) => integration.repoFullName.toLowerCase()))
  const selectableRepositories = repositoryLookups
    .flatMap((lookup) => lookup.repositories)
    .filter((repository) => !connectedRepositoryNames.has(repository.fullName.toLowerCase()))
  const hasLiveInstallation = repositoryLookups.some((lookup) => lookup.ok)
  const hasInstallationPlaceholder = project.integrations.some((integration) =>
    integration.repoFullName.startsWith("__installation_")
  )

  return (
    <div className="min-h-screen bg-noise">
      <div className="border-b border-[var(--border)]">
        <div className="max-w-5xl mx-auto px-8 pt-8">
          <Link href="/dashboard" className="text-[13px] text-[var(--text-muted)] hover:text-white transition-colors">← Back to dashboard</Link>

          <div className="mt-4 flex items-end justify-between">
            <div>
              <div className="text-[12px] text-[var(--text-muted)]">{project.workspace.name}</div>
              <h1 className="text-2xl font-semibold tracking-tight mt-1">{project.name}</h1>
            </div>
            <Link 
              href="/dashboard" 
              className="text-[13px] px-4 py-2 rounded-lg border border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-white transition-colors"
            >
              All projects
            </Link>
          </div>

          {/* Tabs */}
          <div className="flex gap-6 mt-8 border-b border-[var(--border)]">
            <Link 
              href={`/dashboard/projects/${id}`}
              className={`pb-3 text-[13px] font-medium border-b-2 ${activeTab === "overview" ? "border-[var(--accent)] text-white" : "border-transparent text-[var(--text-muted)] hover:text-white transition-colors"}`}
            >
              Overview
            </Link>
            <Link 
              href={`/dashboard/projects/${id}?tab=repositories`}
              className={`pb-3 text-[13px] font-medium border-b-2 ${activeTab === "repositories" ? "border-[var(--accent)] text-white" : "border-transparent text-[var(--text-muted)] hover:text-white transition-colors"}`}
            >
              Repositories
            </Link>
            <Link
              href={`/dashboard/projects/${id}?tab=insights`}
              className={`pb-3 text-[13px] font-medium border-b-2 ${activeTab === "insights" ? "border-[var(--accent)] text-white" : "border-transparent text-[var(--text-muted)] hover:text-white transition-colors"}`}
            >
              Insights
            </Link>
            <Link 
              href={`/dashboard/projects/${id}/settings`}
              className="pb-3 text-[13px] font-medium text-[var(--text-muted)] hover:text-white transition-colors"
            >
              Settings
            </Link>
          </div>
        </div>
      </div>

      {justInstalled && (
        <div className="max-w-5xl mx-auto px-8 pt-6">
          <div className="rounded-lg border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-5 py-4 text-[14px] flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <div className="flex-1">
              <span className="font-medium text-[var(--accent)]">GitHub App installed.</span>{" "}
              Connect repositories below, then merge a PR to see your first AI candidates.
            </div>
            <Link 
              href="#repositories" 
              className="shrink-0 rounded-lg bg-white text-[#0c0c0f] px-4 py-1.5 text-[13px] font-medium hover:bg-white/90 transition-colors"
            >
              Go to repositories →
            </Link>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto px-8 py-8 text-[var(--text-primary)]">
        {activeTab === "overview" && (
          <div className="space-y-8">
            {/* Demo mode banner */}
            {pendingCandidates.some(c => c.title.startsWith("[Demo]")) && (
              <div className="rounded-lg border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-4 flex flex-col sm:flex-row items-start sm:items-center gap-3 text-[14px]">
                <div className="flex-1">
                  <span className="font-medium text-[var(--accent)]">Demo data active</span> — Explore evidence, scoring, Quality Gate, editing, and publishing.
                  <a href={`/changelog/${project.slug}`} target="_blank" className="ml-2 underline text-[var(--accent)] hover:text-[#a78bfa] transition-colors">View public example →</a>
                </div>
                <div className="flex gap-2">
                  {activeDraft && canWrite && (
                    <form action={publishDraft.bind(null, id, activeDraft.id)}>
                      <input type="hidden" name="acknowledgeWarnings" value="on" />
                      <button type="submit" className="text-[12px] px-3 py-1.5 rounded-lg bg-white text-[#0c0c0f] font-medium hover:bg-white/90 transition-colors">
                        Publish demo release
                      </button>
                    </form>
                  )}
                  {canWrite && (
                    <form action={async () => { "use server"; await clearSampleCandidates(id) }}>
                      <button type="submit" className="text-[12px] px-3 py-1.5 rounded-lg border border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-white transition-colors">
                        Clear demo
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )}
            {/* Quick Start Checklist for new users / waitlist validation */}
            {pendingCandidates.length === 0 && publishedPosts.length === 0 && (
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
                <div className="font-medium text-[15px] mb-3">Get your first changelog live in minutes</div>
                <ol className="space-y-2 text-[14px] text-[var(--text-secondary)] list-decimal list-inside">
                  <li>Go to the <Link href={`/dashboard/projects/${id}?tab=repositories`} className="underline text-[var(--accent)] hover:text-[#a78bfa] transition-colors">Repositories tab</Link> and connect your GitHub repo(s)</li>
                  <li>Merge a real PR in one of the connected repos</li>
                  <li>Come back — AI will create a candidate with evidence. Review, edit, publish.</li>
                  <li className="text-[var(--accent)]">Tip: Use &ldquo;Load sample data&rdquo; below to explore instantly.</li>
                </ol>
                <p className="mt-3 text-[12px] text-[var(--text-muted)]">Everything is backed by source evidence and runs through Quality Gates.</p>
              </div>
            )}

            {/* Pending Changes */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-[15px] font-semibold">Pending Changes</h2>
                <div className="flex items-center gap-2 text-[12px]">
                  <span className="text-[var(--text-muted)]">{pendingCandidates.length} candidates</span>
                  <div className="flex rounded border border-[var(--border)] text-[var(--text-muted)] text-[12px]">
                    <a href={`?sort=impact${tab ? `&tab=${tab}` : ''}`} className={`px-2 py-0.5 hover:bg-white/5 rounded-l transition-colors ${sortBy === 'impact' ? 'bg-white/[0.06]' : ''}`}>Sort by impact</a>
                    <a href={`?${tab ? `tab=${tab}` : ''}`} className={`px-2 py-0.5 hover:bg-white/5 border-l border-[var(--border)] rounded-r transition-colors ${sortBy === 'default' ? 'bg-white/[0.06]' : ''}`}>Default</a>
                  </div>
                </div>
              </div>

              {canWrite && mergeSelectableCandidates.length > 1 && (
                <form id="merge-candidates" action={mergeSelectedCandidates.bind(null, id)} className="mb-4 flex flex-col gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-end">
                  <label className="min-w-0 flex-1 text-[12px] text-[var(--text-secondary)]">
                    Merge selected candidates
                    <input
                      name="mergeTitle"
                      maxLength={120}
                      placeholder="Optional combined title"
                      className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/40 focus:outline-none transition-colors"
                    />
                  </label>
                  <button type="submit" className="rounded-lg border border-[var(--border)] px-4 py-2 text-[13px] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-white transition-colors">
                    Merge selected
                  </button>
                </form>
              )}

              {pendingCandidates.length === 0 ? (
                <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
                  <p className="text-[var(--text-secondary)] font-medium text-[15px]">No pending changes yet.</p>
                  <div className="mt-3 text-[14px] text-[var(--text-muted)] max-w-md mx-auto">
                    <p>1. Connect a repository in the Repositories tab</p>
                    <p>2. Merge a real PR on GitHub</p>
                    <p className="mt-2">AI will create candidates with evidence automatically.</p>
                  </div>
                  <div className="mt-4 flex flex-col sm:flex-row gap-3 justify-center">
                    <Link 
                      href={`/dashboard/projects/${id}?tab=repositories`} 
                      className="inline-block text-[13px] underline text-[var(--accent)] hover:text-[#a78bfa] transition-colors"
                    >
                      Go connect repositories →
                    </Link>
                    {canWrite && (
                      <form action={async () => { "use server"; await loadSampleCandidates(id) }}>
                        <button type="submit" className="text-[13px] px-4 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-[var(--border)] text-[var(--text-secondary)] hover:text-white transition-colors">
                          Load sample data
                        </button>
                      </form>
                    )}
                  </div>
                  <p className="mt-2 text-[11px] text-[var(--text-muted)]">Samples let you explore the full UI and Trust Layer immediately.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingCandidates.map((candidate) => (
                    <div key={candidate.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
                      {canWrite && mergeSelectableCandidates.length > 1 && candidate.status === "DRAFT" && candidate.feedbackStatus === "NONE" && !currentDraftCandidateIds.has(candidate.id) && (
                        <label className="mb-3 flex cursor-pointer items-center gap-2 text-xs text-white/60">
                          <input
                            type="checkbox"
                            name="candidateIds"
                            value={candidate.id}
                            form="merge-candidates"
                            className="h-3.5 w-3.5 accent-emerald-500"
                          />
                          Select for merge
                        </label>
                      )}
                      <form action={async (formData: FormData) => {
                        "use server"
                        await editCandidate(candidate.id, formData)
                      }}>
                        <div className="flex justify-between items-start gap-4">
                          <div className="flex-1 space-y-2">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className="text-[10px] px-2 py-0.5 rounded bg-white/10 uppercase tracking-[1px] font-medium">
                                {candidate.category}
                              </span>
                              <span className={`text-[10px] px-2 py-0.5 rounded font-medium flex items-center gap-1 ${getImpactColor(candidate.userImpactScore)}`}>
                                {candidate.userImpactScore === "HIGH" && "↑"} {candidate.userImpactScore} IMPACT
                              </span>
                              <span className={`text-[10px] px-2 py-0.5 rounded font-medium ${getConfidenceColor(candidate.aiConfidence)}`}>
                                {candidate.aiConfidence} CONFIDENCE
                              </span>
                              {candidate.feedbackStatus === "INACCURATE" && (
                                <span className="text-[10px] px-2 py-0.5 rounded bg-red-500/20 text-red-300">MARKED INACCURATE</span>
                              )}
                              {candidate.status === "HIDDEN" && (
                                <span className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-white/60">HIDDEN</span>
                              )}
                            </div>

                            <input 
                              name="title" 
                              defaultValue={candidate.title} 
                              className="w-full bg-transparent font-semibold text-lg border-b border-white/20 focus:border-white/60 outline-none" 
                            />
                            <textarea 
                              name="summary" 
                              defaultValue={candidate.summary} 
                              className="w-full bg-black/30 text-sm text-white/80 rounded p-2 min-h-[60px] border border-white/10 focus:border-white/30" 
                            />
                          </div>

                          {canWrite && <div className="flex flex-col gap-1.5 text-right min-w-[110px] text-xs">
                            <button type="submit" className="w-full px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-white">Save Edit</button>

                            {/* Quick add to draft */}
                            {activeDraft && candidatesAvailableForActiveDraft.some(c => c.id === candidate.id) && (
                              <button 
                                formAction={async () => { "use server"; await addCandidateToDraft(id, candidate.id) }} 
                                className="w-full px-3 py-1 bg-emerald-600 hover:bg-emerald-500 rounded text-white font-medium"
                              >
                                + Add to Draft
                              </button>
                            )}

                            {candidate.status === "DRAFT" ? (
                              <button formAction={async () => { "use server"; await updateCandidateStatus(candidate.id, "HIDDEN") }} className="w-full px-3 py-1 border border-white/20 hover:bg-white/5 rounded">Hide</button>
                            ) : (
                              <button formAction={async () => { "use server"; await restoreCandidate(candidate.id) }} className="w-full px-3 py-1 border border-white/20 hover:bg-white/5 rounded">Restore</button>
                            )}
                            {candidate.status === "DRAFT" && (
                              <>
                                <input
                                  name="feedbackNote"
                                  maxLength={1000}
                                  placeholder="Why inaccurate? (optional)"
                                  className="w-full rounded border border-white/15 bg-black px-2 py-1 text-[10px] text-white placeholder:text-white/30 focus:border-white/40 focus:outline-none"
                                />
                                <button formAction={async (formData: FormData) => { "use server"; await markCandidateInaccurate(candidate.id, formData) }} className="w-full px-3 py-1 border border-amber-400/40 text-amber-300 hover:bg-amber-950/30 rounded">Inaccurate</button>
                              </>
                            )}
                            <button formAction={async () => { "use server"; await deleteCandidate(candidate.id) }} className="w-full px-3 py-1 border border-red-500/30 text-red-400 hover:bg-red-950/30 rounded">Reject</button>
                          </div>}
                        </div>
                      </form>

                      {/* Quality Gate - prominent */}
                      {(() => {
                        const gate = runQualityGate(candidate);
                        return (
                          <div className={`mt-3 mb-1 inline-flex items-center gap-2 rounded-lg px-2.5 py-1 text-[10px] font-medium ${gate.canPublish ? "bg-emerald-500/15 text-emerald-400" : "bg-red-500/15 text-red-300"}`}>
                            {gate.canPublish ? "✓ Quality Gate passed" : "⚠ Quality Gate issues"}
                            <span className="text-white/40">• {getQualityGateSummary(gate)}</span>
                          </div>
                        );
                      })()}

                      {/* Gate details */}
                      {(() => {
                        const gate = runQualityGate(candidate);
                        if (gate.errors.length === 0 && gate.warnings.length === 0) return null;
                        return (
                          <div className="mt-1 mb-2 text-[10px] space-y-0.5">
                            {gate.errors.map((e, i) => <div key={i} className="text-red-400">✗ {e}</div>)}
                            {gate.warnings.map((w, i) => <div key={i} className="text-amber-300">⚠ {w}</div>)}
                          </div>
                        );
                      })()}

                      <div className="text-[10px] text-white/40 flex items-center gap-2">
                        {candidate.requiresHumanReview ? "Needs human review • " : ""} Created {new Date(candidate.createdAt).toLocaleDateString()}
                      </div>
                      {(() => {
                        const evidenceIds = new Set(stringList(candidate.sourceEvidenceIds))
                        const evidence = candidate.sourceEvent?.evidences.filter((item) => evidenceIds.has(item.id)) || []
                        const confidenceReasons = stringList(candidate.confidenceReasons)
                        const risks = stringList(candidate.risks)

                        return (
                          <details className="mt-4 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs">
                            <summary className="cursor-pointer list-none text-white/80 marker:content-none">
                              <span className="font-medium">Evidence and AI assessment</span>
                              <span className="ml-2 text-white/45">{evidence.length || (candidate.title.startsWith("[Demo]") ? 2 : 0)} linked source{(evidence.length || (candidate.title.startsWith("[Demo]") ? 2 : 0)) === 1 ? "" : "s"}</span>
                            </summary>
                            <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
                              <div>
                                <div className="text-[10px] font-medium uppercase tracking-wide text-white/45">Linked source evidence</div>
                                {evidence.length === 0 && !candidate.title.startsWith("[Demo]") ? (
                                  <p className="mt-1 text-white/55">No linked evidence. This candidate cannot be published.</p>
                                ) : (
                                  <ul className="mt-2 space-y-2">
                                    {evidence.length > 0 && evidence.map((item) => (
                                      <li key={item.id} className="rounded-lg border border-white/10 bg-zinc-950/70 px-3 py-2">
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                          <span className="font-mono text-[10px] text-emerald-300">{formatEvidenceType(item.evidenceType)}</span>
                                          {item.githubUrl ? (
                                            <a href={item.githubUrl} target="_blank" rel="noreferrer" className="font-medium text-white underline decoration-white/30 underline-offset-2 hover:decoration-white">
                                              {item.title || "Open source evidence"}
                                            </a>
                                          ) : (
                                            <span className="font-medium text-white/80">{item.title || "Source evidence"}</span>
                                          )}
                                        </div>
                                        {item.bodySnippet && <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-white/55">{item.bodySnippet}</p>}
                                      </li>
                                    ))}
                                    {candidate.title.startsWith("[Demo]") && evidence.length === 0 && (
                                      <>
                                        <li className="text-emerald-400/80">→ PR #142: Add real-time collaboration</li>
                                        <li className="text-emerald-400/80">→ Commit a3f2b1c - Implement presence</li>
                                      </>
                                    )}
                                  </ul>
                                )}
                              </div>
                              {(confidenceReasons.length > 0 || risks.length > 0) && (
                                <div className="grid gap-3 sm:grid-cols-2">
                                  {confidenceReasons.length > 0 && (
                                    <div>
                                      <div className="text-[10px] font-medium uppercase tracking-wide text-white/45">Confidence rationale</div>
                                      <ul className="mt-1.5 space-y-1 text-white/65">
                                        {confidenceReasons.map((reason) => <li key={reason}>{reason}</li>)}
                                      </ul>
                                    </div>
                                  )}
                                  {risks.length > 0 && (
                                    <div>
                                      <div className="text-[10px] font-medium uppercase tracking-wide text-amber-300/75">Risks flagged by AI</div>
                                      <ul className="mt-1.5 space-y-1 text-amber-100/75">
                                        {risks.map((risk) => <li key={risk}>{risk}</li>)}
                                      </ul>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </details>
                        )
                      })()}
                      {candidate.feedbackNote && (
                        <div className="mt-2 text-[10px] text-amber-200">Feedback: {candidate.feedbackNote}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-xl font-semibold">Automation health</h2>
                  <p className="mt-1 text-sm text-white/60">Recent GitHub deliveries and their processing status.</p>
                </div>
                {recentSourceEvents.some((event) => event.processingStatus === "FAILED") && (
                  <span className="rounded-full bg-red-500/15 px-3 py-1 text-xs text-red-300">
                    {recentSourceEvents.filter((event) => event.processingStatus === "FAILED").length} needs attention
                  </span>
                )}
              </div>

              {recentSourceEvents.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-zinc-900 p-6 text-sm">
                  <p className="text-white/70">No GitHub deliveries yet.</p>
                  <ol className="mt-3 list-decimal list-inside text-white/60 space-y-1 text-sm">
                    <li>Connect a repository in the <Link href={`/dashboard/projects/${id}?tab=repositories`} className="underline">Repositories tab</Link></li>
                    <li>Merge (or create) a PR in that repo</li>
                    <li>Wait a few seconds — candidates will appear here automatically</li>
                  </ol>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900">
                  {recentSourceEvents.map((event) => (
                    <div key={event.id} className="border-b border-white/10 p-4 last:border-0">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`rounded px-2 py-0.5 text-[10px] font-medium ${getEventStatusColor(event.processingStatus)}`}>
                              {getEventStatusLabel(event.processingStatus)}
                            </span>
                            <span className="font-mono text-sm text-white/80">
                              {event.repoFullName || "Unknown repository"}{event.pullNumber ? ` · PR #${event.pullNumber}` : ""}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-white/50">
                            {event.eventType === "WEBHOOK" ? "GitHub webhook" : "Compensation scan"} · {formatEventDate(event.createdAt)} · attempt {event.processingAttempts || 0}
                          </p>
                          {event.lastError && (
                            <p className={`mt-2 max-w-2xl text-xs ${event.processingStatus === "FAILED" ? "text-red-300" : "text-amber-300"}`}>
                              {event.processingStatus === "FAILED" ? "Failure: " : "Reason: "}{event.lastError}
                            </p>
                          )}
                        </div>

                        {canWrite && event.processingStatus === "FAILED" && (
                          <form action={retrySourceEvent.bind(null, id, event.id)}>
                            <button type="submit" className="rounded-lg border border-white/20 px-3 py-2 text-xs hover:bg-white/5">
                              Retry processing
                            </button>
                          </form>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-end justify-between gap-4 mb-3">
                <div>
                  <h3 className="font-medium">Release batches</h3>
                  <p className="mt-1 text-sm text-white/60">Keep parallel releases separate, then publish immediately or schedule one for later.</p>
                </div>
                {canWrite && (
                  <details className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-sm">
                    <summary className="cursor-pointer">New release batch</summary>
                    <form action={createReleaseDraft.bind(null, id)} className="mt-3 grid w-72 gap-3">
                      <input name="title" defaultValue="Draft Release" maxLength={160} required className="rounded-lg border border-white/15 bg-black px-3 py-2 text-sm focus:border-white/40 focus:outline-none" />
                      <input name="version" placeholder="Version (optional)" maxLength={80} className="rounded-lg border border-white/15 bg-black px-3 py-2 text-sm focus:border-white/40 focus:outline-none" />
                      <button type="submit" className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-black hover:bg-zinc-200">Create batch</button>
                    </form>
                  </details>
                )}
              </div>

              {draftPosts.length > 0 && (
                <div className="mb-5 flex flex-wrap gap-2">
                  {draftPosts.map((draft) => (
                    <Link
                      key={draft.id}
                      href={`/dashboard/projects/${id}?draft=${draft.id}`}
                      className={`rounded-lg border px-3 py-2 text-xs ${draft.id === activeDraft?.id ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-200" : "border-white/15 text-white/60 hover:bg-white/5"}`}
                    >
                      <span className="font-medium">{draft.version || draft.title}</span>
                      {draft.scheduledFor && <span className="ml-2 text-white/50">scheduled</span>}
                    </Link>
                  ))}
                </div>
              )}

              {activeDraft ? (
                <>
                  <div className="mb-4 rounded-2xl border border-white/10 bg-zinc-900 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium">{activeDraft.version ? `${activeDraft.version} · ` : ""}{activeDraft.title}</div>
                        {activeDraft.scheduledFor ? (
                          <p className="mt-1 text-xs text-emerald-300">Scheduled for {formatEventDate(activeDraft.scheduledFor)}</p>
                        ) : (
                          <p className="mt-1 text-xs text-white/50">Not scheduled</p>
                        )}
                        {activeDraft.publishError && <p className="mt-2 text-xs text-red-300">Scheduled publish paused: {activeDraft.publishError}</p>}
                      </div>
                      {canWrite && activeDraft.scheduledFor && (
                        <form action={cancelDraftSchedule.bind(null, id, activeDraft.id)}>
                          <button type="submit" className="rounded-lg border border-white/20 px-3 py-2 text-xs hover:bg-white/5">Cancel schedule</button>
                        </form>
                      )}
                    </div>
                    {canWrite && !activeDraft.scheduledFor && activeDraftWarnings.length === 0 && activeDraftErrors.length === 0 && (
                      <form action={scheduleDraft.bind(null, id, activeDraft.id)} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
                        <label className="grid gap-1 text-xs text-white/60">
                          Publish at
                          <input type="datetime-local" name="scheduledFor" required className="rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none" />
                        </label>
                        <button type="submit" className="rounded-lg border border-white/20 px-3 py-2 text-xs hover:bg-white/5">Schedule publish</button>
                      </form>
                    )}
                    {canWrite && !activeDraft.scheduledFor && (activeDraftWarnings.length > 0 || activeDraftErrors.length > 0) && (
                      <p className="mt-4 text-xs text-amber-200/85">Scheduling is unavailable until this release has no quality warnings or errors. Scheduled publishing cannot acknowledge review warnings automatically.</p>
                    )}
                  </div>

                  {/* Live Quality Gate status for current draft */}
                  {(activeDraftErrors.length > 0 || activeDraftWarnings.length > 0) && (
                    <div className="mb-4 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4 text-sm">
                      <div className="font-medium mb-1">Quality Gate for this draft</div>
                      {activeDraftErrors.length > 0 && (
                        <ul className="text-red-300 list-disc pl-4">
                          {activeDraftErrors.map((e, i) => <li key={i}>{e}</li>)}
                        </ul>
                      )}
                      {activeDraftWarnings.length > 0 && (
                        <ul className="text-amber-200 list-disc pl-4 mt-1">
                          {activeDraftWarnings.map((w, i) => <li key={i}>{w}</li>)}
                        </ul>
                      )}
                    </div>
                  )}

                  <DraftEditor 
                    key={activeDraft.id}
                    projectId={id}
                    draftId={activeDraft.id}
                    initialDraft={activeDraft.bodyMarkdown}
                    initialTitle={activeDraft.title}
                    initialVersion={activeDraft.version}
                    initialCandidateIds={stringList(activeDraft.sourceCandidateIds)}
                    initialUpdatedAt={activeDraft.updatedAt.toISOString()}
                    initialTone={draftDefaultTone}
                    initialAudience={draftDefaultAudience}
                    candidates={candidatesAvailableForActiveDraft.map(c => ({
                      id: c.id,
                      title: c.title,
                      summary: c.summary,
                      category: c.category
                    }))} 
                  />

                  <form action={publishDraft.bind(null, id, activeDraft.id)} className="mt-4 rounded-2xl border border-white/10 bg-zinc-900 p-4">
                    {activeDraftErrors.length > 0 && (
                      <div role="alert" className="mb-4 rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs text-red-100">
                        <p className="font-medium">Publishing is blocked</p>
                        <ul className="mt-1.5 space-y-1 text-red-100/80">
                          {activeDraftErrors.map((error) => <li key={error}>{error}</li>)}
                        </ul>
                      </div>
                    )}
                    {activeDraftWarnings.length > 0 && (
                      <div className="mb-4 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-3 text-xs text-amber-50">
                        <p className="font-medium">Explicit review required</p>
                        <ul className="mt-1.5 space-y-1 text-amber-50/80">
                          {activeDraftWarnings.map((warning) => <li key={warning}>{warning}</li>)}
                        </ul>
                        <label className="mt-3 flex cursor-pointer items-start gap-2 text-amber-50">
                          <input name="acknowledgeWarnings" type="checkbox" required className="mt-0.5 h-3.5 w-3.5 accent-emerald-500" />
                          <span>I reviewed every warning and accept responsibility for publishing this release.</span>
                        </label>
                      </div>
                    )}
                    <button 
                      type="submit"
                      className="px-6 py-2 rounded-xl bg-white text-black font-medium text-sm hover:bg-zinc-200"
                      disabled={!canWrite || activeDraftErrors.length > 0}
                    >
                      Publish now to Public Changelog (runs Quality Gate)
                    </button>
                    <p className="text-xs text-white/50 mt-1">This will make it visible at <a href={`/changelog/${project.slug}`} className="underline" target="_blank" rel="noreferrer">/changelog/{project.slug}</a></p>
                  </form>
                </>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/15 p-6 text-sm text-white/60">
                  Create a release batch to start assembling a changelog.
                  {pendingCandidates.length > 0 && <span className="block mt-1 text-white/50">Select candidates above or use the batch form.</span>}
                </div>
              )}
            </div>

            <div className="mt-8">
              <h3 className="font-medium mb-3">Published Releases</h3>
              {publishedPosts.length === 0 ? (
                <div>
                  <p className="text-sm text-white/60">No published releases yet.</p>
                  {pendingCandidates.some(c => c.title.startsWith("[Demo]")) && (
                    <p className="text-xs text-emerald-400 mt-1">Use the demo draft above to publish your first example changelog.</p>
                  )}
                </div>
              ) : (
                <ul className="space-y-2 text-sm">
                  {publishedPosts.map((post) => (
                    <li key={post.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 px-3 py-2">
                      <a href={`/changelog/${project.slug}`} target="_blank" className="underline">
                        {post.version ? `${post.version} · ` : ''}{post.title} — {post.publishedAt ? new Date(post.publishedAt).toLocaleDateString() : ''}
                      </a>
                      <CopyLink url={`${appUrl}/changelog/${project.slug}`} label="Copy public link" />
                      {canWrite && (
                        <form action={archiveRelease.bind(null, id, post.id)}>
                          <button type="submit" className="text-xs text-amber-300 hover:text-amber-200">Archive / retract</button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {archivedPosts.length > 0 && (
              <div>
                <h3 className="font-medium mb-3">Archived Releases</h3>
                <ul className="space-y-2 text-sm text-white/60">
                  {archivedPosts.map((post) => (
                    <li key={post.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 px-3 py-2">
                      <span>{post.version ? `${post.version} · ` : ''}{post.title}</span>
                      {canWrite && (
                        <form action={restoreArchivedRelease.bind(null, id, post.id)}>
                          <button type="submit" className="text-xs text-emerald-300 hover:text-emerald-200">Restore to public changelog</button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeTab === "insights" && (
          <div className="space-y-8">
            <div>
              <h2 className="text-xl font-semibold">Automation Insights</h2>
              <p className="mt-1 text-sm text-white/60">All-time automation metrics with editor feedback from the last 30 days.</p>
              {sourceEventTotal === 0 && (
                <div className="mt-3 rounded-xl border border-white/10 bg-zinc-900 px-4 py-3 text-sm text-white/70">
                  No data yet. Connect a repository and merge a PR to start seeing metrics and feedback here.
                </div>
              )}
            </div>

            <div className="grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
              <InsightMetric
                label="Webhook processing"
                value={formatRate(completedEvents, sourceEventTotal)}
                detail={sourceEventTotal ? `${completedEvents} completed of ${sourceEventTotal}` : "No source events yet"}
                tone={(sourceEventsByStatus.FAILED || 0) > 0 ? "danger" : "default"}
              />
              <InsightMetric
                label="AI job success"
                value={formatRate(completedAiJobs, aiJobTotal)}
                detail={aiJobTotal ? `${completedAiJobs} completed of ${aiJobTotal}` : "No AI jobs yet"}
                tone={(aiJobsByStatus.FAILED || 0) > 0 ? "danger" : "default"}
              />
              <InsightMetric
                label="AI processing time"
                value={averageAiDuration ? formatDuration(averageAiDuration) : "-"}
                detail={averageAiDuration ? "Average completed job" : "No completed jobs yet"}
              />
              <InsightMetric
                label="AI tokens processed"
                value={formatNumber(aiTokenTotal)}
                detail={completedAiJobs ? "Across completed jobs" : "No completed jobs yet"}
              />
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <section className="rounded-2xl border border-white/10 bg-zinc-900 p-5">
                <h3 className="font-medium">Candidate outcomes</h3>
                <p className="mt-1 text-xs text-white/50">{candidateTotal ? `${candidateTotal} candidates generated` : "No candidates generated yet"}</p>
                <dl className="mt-5 grid grid-cols-2 gap-4">
                  <InsightDefinition label="Ready to review" value={(candidatesByStatus.DRAFT || 0).toString()} />
                  <InsightDefinition label="Published" value={(candidatesByStatus.PUBLISHED || 0).toString()} />
                  <InsightDefinition label="Hidden" value={(candidatesByStatus.HIDDEN || 0).toString()} />
                  <InsightDefinition label="Rejected" value={(candidatesByStatus.REJECTED || 0).toString()} />
                </dl>
                {candidateTotal > 0 && (candidatesByStatus.DRAFT || 0) > 5 && (
                  <p className="mt-3 text-xs text-amber-400">Tip: Many candidates pending — consider merging or publishing more frequently.</p>
                )}
              </section>

              <section className="rounded-2xl border border-white/10 bg-zinc-900 p-5">
                <h3 className="font-medium">Editor feedback</h3>
                <p className="mt-1 text-xs text-white/50">Last 30 days. Use this to tune prompts and repository rules.</p>
                <dl className="mt-5 grid grid-cols-2 gap-4">
                  <InsightDefinition label="Edits" value={(actionsByType.edit || 0).toString()} />
                  <InsightDefinition label="Marked inaccurate" value={(insights?.[4] || 0).toString()} tone={(insights?.[4] || 0) > 0 ? "warning" : "default"} />
                  <InsightDefinition label="Rejected" value={(actionsByType.delete || 0).toString()} />
                  <InsightDefinition label="Published" value={(actionsByType.publish || 0).toString()} />
                </dl>
              </section>

              <section className="rounded-2xl border border-white/10 bg-zinc-900 p-5">
                <h3 className="font-medium">Attention needed</h3>
                <p className="mt-1 text-xs text-white/50">Failures are retained so they can be retried from Overview.</p>
                <dl className="mt-5 grid grid-cols-2 gap-4">
                  <InsightDefinition label="Failed events" value={(sourceEventsByStatus.FAILED || 0).toString()} tone={(sourceEventsByStatus.FAILED || 0) > 0 ? "danger" : "default"} />
                  <InsightDefinition label="Failed AI jobs" value={(aiJobsByStatus.FAILED || 0).toString()} tone={(aiJobsByStatus.FAILED || 0) > 0 ? "danger" : "default"} />
                  <InsightDefinition label="Queued events" value={(sourceEventsByStatus.PENDING || 0).toString()} />
                  <InsightDefinition label="Processing now" value={(sourceEventsByStatus.PROCESSING || 0).toString()} />
                </dl>
              </section>
            </div>

            <section className="rounded-2xl border border-white/10 bg-zinc-900 p-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3 className="font-medium">Recent activity</h3>
                  <p className="mt-1 text-xs text-white/50">The latest 12 recorded actions in this project.</p>
                </div>
                <a
                  href={`/api/projects/${id}/activity.csv`}
                  download
                  className="rounded-lg border border-white/15 px-3 py-2 text-xs text-white/65 hover:bg-white/5 hover:text-white"
                >
                  Download CSV
                </a>
              </div>

              {recentActivity.length === 0 ? (
                <p className="mt-5 text-sm text-white/55">No recorded project activity yet.</p>
              ) : (
                <ol className="mt-5 divide-y divide-white/10">
                  {recentActivity.map((activity) => (
                    <li key={activity.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-sm text-white/85">
                          <span className="font-medium">{activity.user.name || activity.user.email}</span>{" "}
                          <span className="text-white/60">{getActivityLabel(activity.actionType)}</span>
                        </p>
                        <p className="mt-1 font-mono text-[10px] uppercase tracking-wide text-white/35">{activity.targetType}</p>
                      </div>
                      <time className="whitespace-nowrap text-xs text-white/45">{formatEventDate(activity.createdAt)}</time>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        )}

        {activeTab === "repositories" && (
          <div id="repositories">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-semibold">Connected Repositories</h2>
                <p className="text-sm text-white/60">Merge PRs in these repos to generate Change Candidates</p>
              </div>

              {canWrite ? (
                <a 
                  href={`/api/github/install?projectId=${id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-white text-black px-5 py-2 text-sm font-medium hover:bg-zinc-200"
                >
                  Install GitHub App &amp; Connect Repo
                </a>
              ) : (
                <span className="text-xs text-white/50">An owner or admin can connect repositories.</span>
              )}
            </div>

            {installed === "true" && !justInstalled && (
              <div className="mb-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400">
                GitHub App installed successfully! Now select the repositories you want to track.
              </div>
            )}

            {canWrite && (staleInstallationIds.length > 0 || (hasInstallationPlaceholder && !hasLiveInstallation && installationIds.length > 0)) && (
              <div className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                <p className="font-medium text-amber-300">GitHub App installation is missing or expired.</p>
                <p className="mt-1 text-white/70">
                  MergeEcho cannot list repositories until the app is installed again on your GitHub account/org.
                  {staleInstallationIds.length > 0 && (
                    <> Stale installation id{staleInstallationIds.length > 1 ? "s" : ""}: {staleInstallationIds.join(", ")}.</>
                  )}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={`/api/github/install?projectId=${id}`}
                    className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-zinc-200"
                  >
                    Reinstall GitHub App
                  </a>
                  <form action={async () => { "use server"; await pruneStaleGitHubInstallations(id) }}>
                    <button type="submit" className="rounded-lg border border-white/20 px-3 py-1.5 text-xs hover:bg-white/5">
                      Clear stale install records
                    </button>
                  </form>
                </div>
              </div>
            )}

            {integrations.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-zinc-900 p-8 text-center">
                <p className="text-white/70">No repositories connected yet.</p>
                {canWrite && <a 
                  href={`/api/github/install?projectId=${id}`}
                  className="mt-4 inline-block text-sm underline"
                >
                  Install MergeEcho GitHub App →
                </a>}
                <p className="mt-6 text-xs text-white/50 max-w-md mx-auto">
                  After installing the app on GitHub, you will be redirected back here. 
                  You can then choose repositories from the installation below.
                </p>
                {canWrite && (
                  <p className="mt-3 text-xs text-white/40 max-w-md mx-auto">
                    Prefer the demo first? Use <span className="text-white/70">Load sample data</span> on the Overview tab — no App required.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {integrations.map((integration) => (
                  <div key={integration.id} className="rounded-2xl border border-white/10 bg-zinc-900 px-6 py-5 flex items-start justify-between gap-5">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium font-mono">{integration.repoFullName}</div>
                      <div className="text-xs text-white/50 mt-0.5">
                        Watching: {integration.watchedBranches.join(", ")} 
                        {integration.labelFilters.length > 0 && ` • Labels: ${integration.labelFilters.join(", ")}`}
                      </div>
                      {getRepositoryIgnoreRules(integration.ignoreRules).ignoredKeywords.length > 0 && (
                        <div className="text-xs text-white/50 mt-0.5">
                          Ignored keywords: {getRepositoryIgnoreRules(integration.ignoreRules).ignoredKeywords.join(", ")}
                        </div>
                      )}
                      {getRepositoryIgnoreRules(integration.ignoreRules).ignoredLabels.length > 0 && (
                        <div className="text-xs text-white/50 mt-0.5">Ignored labels: {getRepositoryIgnoreRules(integration.ignoreRules).ignoredLabels.join(", ")}</div>
                      )}
                      {getRepositoryIgnoreRules(integration.ignoreRules).ignoredAuthors.length > 0 && (
                        <div className="text-xs text-white/50 mt-0.5">Ignored authors: {getRepositoryIgnoreRules(integration.ignoreRules).ignoredAuthors.join(", ")}</div>
                      )}
                      {getRepositoryIgnoreRules(integration.ignoreRules).ignoredPaths.length > 0 && (
                        <div className="text-xs text-white/50 mt-0.5">Ignored paths: {getRepositoryIgnoreRules(integration.ignoreRules).ignoredPaths.join(", ")}</div>
                      )}

                      {canWrite && (
                        <details className="mt-4 max-w-2xl">
                          <summary className="cursor-pointer text-xs text-emerald-400 hover:text-emerald-300">Configure filters and rules</summary>
                          <form action={updateRepositorySettings.bind(null, id, integration.id)} className="mt-3 grid gap-3 rounded-xl border border-white/10 bg-black/20 p-4">
                            <label className="grid gap-1 text-xs text-white/60">
                              Watched branches <span className="text-white/35">(comma-separated)</span>
                              <input
                                name="watchedBranches"
                                defaultValue={integration.watchedBranches.join(", ")}
                                required
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
                              />
                            </label>
                            <label className="grid gap-1 text-xs text-white/60">
                              Required labels <span className="text-white/35">(optional, comma-separated)</span>
                              <input
                                name="labelFilters"
                                defaultValue={integration.labelFilters.join(", ")}
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
                              />
                            </label>
                            <label className="grid gap-1 text-xs text-white/60">
                              Ignore keywords <span className="text-white/35">(optional, matched in PR title and description)</span>
                              <input
                                name="ignoredKeywords"
                                defaultValue={getRepositoryIgnoreRules(integration.ignoreRules).ignoredKeywords.join(", ")}
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
                              />
                            </label>
                            <label className="grid gap-1 text-xs text-white/60">
                              Ignore labels <span className="text-white/35">(optional, exact match)</span>
                              <input
                                name="ignoredLabels"
                                defaultValue={getRepositoryIgnoreRules(integration.ignoreRules).ignoredLabels.join(", ")}
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
                              />
                            </label>
                            <label className="grid gap-1 text-xs text-white/60">
                              Ignore authors <span className="text-white/35">(optional, GitHub usernames)</span>
                              <input
                                name="ignoredAuthors"
                                defaultValue={getRepositoryIgnoreRules(integration.ignoreRules).ignoredAuthors.join(", ")}
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
                              />
                            </label>
                            <label className="grid gap-1 text-xs text-white/60">
                              Ignore paths <span className="text-white/35">(optional, prefixes such as docs/ or generated/*)</span>
                              <input
                                name="ignoredPaths"
                                defaultValue={getRepositoryIgnoreRules(integration.ignoreRules).ignoredPaths.join(", ")}
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
                              />
                              <span className="text-[11px] text-white/40">A PR is ignored by path only when every changed file matches.</span>
                            </label>
                            <button type="submit" className="justify-self-start rounded-lg bg-white px-3 py-2 text-xs font-medium text-black hover:bg-zinc-200">
                              Save repository rules
                            </button>
                          </form>
                        </details>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-xs px-2.5 py-1 bg-white/10 rounded">Active</div>
                      {canWrite && (
                        <form action={disconnectRepository.bind(null, id, integration.id)}>
                          <button 
                            type="submit"
                            className="text-xs px-3 py-1 rounded border border-red-400/40 text-red-300 hover:bg-red-950/40"
                          >
                            Disconnect
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {canWrite && installationIds.length > 0 && (
              <div className="mt-8 rounded-2xl border border-white/10 bg-zinc-900 p-6">
                <div className="font-medium">Add repositories</div>
                <p className="mt-1 text-xs text-white/60">Choose from repositories available to the installed GitHub App. Newly connected repositories default to their GitHub default branch.</p>

                {selectableRepositories.length > 0 ? (
                  <form action={connectRepositoryFromSelection.bind(null, id)} className="mt-4 flex flex-col gap-3 sm:flex-row">
                    <select
                      name="repository"
                      defaultValue=""
                      required
                      className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black px-4 py-2.5 text-sm font-mono focus:border-white/40 focus:outline-none"
                    >
                      <option value="" disabled>Select a repository…</option>
                      {selectableRepositories.map((repository) => (
                        <option key={`${repository.installationId}-${repository.id}`} value={`${repository.installationId}::${repository.fullName}`}>
                          {repository.fullName}{repository.isPrivate ? " · private" : ""}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className="rounded-xl bg-white px-6 py-2.5 text-sm font-medium text-black hover:bg-zinc-200">
                      Connect selected repo
                    </button>
                  </form>
                ) : (
                  <p className="mt-4 text-xs text-white/50">No additional repositories were returned by GitHub. Check the App installation&apos;s repository access, or enter a repository manually below.</p>
                )}

                <details className="mt-5">
                  <summary className="cursor-pointer text-xs text-white/60 hover:text-white">Connect manually instead</summary>
                  <form action={connectRepositoryManually.bind(null, id)} className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
                    {installationIds.length > 1 ? (
                      <select name="installationId" defaultValue={installationIds[0]} className="rounded-xl border border-white/15 bg-black px-4 py-2 text-sm focus:border-white/40 focus:outline-none sm:col-span-2">
                        {installationIds.map((installationId) => <option key={installationId} value={installationId}>GitHub installation {installationId}</option>)}
                      </select>
                    ) : (
                      <input type="hidden" name="installationId" value={installationIds[0]} />
                    )}
                    <input 
                      name="repoFullName" 
                      placeholder="owner/repository-name" 
                      className="min-w-0 rounded-xl border border-white/15 bg-black px-4 py-2 text-sm font-mono focus:outline-none focus:border-white/40" 
                      required 
                    />
                    <button type="submit" className="rounded-xl border border-white/20 px-6 py-2 text-sm hover:bg-white/5">
                      Connect
                    </button>
                  </form>
                </details>
              </div>
            )}

            <div className="mt-8 text-xs text-white/40">
              Need help? See <Link href="/docs/GITHUB_APP_SETUP.md" className="underline">docs/GITHUB_APP_SETUP.md</Link>
            </div>
          </div>
        )}

        <div className="mt-10 text-xs text-white/40">
          Project ID: {project.id}
        </div>
      </div>
    </div>
  )
}

async function getProjectInsights(projectId: string) {
  const feedbackWindowStart = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  return Promise.all([
    prisma.sourceEvent.groupBy({
      by: ["processingStatus"],
      where: { projectId },
      _count: { _all: true },
    }),
    prisma.aIJob.groupBy({
      by: ["status"],
      where: { projectId },
      _count: { _all: true },
    }),
    prisma.aIJob.aggregate({
      where: { projectId, status: "COMPLETED" },
      _avg: { durationMs: true },
      _sum: { inputTokens: true, outputTokens: true },
    }),
    prisma.changeCandidate.groupBy({
      by: ["status"],
      where: { projectId },
      _count: { _all: true },
    }),
    prisma.changeCandidate.count({
      where: { projectId, feedbackStatus: "INACCURATE" },
    }),
    prisma.userActionLog.groupBy({
      by: ["actionType"],
      where: {
        projectId,
        createdAt: { gte: feedbackWindowStart },
      },
      _count: { _all: true },
    }),
    prisma.userActionLog.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: {
        id: true,
        actionType: true,
        targetType: true,
        createdAt: true,
        user: { select: { name: true, email: true } },
      },
    }),
  ])
}

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []
}

function getDraftTone(value: string | null) {
  return value === "plain" || value === "friendly" || value === "technical" ? value : "professional"
}

function getDraftAudience(value: string | null) {
  return value === "developer" || value === "internal" || value === "support" ? value : "customer"
}

function getActivityLabel(actionType: string) {
  switch (actionType) {
    case "create_draft": return "created a release draft"
    case "edit_draft": return "edited a release draft"
    case "publish": return "published a release"
    case "scheduled_publish": return "published a scheduled release"
    case "schedule_publish": return "scheduled a release"
    case "cancel_schedule": return "canceled a release schedule"
    case "archive": return "archived a public release"
    case "restore_publish": return "restored a public release"
    case "edit": return "edited a candidate"
    case "delete": return "rejected a candidate"
    case "restore": return "restored a candidate"
    case "mark_inaccurate": return "marked a candidate inaccurate"
    case "merge": return "merged candidates"
    case "retry": return "retried automation"
    case "update_settings": return "updated project settings"
    case "update_rules": return "updated repository rules"
    case "disconnect": return "disconnected a repository"
    default: return actionType.replaceAll("_", " ")
  }
}

function getEventStatusLabel(status: string) {
  if (status === "PENDING") return "Queued"
  if (status === "PROCESSING") return "Processing"
  if (status === "COMPLETED") return "Completed"
  if (status === "FAILED") return "Failed"
  return "Ignored"
}

function getEventStatusColor(status: string) {
  if (status === "COMPLETED") return "bg-emerald-500/20 text-emerald-300"
  if (status === "FAILED") return "bg-red-500/20 text-red-300"
  if (status === "PROCESSING") return "bg-blue-500/20 text-blue-300"
  if (status === "PENDING") return "bg-amber-500/20 text-amber-300"
  return "bg-zinc-500/20 text-zinc-300"
}

function formatEventDate(date: Date) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(date)
}

function getImpactColor(score: string) {
  if (score === "HIGH") return "bg-emerald-500/20 text-emerald-400"
  if (score === "MEDIUM") return "bg-yellow-500/20 text-yellow-400"
  return "bg-zinc-500/20 text-zinc-400"
}

function getConfidenceColor(conf: string) {
  if (conf === "HIGH") return "bg-blue-500/20 text-blue-400"
  if (conf === "MEDIUM") return "bg-amber-500/20 text-amber-400"
  return "bg-red-500/20 text-red-400"
}

function formatEvidenceType(type: string) {
  switch (type) {
    case "PR": return "PULL REQUEST"
    case "COMMIT": return "COMMIT"
    case "ISSUE": return "ISSUE"
    case "DIFF_SUMMARY": return "DIFF SUMMARY"
    case "RELEASE_TAG": return "RELEASE TAG"
    default: return type.replaceAll("_", " ")
  }
}

function InsightMetric({
  label,
  value,
  detail,
  tone = "default",
}: {
  label: string
  value: string
  detail: string
  tone?: "default" | "danger"
}) {
  return (
    <div className="bg-zinc-900 p-5">
      <div className="text-xs text-white/50">{label}</div>
      <div className={`mt-2 text-2xl font-semibold ${tone === "danger" ? "text-red-300" : "text-white"}`}>{value}</div>
      <div className="mt-1 text-xs text-white/50">{detail}</div>
    </div>
  )
}

function InsightDefinition({ label, value, tone = "default" }: { label: string; value: string; tone?: "default" | "warning" | "danger" }) {
  const toneClass = tone === "danger" ? "text-red-300" : tone === "warning" ? "text-amber-300" : "text-white";
  return (
    <div>
      <dt className="text-xs text-white/50">{label}</dt>
      <dd className={`mt-1 text-lg font-medium ${toneClass}`}>{value}</dd>
    </div>
  )
}

function formatRate(completed: number, total: number) {
  if (total === 0) return "-";
  return `${Math.round((completed / total) * 100)}%`;
}

function formatDuration(durationMs: number) {
  if (durationMs < 1_000) return `${Math.round(durationMs)} ms`;
  return `${(durationMs / 1_000).toFixed(1)} s`;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en").format(value);
}
