import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { getPlanEntitlements } from "@/lib/entitlements";
import ChangelogSubscribeForm from "@/components/ChangelogSubscribeForm";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { getDictionary, getLocale } from "@/lib/i18n";
import { t } from "@/lib/i18n/format";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const project = await prisma.project.findFirst({
    where: { slug },
    include: { workspace: { include: { subscription: true } } },
  });

  return {
    title: project
      ? t(dict.changelog.metaTitle, { name: project.name })
      : dict.changelog.metaFallback,
    description: project
      ? t(dict.changelog.metaDescription, { name: project.name })
      : "",
  };
}

export default async function PublicChangelogPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ subscription?: string }>;
}) {
  const { slug } = await params;
  const { subscription } = await searchParams;
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const c = dict.changelog;
  const dateLocale = locale === "zh" ? "zh-CN" : "en-US";

  const project = await prisma.project.findFirst({
    where: { slug },
    include: {
      workspace: {
        include: {
          subscription: true,
        },
      },
      changelogPosts: {
        where: { status: "PUBLISHED" },
        orderBy: { publishedAt: "desc" },
      },
    },
  });

  if (!project) {
    notFound();
  }

  const entitlements = getPlanEntitlements(project.workspace.subscription?.plan);
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://mergeecho.com").replace(/\/$/, "");
  const watermark = entitlements.watermark ? "Powered by MergeEcho" : null;
  const hasPosts = project.changelogPosts.length > 0;

  const formatDate = (date: Date | null) => {
    if (!date) return '';
    return new Intl.DateTimeFormat(dateLocale, { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    }).format(date);
  };

  const releaseCount = project.changelogPosts.length;
  const releaseCountLabel = t(
    releaseCount === 1 ? c.releasesCount : c.releasesCountPlural,
    { count: releaseCount },
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="max-w-3xl mx-auto px-6 py-12">
        {/* Header */}
        <div className="mb-10">
          <div className="flex items-center justify-between gap-4">
            <Link href="/" className="text-sm text-white/60 hover:text-white">{c.backToMergeEcho}</Link>
            <div className="flex items-center gap-3">
              <LanguageSwitcher locale={locale} />
              {entitlements.hasRss && (
                <a 
                  href={`/changelog/${slug}/rss.xml`} 
                  className="inline-flex items-center gap-1.5 text-sm rounded-full border border-white/20 px-3 py-1 hover:bg-white/5"
                >
                  RSS <span className="text-emerald-400">→</span>
                </a>
              )}
            </div>
          </div>

          <div className="mt-6">
            <h1 className="text-5xl font-semibold tracking-tighter">{project.name}</h1>
            <p className="mt-3 text-xl text-white/70 max-w-2xl">
              {project.description || c.defaultDescription}
            </p>
          </div>

          {hasPosts && (
            <div className="mt-4 text-sm text-white/50">
              {releaseCountLabel} • {t(c.latest, { date: formatDate(project.changelogPosts[0].publishedAt) })}
            </div>
          )}
        </div>

        {subscription === "confirmed" && (
          <div role="status" className="mb-8 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">
            {c.subscriptionConfirmed}
          </div>
        )}
        {subscription === "unsubscribed" && (
          <div role="status" className="mb-8 rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-sm text-white/70">
            {c.subscriptionUnsubscribed}
          </div>
        )}

        {!hasPosts ? (
          <div className="rounded-2xl border border-white/10 bg-zinc-900 p-8 text-center">
            <p className="text-white/70">{c.noReleases}</p>
            <p className="mt-2 text-sm text-white/50">{entitlements.hasRss ? c.checkBackRss : c.checkBack}</p>
            {entitlements.hasRss && (
              <a href={`/changelog/${slug}/rss.xml`} className="mt-4 inline-block text-emerald-400 hover:underline">{c.subscribeUpdates}</a>
            )}
          </div>
        ) : (
          <div className="space-y-16">
            {project.changelogPosts.map((post, index) => (
              <article key={post.id} className="group">
                <div className="mb-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-white/10 pb-4">
                  <h2 className="text-3xl font-semibold tracking-tight">{post.title}</h2>
                  {post.version && (
                    <span className="font-mono text-base rounded bg-white/10 px-2.5 py-0.5 text-emerald-300">
                      {post.version}
                    </span>
                  )}
                  <div className="ml-auto flex items-center gap-3 text-sm text-white/50">
                    {post.publishedAt && <time>{formatDate(post.publishedAt)}</time>}
                    <a 
                      href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title + ' - ' + project.name)}&url=${encodeURIComponent(`${appUrl}/changelog/${slug}`)}`}
                      target="_blank" 
                      rel="noopener"
                      className="text-white/40 hover:text-white transition"
                    >
                      {c.share}
                    </a>
                  </div>
                </div>

                <div className="prose prose-invert prose-p:leading-relaxed max-w-none text-[15px] text-white/90">
                  <div dangerouslySetInnerHTML={{ __html: renderMarkdown(post.bodyMarkdown) }} />
                </div>

                {index < project.changelogPosts.length - 1 && (
                  <div className="mt-12 border-t border-white/10" />
                )}
              </article>
            ))}
          </div>
        )}

        {/* Footer / Subscribe */}
        <div className="mt-16 border-t border-white/10 pt-8 text-center">
          {watermark && (
            <p className="text-xs text-white/40 mb-4">
              {watermark}. <Link href="/" className="underline hover:text-white">{c.poweredLink}</Link>
            </p>
          )}

          <div>
            <p className="text-sm text-white/60 mb-3">{t(c.stayUpToDate, { name: project.name })}</p>
            <ChangelogSubscribeForm
              slug={slug}
              labels={{
                emailLabel: c.emailLabel,
                emailPlaceholder: c.emailPlaceholder,
                subscribing: c.subscribing,
                emailMeUpdates: c.emailMeUpdates,
                subscribeSuccess: c.subscribeSuccess,
                subscribeFailed: c.subscribeFailed,
              }}
            />
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              {entitlements.hasRss && (
                <a href={`/changelog/${slug}/rss.xml`} className="rounded-xl border border-white/20 px-5 py-2 text-sm hover:bg-white/5 transition">
                  {c.subscribeRss}
                </a>
              )}
              <Link href="/" className="rounded-xl bg-white px-5 py-2 text-sm font-medium text-black hover:bg-zinc-100 transition">
                {c.getMergeEcho}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Proper Markdown rendering with sanitization to prevent XSS
const renderer = new marked.Renderer();

// Configure sanitize-html for safe HTML
const sanitizeOptions = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'img']),
  allowedAttributes: {
    ...sanitizeHtml.defaults.allowedAttributes,
    img: ['src', 'alt', 'title'],
    a: ['href', 'name', 'target'],
  },
};

function renderMarkdown(md: string): string {
  const html = marked.parse(md, { renderer }) as string;
  return sanitizeHtml(html, sanitizeOptions);
}
