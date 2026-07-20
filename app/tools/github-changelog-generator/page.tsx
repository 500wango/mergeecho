import type { Metadata } from "next";
import Link from "next/link";
import { generateGitHubPullRequestNotesAction } from "../actions";

export const metadata: Metadata = {
  title: "GitHub Changelog Generator | MergeEcho",
  description: "Generate release notes from any public GitHub pull request. No GitHub login required.",
};

const errorMessages: Record<string, string> = {
  "missing-url": "Paste a public GitHub pull request URL to continue.",
  "invalid-pr-url": "Use a GitHub pull request URL such as https://github.com/owner/repository/pull/123.",
  "github-not-found": "This pull request is unavailable. It may be private, deleted, or the URL may be incorrect.",
  "github-rate-limited": "GitHub’s public API rate limit has been reached. Please try again later or paste the PR text in the main tool.",
  "github-unavailable": "GitHub could not be reached just now. Please try again, or paste the PR details in the main tool.",
};

type GitHubToolPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function GitHubChangelogGenerator({ searchParams }: GitHubToolPageProps) {
  const params = await searchParams;
  const error = typeof params.error === "string" ? errorMessages[params.error] : null;

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="max-w-3xl mx-auto px-6 py-12" data-testid="github-changelog-generator-page">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/tools" className="text-sm text-white/60 hover:text-white">← All tools</Link>
          <Link href="/login" className="rounded-full border border-white/20 px-4 py-1.5 text-sm hover:bg-white/5" data-testid="gchg-connect-cta">
            Connect GitHub →
          </Link>
        </div>

        <div className="mt-10">
          <div className="text-xs uppercase tracking-[2px] text-emerald-400">Free GitHub tool</div>
          <h1 className="text-4xl font-semibold tracking-tighter mt-2" data-testid="gchg-heading">GitHub Changelog Generator</h1>
          <p className="mt-3 max-w-2xl text-white/70">Paste a public GitHub pull request URL and get a clean changelog entry in seconds. No login or repository installation needed.</p>
        </div>

        {error ? (
          <p role="alert" className="mt-6 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
            {error}
          </p>
        ) : null}

        <div className="mt-8 p-6 sm:p-8 bg-zinc-900 rounded-3xl border border-white/10" data-testid="gchg-preview-box">
          <h2 className="text-xl font-semibold">Generate from a public pull request</h2>
          <p className="mt-2 text-sm text-white/60">We only fetch the PR title, description, and labels through GitHub’s public API. Private repositories are never accessible here.</p>

          <form action={generateGitHubPullRequestNotesAction} className="mt-6 space-y-5">
            <div>
              <label htmlFor="github-pr-url" className="block text-xs text-white/50 mb-1.5">PUBLIC GITHUB PR URL</label>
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
                <label className="block text-xs text-white/50 mb-1.5">TONE</label>
                <select name="tone" className="w-full rounded-xl bg-black border border-white/15 px-4 py-2.5 text-sm">
                  <option value="professional">Professional</option>
                  <option value="friendly">Friendly</option>
                  <option value="technical">Technical</option>
                  <option value="plain">Plain &amp; simple</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-white/50 mb-1.5">AUDIENCE</label>
                <select name="audience" className="w-full rounded-xl bg-black border border-white/15 px-4 py-2.5 text-sm">
                  <option value="customer">Customers / End users</option>
                  <option value="developer">Developers</option>
                  <option value="internal">Internal team</option>
                </select>
              </div>
            </div>

            <button type="submit" className="w-full rounded-xl bg-white py-3 text-sm font-semibold text-black hover:bg-zinc-200">
              Generate changelog entry
            </button>
          </form>

          <p className="mt-5 text-xs text-white/45">Full version available after connecting GitHub in the app: automatic PR processing, source evidence, review workflows, and publishing.</p>
        </div>

        <div className="mt-8 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-6 text-sm text-white/70">
          Have a private PR? <Link href="/tools#pr" className="text-white underline underline-offset-4">Paste the title and description instead</Link>, or <Link href="/login" className="text-white underline underline-offset-4">connect GitHub</Link> to automate every future release.
        </div>
      </div>
    </div>
  );
}
