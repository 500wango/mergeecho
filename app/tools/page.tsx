import type { Metadata } from "next";
import Link from "next/link";
import { GitMerge, ArrowRight } from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import {
  generateConventionalChangelogAction,
  generatePullRequestNotesAction,
  generateReleaseNotesAction,
} from "./actions";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return {
    title: dict.tools.metaTitle,
    description: dict.tools.metaDescription,
  };
}

type ToolPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

function ReleaseNoteOptions({
  namePrefix = "",
  toneLabel,
  audienceLabel,
  toneOptions,
  audienceOptions,
}: {
  namePrefix?: string;
  toneLabel: string;
  audienceLabel: string;
  toneOptions: { professional: string; friendly: string; technical: string; plain: string };
  audienceOptions: { customer: string; developer: string; internal: string };
}) {
  const toneName = namePrefix ? `${namePrefix}Tone` : "tone";
  const audienceName = namePrefix ? `${namePrefix}Audience` : "audience";

  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className="block text-[12px] text-[var(--text-muted)] mb-1.5">{toneLabel}</label>
        <select name={toneName} className="w-full rounded-lg bg-[var(--background)] border border-[var(--border)] px-3.5 py-2.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)]/40 focus:outline-none transition-colors">
          <option value="professional">{toneOptions.professional}</option>
          <option value="friendly">{toneOptions.friendly}</option>
          <option value="technical">{toneOptions.technical}</option>
          <option value="plain">{toneOptions.plain}</option>
        </select>
      </div>
      <div>
        <label className="block text-[12px] text-[var(--text-muted)] mb-1.5">{audienceLabel}</label>
        <select name={audienceName} className="w-full rounded-lg bg-[var(--background)] border border-[var(--border)] px-3.5 py-2.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)]/40 focus:outline-none transition-colors">
          <option value="customer">{audienceOptions.customer}</option>
          <option value="developer">{audienceOptions.developer}</option>
          <option value="internal">{audienceOptions.internal}</option>
        </select>
      </div>
    </div>
  );
}

export default async function FreeToolsPage({ searchParams }: ToolPageProps) {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const params = await searchParams;
  const errorKey = typeof params.error === "string" ? params.error : null;
  const error =
    errorKey && errorKey in dict.tools.errors
      ? dict.tools.errors[errorKey as keyof typeof dict.tools.errors]
      : null;

  const optionsProps = {
    toneLabel: dict.tools.tone,
    audienceLabel: dict.tools.audience,
    toneOptions: dict.tools.toneOptions,
    audienceOptions: dict.tools.audienceOptions,
  };

  return (
    <div className="min-h-screen bg-noise">
      {/* Nav */}
      <nav className="sticky top-0 z-50 border-b border-[var(--border)] glass">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-gradient-to-br from-[#7c6cf0] to-[#a78bfa] flex items-center justify-center">
              <GitMerge className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="font-semibold text-[15px] tracking-tight">{dict.common.brand}</span>
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitcher locale={locale} />
            <Link href="/pricing" className="text-[13px] text-[var(--accent)] hover:text-[#a78bfa] flex items-center gap-1.5 transition-colors">
              {dict.tools.joinWaitlist} <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-6 py-12">
        <div className="mb-10">
          <h1 className="text-2xl font-semibold tracking-tight">{dict.tools.pageTitle}</h1>
          <p className="mt-2 text-[15px] text-[var(--text-secondary)] max-w-xl">
            {dict.tools.pageSubtitle}
          </p>
        </div>

        {error && (
          <p role="alert" className="mb-6 rounded-lg border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-[14px] text-amber-300">
            {error}
          </p>
        )}

        <div className="grid lg:grid-cols-5 gap-6">
          {/* Main tool */}
          <div className="lg:col-span-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <h2 className="font-medium text-[15px] mb-1">{dict.tools.generateTitle}</h2>
            <p className="text-[13px] text-[var(--text-muted)] mb-5">{dict.tools.generateSubtitle}</p>

            <form action={generateReleaseNotesAction} className="space-y-4" data-testid="tools-form">
              <div>
                <label className="block text-[12px] text-[var(--text-muted)] mb-1.5">{dict.tools.inputLabel}</label>
                <textarea
                  name="input"
                  data-testid="tools-input"
                  required
                  maxLength={8000}
                  className="w-full h-44 rounded-lg bg-[var(--background)] border border-[var(--border)] p-4 font-mono text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]/40 resize-y transition-colors"
                  placeholder={`Example:\nfeat: Add real-time collaboration\n\n- Users can now edit documents together\n- Added presence indicators\n- Fixed race condition in sync engine\n\nCloses #124`}
                />
              </div>

              <ReleaseNoteOptions {...optionsProps} />

              <button
                type="submit"
                data-testid="tools-submit"
                className="w-full rounded-lg bg-white py-2.5 text-[14px] font-medium text-[#0c0c0f] hover:bg-white/90 active:scale-[0.98] transition-all"
              >
                {dict.tools.generateButton}
              </button>
            </form>

            <p className="mt-4 text-[11px] text-[var(--text-muted)] leading-relaxed">
              {dict.tools.privacyNote}
            </p>
          </div>

          {/* Sidebar */}
          <aside className="lg:col-span-2 space-y-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="text-[13px] font-medium mb-3">{dict.tools.focusedTools}</div>
              <ul className="space-y-2.5 text-[13px] text-[var(--text-secondary)]">
                <li><Link href="/tools/pr-to-release-notes" className="hover:text-white transition-colors">{dict.tools.linkPrToNotes}</Link></li>
                <li><Link href="/tools/conventional-commits-to-changelog" className="hover:text-white transition-colors">{dict.tools.linkCommitsToChangelog}</Link></li>
                <li><Link href="/tools/github-changelog-generator" className="hover:text-white transition-colors">{dict.tools.linkGithubPr}</Link></li>
              </ul>
            </div>

            <div className="rounded-xl border border-[var(--accent)]/20 bg-[var(--accent-soft)] p-5 text-[13px] text-[var(--text-secondary)] leading-relaxed">
              {dict.tools.waitlistCta}
              <br />
              <Link href="/pricing" className="text-[var(--accent)] underline underline-offset-4 font-medium hover:text-[#a78bfa] transition-colors">{dict.tools.joinWaitlistArrow}</Link>
            </div>
          </aside>
        </div>

        {/* Focused tool: PR → Release Notes */}
        <div id="pr" className="mt-8 rounded-xl border border-[var(--border)] p-6 bg-[var(--surface)]">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="font-medium text-[15px]">{dict.tools.prTitle}</h2>
              <p className="text-[13px] text-[var(--text-muted)] mt-1">{dict.tools.prSubtitle}</p>
            </div>
            <Link href="/tools/github-changelog-generator" className="text-[13px] text-[var(--accent)] hover:text-[#a78bfa] transition-colors">{dict.tools.useGithubUrl}</Link>
          </div>

          <form action={generatePullRequestNotesAction} className="space-y-4">
            <textarea
              name="prInput"
              required
              maxLength={8000}
              className="w-full h-36 rounded-lg bg-[var(--background)] border border-[var(--border)] p-4 font-mono text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]/40 resize-y transition-colors"
              placeholder={`feat(billing): Let workspace owners download invoices\n\nOwners can download invoices directly from Billing.\n\n- Added invoice download button\n- Shows a helpful empty state when no invoices exist\n- Closes #421`}
            />
            <ReleaseNoteOptions namePrefix="pr" {...optionsProps} />
            <button type="submit" className="rounded-lg bg-white px-5 py-2.5 text-[14px] font-medium text-[#0c0c0f] hover:bg-white/90 transition-colors">
              {dict.tools.prButton}
            </button>
          </form>
        </div>

        {/* Focused tool: Commits → Changelog */}
        <div id="conventional" className="mt-4 rounded-xl border border-[var(--border)] p-6 bg-[var(--surface)]">
          <h2 className="font-medium text-[15px]">{dict.tools.commitsTitle}</h2>
          <p className="text-[13px] text-[var(--text-muted)] mt-1 mb-5">{dict.tools.commitsSubtitle}</p>

          <form action={generateConventionalChangelogAction} className="space-y-4">
            <textarea
              name="commits"
              required
              maxLength={8000}
              className="w-full h-36 rounded-lg bg-[var(--background)] border border-[var(--border)] p-4 font-mono text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]/40 resize-y transition-colors"
              placeholder={`feat(editor): add version comparison\nfix(auth): prevent expired invitation loop\nperf(api): reduce changelog query time\nchore(ci): update Node version`}
            />
            <ReleaseNoteOptions namePrefix="commits" {...optionsProps} />
            <button type="submit" className="rounded-lg bg-white px-5 py-2.5 text-[14px] font-medium text-[#0c0c0f] hover:bg-white/90 transition-colors">
              {dict.tools.commitsButton}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
