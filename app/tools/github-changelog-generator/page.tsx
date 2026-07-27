import type { Metadata } from "next";
import Link from "next/link";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { generateGitHubPullRequestNotesAction } from "../actions";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return {
    title: dict.tools.githubGenerator.metaTitle,
    description: dict.tools.githubGenerator.metaDescription,
  };
}

type GitHubToolPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function GitHubChangelogGenerator({ searchParams }: GitHubToolPageProps) {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const t = dict.tools.githubGenerator;
  const params = await searchParams;
  const errorKey = typeof params.error === "string" ? params.error : null;
  const error =
    errorKey && errorKey in t.errors
      ? t.errors[errorKey as keyof typeof t.errors]
      : null;

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="max-w-3xl mx-auto px-6 py-12" data-testid="github-changelog-generator-page">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/tools" className="text-sm text-white/60 hover:text-white">{t.allTools}</Link>
          <div className="flex items-center gap-3">
            <LanguageSwitcher locale={locale} />
            <Link href="/login" className="rounded-full border border-white/20 px-4 py-1.5 text-sm hover:bg-white/5" data-testid="gchg-connect-cta">
              {t.connectGithub}
            </Link>
          </div>
        </div>

        <div className="mt-10">
          <div className="text-xs uppercase tracking-[2px] text-emerald-400">{t.eyebrow}</div>
          <h1 className="text-4xl font-semibold tracking-tighter mt-2" data-testid="gchg-heading">{t.title}</h1>
          <p className="mt-3 max-w-2xl text-white/70">{t.subtitle}</p>
        </div>

        {error ? (
          <p role="alert" className="mt-6 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
            {error}
          </p>
        ) : null}

        <div className="mt-8 p-6 sm:p-8 bg-zinc-900 rounded-3xl border border-white/10" data-testid="gchg-preview-box">
          <h2 className="text-xl font-semibold">{t.formTitle}</h2>
          <p className="mt-2 text-sm text-white/60">{t.formSubtitle}</p>

          <form action={generateGitHubPullRequestNotesAction} className="mt-6 space-y-5">
            <div>
              <label htmlFor="github-pr-url" className="block text-xs text-white/50 mb-1.5">{t.urlLabel}</label>
              <input
                id="github-pr-url"
                name="url"
                type="url"
                required
                inputMode="url"
                placeholder="https://github.com/owner/repository/pull/123"
                className="w-full rounded-xl bg-black border border-white/15 px-4 py-3 font-mono text-sm placeholder:text-white/30 focus:outline-none focus:border-white/40"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-white/50 mb-1.5">{dict.tools.tone.toUpperCase()}</label>
                <select name="tone" className="w-full rounded-xl bg-black border border-white/15 px-4 py-2.5 text-sm">
                  <option value="professional">{dict.tools.toneOptions.professional}</option>
                  <option value="friendly">{dict.tools.toneOptions.friendly}</option>
                  <option value="technical">{dict.tools.toneOptions.technical}</option>
                  <option value="plain">{dict.tools.toneOptions.plain}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-white/50 mb-1.5">{dict.tools.audience.toUpperCase()}</label>
                <select name="audience" className="w-full rounded-xl bg-black border border-white/15 px-4 py-2.5 text-sm">
                  <option value="customer">{dict.tools.audienceOptions.customer}</option>
                  <option value="developer">{dict.tools.audienceOptions.developer}</option>
                  <option value="internal">{dict.tools.audienceOptions.internal}</option>
                </select>
              </div>
            </div>

            <button type="submit" className="w-full rounded-xl bg-white py-3 text-sm font-semibold text-black hover:bg-zinc-200">
              {t.submitLabel}
            </button>
          </form>

          <p className="mt-5 text-xs text-white/45">{t.footerNote}</p>
        </div>

        <div className="mt-8 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-6 text-sm text-white/70">
          {t.privatePrefix}{" "}
          <Link href="/tools#pr" className="text-white underline underline-offset-4">{t.privatePaste}</Link>
          {t.privateOr}{" "}
          <Link href="/login" className="text-white underline underline-offset-4">{t.privateConnect}</Link>{" "}
          {t.privateSuffix}
        </div>
      </div>
    </div>
  );
}
