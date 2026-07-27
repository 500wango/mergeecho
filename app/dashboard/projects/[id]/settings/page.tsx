import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { redirect } from "next/navigation";
import { disconnectRepository, updateProjectSettings } from "../actions";
import CopyLink from "@/components/CopyLink";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { getDictionary, getLocale } from "@/lib/i18n";
import { t } from "@/lib/i18n/format";

export default async function ProjectSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const { id } = await params;

  if (!session?.user?.id) redirect("/login");

  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const s = dict.settings;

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

  if (!project) return <div className="p-10 text-white">{s.notFound}</div>;

  const canWrite = ["OWNER", "ADMIN"].includes(project.workspace.members[0]?.role || "");
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://mergeecho.com").replace(/\/$/, "");
  const widgetSnippet = `<div data-mergeecho-widget="${project.slug}"></div>\n<script async src="${appUrl}/api/embed/${project.slug}"></script>`;

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="max-w-3xl mx-auto p-8">
        <div className="flex items-center justify-between gap-4">
        <Link href={`/dashboard/projects/${id}`} className="text-sm text-white/60 hover:text-white">{s.backToProject}</Link>
        <LanguageSwitcher locale={locale} />
        </div>
        <h1 className="text-3xl font-semibold mt-4">{s.title}</h1>
        <p className="text-white/60 mt-1">{t(s.subtitle, { name: project.name })}</p>

        <div className="mt-8 space-y-8">
          <section className="bg-zinc-900 border border-white/10 rounded-2xl p-6">
            <h2 className="font-semibold text-lg">{s.defaultsTitle}</h2>
            <p className="mt-1 text-sm text-white/60">{s.defaultsDesc}</p>

            <form action={updateProjectSettings.bind(null, id)} className="mt-5 grid gap-5">
              <label className="grid gap-1.5 text-xs text-white/60">
                {s.description} <span className="text-white/35">({dict.common.optional})</span>
                <textarea
                  name="description"
                  defaultValue={project.description || ""}
                  maxLength={500}
                  disabled={!canWrite}
                  placeholder={s.descriptionPlaceholder}
                  className="min-h-24 rounded-xl border border-white/15 bg-black p-3 text-sm text-white placeholder:text-white/30 focus:border-white/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                />
              </label>

              <div className="grid gap-5 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs text-white/60">
                  {s.defaultAudience}
                  <select
                    name="defaultAudience"
                    defaultValue={project.defaultAudience || "customer"}
                    disabled={!canWrite}
                    className="rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white focus:border-white/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="customer">{s.customers}</option>
                    <option value="developer">{s.developers}</option>
                    <option value="internal">{s.internalTeam}</option>
                    <option value="support">{s.supportTeam}</option>
                  </select>
                </label>

                <label className="grid gap-1.5 text-xs text-white/60">
                  {s.defaultTone}
                  <select
                    name="defaultTone"
                    defaultValue={project.defaultTone || "professional"}
                    disabled={!canWrite}
                    className="rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white focus:border-white/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="plain">{s.plain}</option>
                    <option value="professional">{s.professional}</option>
                    <option value="friendly">{s.friendly}</option>
                    <option value="technical">{s.technical}</option>
                  </select>
                </label>
              </div>

              <div className="border-t border-white/10 pt-5">
                <h3 className="text-sm font-medium text-white">{s.releaseContextTitle}</h3>
                <p className="mt-1 text-xs text-white/50">{s.releaseContextDesc}</p>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-xs text-white/60">
                    {s.releaseStage}
                    <select
                      name="releaseStage"
                      defaultValue={project.releaseStage}
                      disabled={!canWrite}
                      className="rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white focus:border-white/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="general_availability">{s.generalAvailability}</option>
                      <option value="beta">{s.beta}</option>
                      <option value="private_preview">{s.privatePreview}</option>
                      <option value="alpha">{s.alpha}</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2 self-end pb-2 text-xs text-white/70">
                    <input
                      type="checkbox"
                      name="autoCreateReleaseDrafts"
                      defaultChecked={project.autoCreateReleaseDrafts}
                      disabled={!canWrite}
                      className="h-4 w-4 accent-emerald-500 disabled:cursor-not-allowed"
                    />
                    {s.autoCreateReleaseDrafts}
                  </label>
                </div>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-xs text-white/60">
                    {s.availabilityNote} <span className="text-white/35">({dict.common.optional})</span>
                    <textarea
                      name="availabilityNote"
                      defaultValue={project.availabilityNote || ""}
                      maxLength={1000}
                      disabled={!canWrite}
                      placeholder={s.availabilityNotePlaceholder}
                      className="min-h-24 rounded-xl border border-white/15 bg-black p-3 text-sm text-white placeholder:text-white/30 focus:border-white/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    />
                  </label>
                  <label className="grid gap-1.5 text-xs text-white/60">
                    {s.releaseLimitations} <span className="text-white/35">({dict.common.optional})</span>
                    <textarea
                      name="releaseLimitations"
                      defaultValue={project.releaseLimitations || ""}
                      maxLength={1000}
                      disabled={!canWrite}
                      placeholder={s.releaseLimitationsPlaceholder}
                      className="min-h-24 rounded-xl border border-white/15 bg-black p-3 text-sm text-white placeholder:text-white/30 focus:border-white/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    />
                  </label>
                </div>
              </div>

              {canWrite ? (
                <button type="submit" className="justify-self-start rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-black hover:bg-zinc-200">
                  {s.saveDefaults}
                </button>
              ) : (
                <p className="text-xs text-white/50">{s.readOnlyHint}</p>
              )}
            </form>
          </section>

          <section className="bg-zinc-900 border border-white/10 rounded-2xl p-6">
            <h2 className="font-semibold text-lg">{s.distributionTitle}</h2>
            <p className="mt-1 text-sm text-white/60">{s.distributionDesc}</p>

            <div className="mt-5 grid gap-5">
              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-medium">{s.markdownExport}</h3>
                    <p className="mt-1 text-xs text-white/50">{s.markdownExportDesc}</p>
                  </div>
                  <a
                    href={`/api/projects/${id}/releases/markdown`}
                    download
                    className="rounded-lg border border-white/20 px-3 py-2 text-xs hover:bg-white/5"
                  >
                    {s.downloadMarkdown}
                  </a>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-medium">{s.embeddedChangelog}</h3>
                    <p className="mt-1 text-xs text-white/50">{s.embeddedChangelogDesc}</p>
                  </div>
                  <CopyLink value={widgetSnippet} label={s.copyEmbed} copiedLabel={dict.copyLink.copied} />
                </div>
                <pre className="mt-3 overflow-x-auto rounded-lg border border-white/10 bg-black p-3 text-xs leading-relaxed text-white/70"><code>{widgetSnippet}</code></pre>
              </div>
            </div>
          </section>

          <section className="bg-zinc-900 border border-white/10 rounded-2xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-semibold text-lg">{s.githubTitle}</h2>
                <p className="mt-1 text-sm text-white/60">{s.githubDesc}</p>
              </div>
              <Link href={`/dashboard/projects/${id}?tab=repositories`} className="rounded-lg border border-white/20 px-3 py-2 text-xs hover:bg-white/5">
                {s.manageRepoRules}
              </Link>
            </div>

            {project.integrations.length === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-white/15 p-5 text-sm text-white/60">
                {s.noRepos}
              </div>
            ) : (
              <ul className="mt-5 space-y-3">
                {project.integrations.map((integration) => (
                  <li key={integration.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-black/20 p-4">
                    <div>
                      <div className="font-mono text-sm">{integration.repoFullName}</div>
                      <div className="mt-1 text-xs text-white/50">{t(s.watching, { branches: integration.watchedBranches.join(", ") })}</div>
                    </div>
                    {canWrite && (
                      <form action={disconnectRepository.bind(null, id, integration.id)}>
                        <button type="submit" className="rounded-lg border border-red-400/40 px-3 py-2 text-xs text-red-300 hover:bg-red-950/40">
                          {s.disconnect}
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
