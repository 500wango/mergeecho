import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { redirect } from "next/navigation";
import { disconnectRepository, updateProjectSettings } from "../actions";
import CopyLink from "@/components/CopyLink";

export default async function ProjectSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const { id } = await params;

  if (!session?.user?.id) redirect("/login");

  const project = await prisma.project.findFirst({
    where: {
      id,
      workspace: { members: { some: { userId: session.user.id } } },
    },
    include: {
      integrations: { where: { isActive: true } },
      workspace: {
        include: {
          members: { where: { userId: session.user.id }, select: { role: true } },
        },
      },
    },
  });

  if (!project) return <div className="p-10 text-white">Project not found</div>;

  const canWrite = ["OWNER", "ADMIN"].includes(project.workspace.members[0]?.role || "");
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://mergeecho.com").replace(/\/$/, "");
  const widgetSnippet = `<div data-mergeecho-widget="${project.slug}"></div>\n<script async src="${appUrl}/api/embed/${project.slug}"></script>`;

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="max-w-3xl mx-auto p-8">
        <Link href={`/dashboard/projects/${id}`} className="text-sm text-white/60 hover:text-white">← Back to project</Link>
        <h1 className="text-3xl font-semibold mt-4">Project Settings</h1>
        <p className="text-white/60 mt-1">Configure how MergeEcho interprets and filters updates for {project.name}.</p>

        <div className="mt-8 space-y-8">
          <section className="bg-zinc-900 border border-white/10 rounded-2xl p-6">
            <h2 className="font-semibold text-lg">Project defaults</h2>
            <p className="mt-1 text-sm text-white/60">These defaults guide AI candidate generation and draft rewriting.</p>

            <form action={updateProjectSettings.bind(null, id)} className="mt-5 grid gap-5">
              <label className="grid gap-1.5 text-xs text-white/60">
                Project description <span className="text-white/35">(optional)</span>
                <textarea
                  name="description"
                  defaultValue={project.description || ""}
                  maxLength={500}
                  disabled={!canWrite}
                  placeholder="What product does this project represent?"
                  className="min-h-24 rounded-xl border border-white/15 bg-black p-3 text-sm text-white placeholder:text-white/30 focus:border-white/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                />
              </label>

              <div className="grid gap-5 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs text-white/60">
                  Default audience
                  <select
                    name="defaultAudience"
                    defaultValue={project.defaultAudience || "customer"}
                    disabled={!canWrite}
                    className="rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white focus:border-white/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="customer">Customers</option>
                    <option value="developer">Developers</option>
                    <option value="internal">Internal team</option>
                    <option value="support">Support team</option>
                  </select>
                </label>

                <label className="grid gap-1.5 text-xs text-white/60">
                  Default tone
                  <select
                    name="defaultTone"
                    defaultValue={project.defaultTone || "professional"}
                    disabled={!canWrite}
                    className="rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white focus:border-white/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="plain">Plain</option>
                    <option value="professional">Professional</option>
                    <option value="friendly">Friendly</option>
                    <option value="technical">Technical</option>
                  </select>
                </label>
              </div>

              {canWrite ? (
                <button type="submit" className="justify-self-start rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-black hover:bg-zinc-200">
                  Save project defaults
                </button>
              ) : (
                <p className="text-xs text-white/50">Only workspace owners and admins can change project settings.</p>
              )}
            </form>
          </section>

          <section className="bg-zinc-900 border border-white/10 rounded-2xl p-6">
            <h2 className="font-semibold text-lg">Distribution</h2>
            <p className="mt-1 text-sm text-white/60">Export your release history or show the latest updates inside your product.</p>

            <div className="mt-5 grid gap-5">
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-medium">Markdown export</h3>
                    <p className="mt-1 text-xs text-white/50">Download every published release in one portable Markdown file.</p>
                  </div>
                  <a
                    href={`/api/projects/${id}/releases/markdown`}
                    download
                    className="rounded-lg border border-white/20 px-3 py-2 text-xs hover:bg-white/5"
                  >
                    Download Markdown
                  </a>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-medium">Embedded changelog</h3>
                    <p className="mt-1 text-xs text-white/50">Add this snippet where you want the latest five releases to appear.</p>
                  </div>
                  <CopyLink value={widgetSnippet} label="Copy embed code" />
                </div>
                <pre className="mt-3 overflow-x-auto rounded-lg border border-white/10 bg-black p-3 text-xs leading-relaxed text-white/70"><code>{widgetSnippet}</code></pre>
              </div>
            </div>
          </section>

          <section className="bg-zinc-900 border border-white/10 rounded-2xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-semibold text-lg">GitHub integrations</h2>
                <p className="mt-1 text-sm text-white/60">Manage repositories connected to this project.</p>
              </div>
              <Link href={`/dashboard/projects/${id}?tab=repositories`} className="rounded-lg border border-white/20 px-3 py-2 text-xs hover:bg-white/5">
                Manage repository rules
              </Link>
            </div>

            {project.integrations.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-white/15 p-5 text-sm text-white/60">
                No active GitHub repositories. Connect one from the Repositories tab.
              </div>
            ) : (
              <ul className="mt-5 space-y-3">
                {project.integrations.map((integration) => (
                  <li key={integration.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-black/20 p-4">
                    <div>
                      <div className="font-mono text-sm">{integration.repoFullName}</div>
                      <div className="mt-1 text-xs text-white/50">Watching {integration.watchedBranches.join(", ")}</div>
                    </div>
                    {canWrite && (
                      <form action={disconnectRepository.bind(null, id, integration.id)}>
                        <button type="submit" className="rounded-lg border border-red-400/40 px-3 py-2 text-xs text-red-300 hover:bg-red-950/40">
                          Disconnect
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
