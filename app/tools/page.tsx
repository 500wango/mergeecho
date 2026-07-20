import type { Metadata } from "next";
import Link from "next/link";
import { GitMerge, ArrowRight } from "lucide-react";
import {
  generateConventionalChangelogAction,
  generatePullRequestNotesAction,
  generateReleaseNotesAction,
} from "./actions";

export const metadata: Metadata = {
  title: "Free Release Notes & Changelog Tools | MergeEcho",
  description: "Turn PR text and conventional commits into clear release notes instantly. No login required.",
};

const errorMessages: Record<string, string> = {
  "missing-input": "Add a PR title, description, or commit list before generating.",
};

type ToolPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

function ReleaseNoteOptions({ namePrefix = "" }: { namePrefix?: string }) {
  const toneName = namePrefix ? `${namePrefix}Tone` : "tone";
  const audienceName = namePrefix ? `${namePrefix}Audience` : "audience";

  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className="block text-[12px] text-[var(--text-muted)] mb-1.5">Tone</label>
        <select name={toneName} className="w-full rounded-lg bg-[var(--background)] border border-[var(--border)] px-3.5 py-2.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)]/40 focus:outline-none transition-colors">
          <option value="professional">Professional</option>
          <option value="friendly">Friendly</option>
          <option value="technical">Technical</option>
          <option value="plain">Plain &amp; simple</option>
        </select>
      </div>
      <div>
        <label className="block text-[12px] text-[var(--text-muted)] mb-1.5">Audience</label>
        <select name={audienceName} className="w-full rounded-lg bg-[var(--background)] border border-[var(--border)] px-3.5 py-2.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)]/40 focus:outline-none transition-colors">
          <option value="customer">Customers / End users</option>
          <option value="developer">Developers</option>
          <option value="internal">Internal team</option>
        </select>
      </div>
    </div>
  );
}

export default async function FreeToolsPage({ searchParams }: ToolPageProps) {
  const params = await searchParams;
  const error = typeof params.error === "string" ? errorMessages[params.error] : null;

  return (
    <div className="min-h-screen bg-noise">
      {/* Nav */}
      <nav className="sticky top-0 z-50 border-b border-[var(--border)] glass">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-gradient-to-br from-[#7c6cf0] to-[#a78bfa] flex items-center justify-center">
              <GitMerge className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="font-semibold text-[15px] tracking-tight">MergeEcho</span>
          </Link>
          <Link href="/pricing" className="text-[13px] text-[var(--accent)] hover:text-[#a78bfa] flex items-center gap-1.5 transition-colors">
            Join waitlist <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-6 py-12">
        <div className="mb-10">
          <h1 className="text-2xl font-semibold tracking-tight">Release Notes Generator</h1>
          <p className="mt-2 text-[15px] text-[var(--text-secondary)] max-w-xl">
            Turn PR text or conventional commits into clean, customer-ready release notes.
            Everything below works without an account.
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
            <h2 className="font-medium text-[15px] mb-1">Generate Release Notes</h2>
            <p className="text-[13px] text-[var(--text-muted)] mb-5">Paste a PR title + description, a change list, or your commits.</p>

            <form action={generateReleaseNotesAction} className="space-y-4" data-testid="tools-form">
              <div>
                <label className="block text-[12px] text-[var(--text-muted)] mb-1.5">PR title / description / commits</label>
                <textarea
                  name="input"
                  data-testid="tools-input"
                  required
                  maxLength={8000}
                  className="w-full h-44 rounded-lg bg-[var(--background)] border border-[var(--border)] p-4 font-mono text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]/40 resize-y transition-colors"
                  placeholder={`Example:\nfeat: Add real-time collaboration\n\n- Users can now edit documents together\n- Added presence indicators\n- Fixed race condition in sync engine\n\nCloses #124`}
                />
              </div>

              <ReleaseNoteOptions />

              <button
                type="submit"
                data-testid="tools-submit"
                className="w-full rounded-lg bg-white py-2.5 text-[14px] font-medium text-[#0c0c0f] hover:bg-white/90 active:scale-[0.98] transition-all"
              >
                Generate Release Notes
              </button>
            </form>

            <p className="mt-4 text-[11px] text-[var(--text-muted)] leading-relaxed">
              Generated locally — your text is not stored. Free output includes a small &ldquo;Powered by MergeEcho&rdquo; attribution.
            </p>
          </div>

          {/* Sidebar */}
          <aside className="lg:col-span-2 space-y-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="text-[13px] font-medium mb-3">Focused tools</div>
              <ul className="space-y-2.5 text-[13px] text-[var(--text-secondary)]">
                <li><Link href="/tools/pr-to-release-notes" className="hover:text-white transition-colors">PR text → Release Notes</Link></li>
                <li><Link href="/tools/conventional-commits-to-changelog" className="hover:text-white transition-colors">Conventional Commits → Changelog</Link></li>
                <li><Link href="/tools/github-changelog-generator" className="hover:text-white transition-colors">Public GitHub PR → Changelog</Link></li>
              </ul>
            </div>

            <div className="rounded-xl border border-[var(--accent)]/20 bg-[var(--accent-soft)] p-5 text-[13px] text-[var(--text-secondary)] leading-relaxed">
              Want this on every merge with full evidence + quality gates?
              <br />
              <Link href="/pricing" className="text-[var(--accent)] underline underline-offset-4 font-medium hover:text-[#a78bfa] transition-colors">Join the waitlist →</Link>
            </div>
          </aside>
        </div>

        {/* Focused tool: PR → Release Notes */}
        <div id="pr" className="mt-8 rounded-xl border border-[var(--border)] p-6 bg-[var(--surface)]">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="font-medium text-[15px]">PR to Release Notes</h2>
              <p className="text-[13px] text-[var(--text-muted)] mt-1">Paste one pull request&apos;s title and description.</p>
            </div>
            <Link href="/tools/github-changelog-generator" className="text-[13px] text-[var(--accent)] hover:text-[#a78bfa] transition-colors">Use a public GitHub PR URL →</Link>
          </div>

          <form action={generatePullRequestNotesAction} className="space-y-4">
            <textarea
              name="prInput"
              required
              maxLength={8000}
              className="w-full h-36 rounded-lg bg-[var(--background)] border border-[var(--border)] p-4 font-mono text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]/40 resize-y transition-colors"
              placeholder={`feat(billing): Let workspace owners download invoices\n\nOwners can download invoices directly from Billing.\n\n- Added invoice download button\n- Shows a helpful empty state when no invoices exist\n- Closes #421`}
            />
            <ReleaseNoteOptions namePrefix="pr" />
            <button type="submit" className="rounded-lg bg-white px-5 py-2.5 text-[14px] font-medium text-[#0c0c0f] hover:bg-white/90 transition-colors">
              Turn PR into release notes
            </button>
          </form>
        </div>

        {/* Focused tool: Commits → Changelog */}
        <div id="conventional" className="mt-4 rounded-xl border border-[var(--border)] p-6 bg-[var(--surface)]">
          <h2 className="font-medium text-[15px]">Conventional Commits to Changelog</h2>
          <p className="text-[13px] text-[var(--text-muted)] mt-1 mb-5"><code className="font-mono">feat</code>, <code className="font-mono">fix</code>, <code className="font-mono">perf</code> and other conventional commit types are grouped into a readable changelog.</p>

          <form action={generateConventionalChangelogAction} className="space-y-4">
            <textarea
              name="commits"
              required
              maxLength={8000}
              className="w-full h-36 rounded-lg bg-[var(--background)] border border-[var(--border)] p-4 font-mono text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]/40 resize-y transition-colors"
              placeholder={`feat(editor): add version comparison\nfix(auth): prevent expired invitation loop\nperf(api): reduce changelog query time\nchore(ci): update Node version`}
            />
            <ReleaseNoteOptions namePrefix="commits" />
            <button type="submit" className="rounded-lg bg-white px-5 py-2.5 text-[14px] font-medium text-[#0c0c0f] hover:bg-white/90 transition-colors">
              Generate grouped changelog
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
