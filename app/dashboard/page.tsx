import { auth, signOut } from "@/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { getCapacity, getPlanEntitlements } from "@/lib/entitlements"
import { requireWorkspaceAccess } from "@/lib/access"
import { MemberRole } from "@/app/generated/prisma/client"
import { GitMerge } from "lucide-react"

const WorkspaceNameSchema = z.string().trim().min(2).max(80)
const ProjectNameSchema = z.string().trim().min(2).max(80)
const WorkspaceMemberSchema = z.object({
  email: z.string().trim().email().max(320),
  role: z.enum(["ADMIN", "MEMBER"]),
})

function makeSlug(name: string, fallback: string) {
  const normalized = name
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
  return `${normalized || fallback}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

async function createWorkspaceAction(formData: FormData) {
  "use server"

  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const parsed = WorkspaceNameSchema.safeParse(formData.get("name"))
  if (!parsed.success) throw new Error("Workspace name must be between 2 and 80 characters")

  const name = parsed.data
  const slug = makeSlug(name, "workspace")
  const freeEntitlements = getPlanEntitlements("FREE")

  // Create workspace + add owner member + 1 default project
  const workspace = await prisma.workspace.create({
    data: {
      name,
      slug,
      ownerId: session.user.id,
      members: {
        create: {
          userId: session.user.id,
          role: "OWNER",
        },
      },
      projects: {
        create: {
          name: "Main Project",
          slug: `${slug}-main`,
        },
      },
      subscription: {
        create: {
          plan: "FREE",
          aiGenerationsLimit: freeEntitlements.aiGenerationLimit,
          billingCycleStart: new Date(),
        },
      },
    },
    include: { projects: true },
  })

  redirect(`/dashboard/projects/${workspace.projects[0].id}`)
}

async function createProjectAction(workspaceId: string, formData: FormData) {
  "use server"

  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const parsed = ProjectNameSchema.safeParse(formData.get("name"))
  if (!parsed.success) throw new Error("Project name must be between 2 and 80 characters")

  await requireWorkspaceAccess(workspaceId, session.user.id, { write: true })

  const project = await prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.findUnique({
      where: { id: workspaceId },
      include: {
        subscription: true,
        _count: { select: { projects: true } },
      },
    })
    if (!workspace) throw new Error("Workspace not found")

    const entitlements = getPlanEntitlements(workspace.subscription?.plan)
    const capacity = getCapacity(workspace._count.projects, entitlements.projectLimit)
    if (capacity.isAtLimit) {
      throw new Error(`${workspace.subscription?.plan || "FREE"} plan allows up to ${entitlements.projectLimit} project${entitlements.projectLimit === 1 ? "" : "s"}. Upgrade to add another project.`)
    }

    return tx.project.create({
      data: {
        workspaceId,
        name: parsed.data,
        slug: makeSlug(parsed.data, "project"),
      },
    })
  })

  revalidatePath("/dashboard")
  redirect(`/dashboard/projects/${project.id}`)
}

async function addWorkspaceMemberAction(workspaceId: string, formData: FormData) {
  "use server"

  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  const parsed = WorkspaceMemberSchema.safeParse({
    email: formData.get("email"),
    role: formData.get("role"),
  })
  if (!parsed.success) throw new Error("Enter a valid email and role")

  await requireWorkspaceAccess(workspaceId, session.user.id, { write: true })

  await prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.findUnique({
      where: { id: workspaceId },
      include: {
        subscription: true,
        _count: { select: { members: true } },
      },
    })
    if (!workspace) throw new Error("Workspace not found")

    const user = await tx.user.findFirst({
      where: { email: { equals: parsed.data.email, mode: "insensitive" } },
      select: { id: true },
    })
    if (!user) throw new Error("That email has not signed in to MergeEcho yet")

    const existing = await tx.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: user.id } },
      select: { id: true },
    })
    if (existing) throw new Error("This user is already in the workspace")

    const entitlements = getPlanEntitlements(workspace.subscription?.plan)
    const capacity = getCapacity(workspace._count.members, entitlements.memberLimit)
    if (capacity.isAtLimit) {
      throw new Error(`${workspace.subscription?.plan || "FREE"} plan allows up to ${entitlements.memberLimit} seat${entitlements.memberLimit === 1 ? "" : "s"}. Upgrade to invite another teammate.`)
    }

    await tx.workspaceMember.create({
      data: {
        workspaceId,
        userId: user.id,
        role: parsed.data.role as MemberRole,
      },
    })
  })

  revalidatePath("/dashboard")
}

async function removeWorkspaceMemberAction(workspaceId: string, memberId: string) {
  "use server"

  const session = await auth()
  if (!session?.user?.id) throw new Error("Not authenticated")

  await requireWorkspaceAccess(workspaceId, session.user.id, { write: true })

  const member = await prisma.workspaceMember.findFirst({
    where: { id: memberId, workspaceId },
    select: { id: true, role: true },
  })
  if (!member) throw new Error("Workspace member not found")
  if (member.role === MemberRole.OWNER) throw new Error("The workspace owner cannot be removed")

  await prisma.workspaceMember.delete({ where: { id: member.id } })
  revalidatePath("/dashboard")
}

export default async function DashboardPage() {
  const session = await auth()

  if (!session?.user) {
    redirect("/login")
  }

  // Load user's workspaces (simple)
  const workspaces = await prisma.workspace.findMany({
    where: {
      members: { some: { userId: session.user.id } },
    },
    include: {
      projects: { orderBy: { createdAt: "asc" } },
      subscription: true,
      members: {
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      _count: { select: { members: true } },
    },
    orderBy: { createdAt: "desc" },
  })

  return (
    <div className="min-h-screen bg-noise">
      {/* Top nav */}
      <nav className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--background)]/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-gradient-to-br from-[#7c6cf0] to-[#a78bfa] flex items-center justify-center">
              <GitMerge className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="font-semibold text-[15px] tracking-tight">MergeEcho</span>
          </div>

          <div className="flex items-center gap-5 text-[13px]">
            <Link href="/dashboard" className="text-white hover:text-white">Dashboard</Link>
            <Link href="/dashboard/billing" className="text-[var(--text-secondary)] hover:text-white transition-colors">Billing</Link>

            <div className="h-4 w-px bg-[var(--border)]" />

            <div className="flex items-center gap-3">
              {session.user.image && (
                <Image
                  src={session.user.image} 
                  alt={session.user.name || ""} 
                  width={28}
                  height={28}
                  className="h-7 w-7 rounded-full ring-1 ring-white/10" 
                />
              )}
              <span className="text-[13px] text-[var(--text-secondary)] hidden sm:block">{session.user.name || session.user.email}</span>

              <form action={async () => {
                "use server"
                await signOut({ redirectTo: "/" })
              }}>
                <button 
                  type="submit" 
                  className="text-[12px] px-3 py-1.5 rounded-md border border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-white transition-colors"
                >
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="mb-8">
          <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1">Manage your workspaces and projects.</p>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Create workspace */}
          <div className="lg:col-span-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <h2 className="text-[15px] font-semibold">Create workspace</h2>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">A workspace holds your projects and team. We&apos;ll set up a default project too.</p>
        
            <form action={createWorkspaceAction} className="mt-5 space-y-3">
              <div>
                <label className="block text-[12px] text-[var(--text-muted)] mb-1.5">Workspace name</label>
                <input 
                  name="name" 
                  defaultValue="My Workspace" 
                  required 
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-[14px] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]/40 transition-colors" 
                />
              </div>
              <button 
                type="submit"
                className="w-full rounded-lg bg-white py-2.5 text-[13px] font-medium text-[#0c0c0f] hover:bg-white/90 active:scale-[0.98] transition-all"
              >
                Create workspace
              </button>
            </form>
          </div>

          {/* Existing workspaces */}
          <div className="lg:col-span-7">
            <h3 className="text-[13px] font-medium text-[var(--text-muted)] uppercase tracking-wide mb-3 px-0.5">Workspaces</h3>

            {workspaces.length === 0 ? (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[14px]">
                <p className="text-[var(--text-secondary)]">No workspaces yet. Create one to get started.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {workspaces.map((ws) => (
                  (() => {
                    const entitlements = getPlanEntitlements(ws.subscription?.plan)
                    const projectCapacity = getCapacity(ws.projects.length, entitlements.projectLimit)
                    const memberCapacity = getCapacity(ws._count.members, entitlements.memberLimit)
                    const currentMembership = ws.members.find((member) => member.userId === session.user.id)
                    const canManage = ["OWNER", "ADMIN"].includes(currentMembership?.role || "")

                    return (
                      <div key={ws.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="font-medium text-[14px]">{ws.name}</div>
                            <div className="mt-0.5 text-[12px] text-[var(--text-muted)]">{ws.subscription?.plan || "FREE"} plan</div>
                          </div>
                          <div className="text-right text-[12px] text-[var(--text-muted)]">
                            <div>{projectCapacity.used}/{projectCapacity.limit} projects</div>
                            <div className="mt-0.5">{memberCapacity.used}/{memberCapacity.limit} seats</div>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          {ws.projects.map((project) => (
                            <Link
                              key={project.id}
                              href={`/dashboard/projects/${project.id}`}
                              className="rounded-md border border-[var(--border)] px-3 py-1.5 text-[13px] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-white transition-colors"
                            >
                              {project.name}
                            </Link>
                          ))}
                        </div>

                        {canManage && (
                          <div className="mt-3 flex flex-wrap items-start gap-5">
                            <div>
                              {projectCapacity.isAtLimit ? (
                                <p className="text-[12px] text-amber-300/80">Project limit reached. <Link href="/pricing" className="underline">Upgrade</Link> to add more.</p>
                              ) : (
                                <details className="max-w-sm">
                                <summary className="cursor-pointer text-[12px] text-[var(--accent)] hover:text-[#a78bfa] transition-colors">Add project</summary>
                                <form action={createProjectAction.bind(null, ws.id)} className="mt-2.5 flex gap-2">
                                  <label className="sr-only" htmlFor={`project-name-${ws.id}`}>Project name</label>
                                  <input
                                    id={`project-name-${ws.id}`}
                                    name="name"
                                    required
                                    minLength={2}
                                    maxLength={80}
                                    placeholder="Project name"
                                    className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[13px] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/40 focus:outline-none transition-colors"
                                  />
                                  <button type="submit" className="rounded-md bg-white px-3 py-2 text-[13px] font-medium text-[#0c0c0f] hover:bg-white/90 transition-colors">Create</button>
                                </form>
                                </details>
                              )}
                            </div>

                            <details className="min-w-[18rem] max-w-sm">
                              <summary className="cursor-pointer text-[12px] text-[var(--accent)] hover:text-[#a78bfa] transition-colors">Manage team</summary>
                              <div className="mt-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] p-3">
                                <p className="text-[12px] leading-relaxed text-[var(--text-muted)]">Add someone who has already signed in with this email.</p>
                                <ul className="mt-3 space-y-2">
                                  {ws.members.map((member) => (
                                    <li key={member.id} className="flex items-center justify-between gap-3 text-[12px]">
                                      <div className="min-w-0">
                                        <div className="truncate text-[var(--text-secondary)]">{member.user.name || member.user.email}</div>
                                        {member.user.name && <div className="truncate text-[var(--text-muted)]">{member.user.email}</div>}
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">{member.role.toLowerCase()}</span>
                                        {member.role !== "OWNER" && (
                                          <form action={removeWorkspaceMemberAction.bind(null, ws.id, member.id)}>
                                            <button type="submit" className="text-[10px] text-red-400/70 hover:text-red-300 transition-colors">Remove</button>
                                          </form>
                                        )}
                                      </div>
                                    </li>
                                  ))}
                                </ul>

                                {memberCapacity.isAtLimit ? (
                                  <p className="mt-3 text-[12px] text-amber-300/80">Seat limit reached. <Link href="/pricing" className="underline">Upgrade</Link> to add teammates.</p>
                                ) : (
                                  <form action={addWorkspaceMemberAction.bind(null, ws.id)} className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                                    <label className="sr-only" htmlFor={`member-email-${ws.id}`}>Teammate email</label>
                                    <input
                                      id={`member-email-${ws.id}`}
                                      name="email"
                                      type="email"
                                      required
                                      placeholder="teammate@company.com"
                                      className="min-w-0 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[12px] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/40 focus:outline-none transition-colors"
                                    />
                                    <label className="sr-only" htmlFor={`member-role-${ws.id}`}>Role</label>
                                    <select id={`member-role-${ws.id}`} name="role" defaultValue="MEMBER" className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-[12px] text-[var(--text-secondary)] focus:border-[var(--accent)]/40 focus:outline-none transition-colors">
                                      <option value="MEMBER">Member</option>
                                      <option value="ADMIN">Admin</option>
                                    </select>
                                    <button type="submit" className="rounded-md bg-white px-3 py-2 text-[12px] font-medium text-[#0c0c0f] hover:bg-white/90 transition-colors">Add</button>
                                  </form>
                                )}
                              </div>
                            </details>
                          </div>
                        )}
                      </div>
                    )
                  })()
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-10 text-[11px] text-[var(--text-muted)] px-0.5">
          {session.user.email} · GitHub ID: {session.user.githubId || "—"}
        </div>
      </div>
    </div>
  )
}
