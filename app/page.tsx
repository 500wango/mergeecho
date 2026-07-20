import Link from "next/link"
import { ArrowRight, GitMerge, Sparkles, ShieldCheck, PenLine, Check } from "lucide-react"
import PricingCards from "@/components/PricingCards"
import { prisma } from "@/lib/prisma"

async function getWaitlistCount() {
  try {
    return await prisma.waitlist.count()
  } catch {
    return 0
  }
}

export default async function LandingPage() {
  const waitlistCount = await getWaitlistCount()

  return (
    <div className="min-h-screen bg-noise text-[var(--text-primary)]">
      {/* Nav */}
      <nav className="sticky top-0 z-50 border-b border-[var(--border)] glass">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-gradient-to-br from-[#7c6cf0] to-[#a78bfa] flex items-center justify-center">
              <GitMerge className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="font-semibold text-[15px] tracking-tight">MergeEcho</span>
          </Link>
          <div className="hidden md:flex items-center gap-8 text-[13px] text-[var(--text-secondary)]">
            <a href="#how-it-works" className="hover:text-white transition-colors">How it works</a>
            <a href="#tools" className="hover:text-white transition-colors">Free tools</a>
            <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-[13px] text-[var(--text-secondary)] hover:text-white transition-colors">
              Sign in
            </Link>
            <a
              href="#pricing"
              className="text-[13px] font-medium px-4 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.08] hover:bg-white/[0.1] transition-colors"
            >
              Join waitlist
            </a>
          </div>
        </div>
      </nav>

      {/* Hero — with product preview */}
      <header className="relative overflow-hidden border-b border-[var(--border)]" data-testid="hero">
        <div className="absolute top-[-150px] left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-[radial-gradient(ellipse_at_center,rgba(124,108,240,0.07),transparent_70%)] pointer-events-none" />

        <div className="max-w-6xl mx-auto px-6 pt-20 pb-0">
          <div className="max-w-2xl">
            <h1 className="text-[clamp(2.25rem,5.5vw,3.75rem)] font-semibold tracking-[-0.03em] leading-[1.1]">
              Release notes that{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#7c6cf0] via-[#a78bfa] to-[#c4b5fd]">
                write themselves
              </span>
            </h1>
            <p className="mt-5 text-[17px] leading-relaxed text-[var(--text-secondary)] max-w-lg">
              MergeEcho reads your merged PRs — diffs, commits, linked issues — and turns
              them into clear, evidence-backed changelog entries. You review, edit, publish.
            </p>
            <div className="mt-7 flex items-center gap-3">
              <a
                href="#pricing"
                className="inline-flex items-center gap-2 rounded-lg bg-white text-[#0c0c0f] text-[14px] font-medium px-5 py-2.5 hover:bg-white/90 active:scale-[0.98] transition-all"
              >
                Get early access
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <Link
                href="/tools"
                className="inline-flex items-center gap-2 rounded-lg text-[14px] text-[var(--text-secondary)] border border-[var(--border)] px-5 py-2.5 hover:border-[var(--border-hover)] hover:text-white transition-all"
              >
                Try free tools
              </Link>
            </div>
            <p className="mt-4 text-[13px] text-[var(--text-muted)]">
              Free during beta · No credit card
              {waitlistCount > 5 && <span className="text-[var(--text-secondary)]"> · {waitlistCount}+ teams waiting</span>}
            </p>
          </div>

          {/* Product preview mockup */}
          <div className="mt-14 -mb-px">
            <div className="rounded-t-xl border border-b-0 border-[var(--border)] bg-[var(--surface)] overflow-hidden shadow-2xl shadow-black/40">
              {/* Window chrome */}
              <div className="flex items-center gap-2 px-4 h-9 border-b border-[var(--border)]">
                <div className="flex gap-1.5">
                  <div className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  <div className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  <div className="h-2.5 w-2.5 rounded-full bg-white/15" />
                </div>
                <div className="flex-1 text-center text-[11px] text-[var(--text-muted)] font-mono">mergeecho.app/dashboard/projects/acme</div>
              </div>

              {/* Content — split view */}
              <div className="grid lg:grid-cols-2 divide-x divide-[var(--border)]">
                {/* Left: AI candidate */}
                <div className="p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-5 w-5 rounded bg-[var(--accent-soft)] flex items-center justify-center">
                      <Sparkles className="h-2.5 w-2.5 text-[var(--accent)]" />
                    </div>
                    <span className="text-[12px] font-medium">AI candidate</span>
                    <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-medium">HIGH impact</span>
                  </div>
                  <div className="text-[13px] font-medium mb-1.5">Real-time collaboration</div>
                  <p className="text-[12px] leading-relaxed text-[var(--text-secondary)] mb-3">
                    Users can now edit documents together with live cursors and presence indicators.
                  </p>
                  <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                    <span className="px-1.5 py-0.5 rounded bg-white/[0.06] font-mono">PR #142</span>
                    <span className="px-1.5 py-0.5 rounded bg-white/[0.06] font-mono">commit a3f2b1c</span>
                    <span>·</span>
                    <span>2 sources</span>
                  </div>
                </div>

                {/* Right: Quality gate */}
                <div className="p-5 bg-[var(--surface-raised)]/30">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-5 w-5 rounded bg-emerald-500/10 flex items-center justify-center">
                      <ShieldCheck className="h-2.5 w-2.5 text-emerald-400" />
                    </div>
                    <span className="text-[12px] font-medium">Quality gate</span>
                    <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">Passed</span>
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    {["Source evidence linked", "No sensitive data", "Impact score: high", "Confidence: high"].map((check) => (
                      <div key={check} className="flex items-center gap-2 text-[var(--text-secondary)]">
                        <Check className="h-3 w-3 text-emerald-400 shrink-0" />
                        {check}
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 pt-3 border-t border-[var(--border)] flex items-center justify-between">
                    <span className="text-[11px] text-[var(--text-muted)]">Ready to publish</span>
                    <div className="text-[11px] px-2 py-1 rounded bg-white text-[#0c0c0f] font-medium">Publish</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Steps — compact, asymmetric */}
      <section id="how-it-works" data-testid="how-it-works">
        <div className="max-w-6xl mx-auto px-6 py-16">
          <div className="grid lg:grid-cols-[280px_1fr] gap-12">
            <div className="lg:sticky lg:top-24 lg:self-start">
              <h2 className="text-xl font-semibold tracking-tight mb-2">How it works</h2>
              <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                From a GitHub merge to a published changelog — four steps, zero copy-pasting.
              </p>
            </div>

            <div className="space-y-px bg-[var(--border)] rounded-xl overflow-hidden border border-[var(--border)]">
              {[
                { icon: <GitMerge className="h-3.5 w-3.5" />, title: "You merge a PR", desc: "Our GitHub App catches every merge on watched branches. Zero per-PR config." },
                { icon: <Sparkles className="h-3.5 w-3.5" />, title: "AI extracts changes", desc: "Reads title, body, commits, full diff, linked issues. Generates structured candidates." },
                { icon: <ShieldCheck className="h-3.5 w-3.5" />, title: "Trust layer scores them", desc: "Impact score, confidence level, source links — so you see why each change matters." },
                { icon: <PenLine className="h-3.5 w-3.5" />, title: "You edit & publish", desc: "Markdown editor, quality gate, then publish to your public changelog + RSS." },
              ].map((item, i) => (
                <div key={i} className="bg-[var(--surface)] p-5 flex items-start gap-4">
                  <div className="h-8 w-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-3">
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">{String(i + 1).padStart(2, "0")}</span>
                      <h3 className="font-medium text-[14px]">{item.title}</h3>
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Trust Layer — wider, more spacious */}
      <section className="border-t border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-6 py-20">
          <div className="max-w-xl mb-12">
            <h2 className="text-2xl font-semibold tracking-tight mb-3">
              AI output you don&apos;t have to rewrite
            </h2>
            <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed">
              Most AI tools hand you a wall of text and hope for the best. MergeEcho gives
              you receipts — every sentence is linked to its source, scored for impact, and
              checked for quality before it goes live.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { title: "Source evidence", desc: "Every candidate links to the exact PR, commit, or diff hunk it came from." },
              { title: "Impact + confidence", desc: "High / medium / low for both user impact and AI confidence, with written reasons." },
              { title: "Quality gate", desc: "Blocks publishing when evidence is missing or sensitive data leaks." },
              { title: "You&apos;re the editor", desc: "AI proposes. You dispose. Nothing ships without your explicit approval." },
            ].map((item, i) => (
              <div
                key={i}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--border-hover)] transition-colors"
              >
                <h3 className="font-medium text-[14px] mb-1.5" dangerouslySetInnerHTML={{ __html: item.title }} />
                <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]" dangerouslySetInnerHTML={{ __html: item.desc }} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Free Tools */}
      <section id="tools" className="border-t border-[var(--border)]" data-testid="free-tools">
        <div className="max-w-6xl mx-auto px-6 py-20">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Free tools, no signup</h2>
              <p className="text-[var(--text-secondary)] text-[15px] mt-1.5">
                Paste your PR diff or commits. Get release notes in seconds.
              </p>
            </div>
            <Link href="/tools" className="text-[13px] text-[var(--accent)] hover:text-[#a78bfa] flex items-center gap-1.5 transition-colors shrink-0">
              All tools <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            {[
              { title: "AI Release Notes Generator", desc: "Paste a diff, get polished notes." },
              { title: "PR → Release Notes", desc: "One PR in, structured changelog out." },
              { title: "Commits → Changelog", desc: "Turn commit history into a changelog." },
            ].map((tool, idx) => (
              <Link
                key={idx}
                href="/tools"
                className="group rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--border-hover)] hover:bg-[var(--surface-raised)] transition-all"
              >
                <div className="font-medium text-[14px] mb-1 group-hover:text-white transition-colors">{tool.title}</div>
                <p className="text-[13px] text-[var(--text-muted)]">{tool.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Waitlist / Pricing */}
      <section id="pricing" className="border-t border-[var(--border)]" data-testid="embedded-pricing">
        <div className="max-w-5xl mx-auto px-6 py-20">
          <PricingCards showHeader={true} initialCount={waitlistCount} />
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-[var(--border)]" data-testid="faq-section">
        <div className="max-w-2xl mx-auto px-6 py-20">
          <h2 className="text-2xl font-semibold tracking-tight mb-8">Questions</h2>
          <div className="space-y-6">
            {[
              { q: "When does it launch?", a: "Early access opens soon. Waitlist members get first invite and locked-in founding pricing." },
              { q: "What does the GitHub App need access to?", a: "Read-only on pull requests, commits, and issues. We never write to your repositories." },
              { q: "How is this different from asking ChatGPT?", a: "MergeEcho reads the actual diff, commits, and linked issues — not just a title you paste in. Every output is backed by source evidence and scored for confidence." },
              { q: "Will there be a free plan?", a: "Yes. 5 AI generations per month, forever free. Enough for a side project shipping weekly." },
              { q: "Can I try it now?", a: "The free tools work instantly with no signup. Sign in with GitHub to explore the full dashboard with demo data." },
            ].map((faq, index) => (
              <div key={index} className="group">
                <h3 className="font-medium text-[15px] text-[var(--text-primary)]">{faq.q}</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-secondary)]">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="h-6 w-6 rounded-md bg-gradient-to-br from-[#7c6cf0] to-[#a78bfa] flex items-center justify-center">
              <GitMerge className="h-3 w-3 text-white" />
            </div>
            <span className="text-[13px] text-[var(--text-muted)]">
              © {new Date().getFullYear()} MergeEcho
            </span>
          </div>
          <div className="flex gap-6 text-[13px] text-[var(--text-muted)]">
            <Link href="/privacy" className="hover:text-[var(--text-secondary)] transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-[var(--text-secondary)] transition-colors">Terms</Link>
            <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--text-secondary)] transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
