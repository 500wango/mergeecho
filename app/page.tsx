import Link from "next/link"
import { ArrowRight, GitMerge, Sparkles, ShieldCheck, PenLine, Check } from "lucide-react"
import PricingCards from "@/components/PricingCards"
import LanguageSwitcher from "@/components/LanguageSwitcher"
import { prisma } from "@/lib/prisma"
import { getDictionary, getLocale } from "@/lib/i18n"

async function getWaitlistCount() {
  try {
    return await prisma.waitlist.count()
  } catch {
    return 0
  }
}

export default async function LandingPage() {
  const locale = await getLocale()
  const [waitlistCount, dict] = await Promise.all([
    getWaitlistCount(),
    getDictionary(locale),
  ])
  const t = dict

  return (
    <div className="min-h-screen bg-noise text-[var(--text-primary)]">
      {/* Nav */}
      <nav className="sticky top-0 z-50 border-b border-[var(--border)] glass">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-gradient-to-br from-[#7c6cf0] to-[#a78bfa] flex items-center justify-center">
              <GitMerge className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="font-semibold text-[15px] tracking-tight">{t.common.brand}</span>
          </Link>
          <div className="hidden md:flex items-center gap-8 text-[13px] text-[var(--text-secondary)]">
            <a href="#how-it-works" className="hover:text-white transition-colors">{t.nav.howItWorks}</a>
            <a href="#tools" className="hover:text-white transition-colors">{t.nav.freeTools}</a>
            <a href="#faq" className="hover:text-white transition-colors">{t.nav.faq}</a>
          </div>
          <div className="flex items-center gap-3">
            <LanguageSwitcher locale={locale} />
            <Link href="/login" className="text-[13px] text-[var(--text-secondary)] hover:text-white transition-colors">
              {t.common.signIn}
            </Link>
            <a
              href="#pricing"
              className="text-[13px] font-medium px-4 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.08] hover:bg-white/[0.1] transition-colors"
            >
              {t.common.joinWaitlist}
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
              {t.landing.heroTitleBefore}{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#7c6cf0] via-[#a78bfa] to-[#c4b5fd]">
                {t.landing.heroTitleHighlight}
              </span>
            </h1>
            <p className="mt-5 text-[17px] leading-relaxed text-[var(--text-secondary)] max-w-lg">
              {t.landing.heroSubtitle}
            </p>
            <div className="mt-7 flex items-center gap-3">
              <a
                href="#pricing"
                className="inline-flex items-center gap-2 rounded-lg bg-white text-[#0c0c0f] text-[14px] font-medium px-5 py-2.5 hover:bg-white/90 active:scale-[0.98] transition-all"
              >
                {t.landing.getEarlyAccess}
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <Link
                href="/tools"
                className="inline-flex items-center gap-2 rounded-lg text-[14px] text-[var(--text-secondary)] border border-[var(--border)] px-5 py-2.5 hover:border-[var(--border-hover)] hover:text-white transition-all"
              >
                {t.landing.tryFreeTools}
              </Link>
            </div>
            <p className="mt-4 text-[13px] text-[var(--text-muted)]">
              {t.landing.freeDuringBeta}
              {waitlistCount > 5 && (
                <span className="text-[var(--text-secondary)]">
                  {" "}
                  · {waitlistCount}+ {t.landing.teamsWaiting}
                </span>
              )}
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
                    <span className="text-[12px] font-medium">{t.landing.previewAiCandidate}</span>
                    <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-medium">
                      {t.landing.previewHighImpact}
                    </span>
                  </div>
                  <div className="text-[13px] font-medium mb-1.5">{t.landing.previewCandidateTitle}</div>
                  <p className="text-[12px] leading-relaxed text-[var(--text-secondary)] mb-3">
                    {t.landing.previewCandidateBody}
                  </p>
                  <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                    <span className="px-1.5 py-0.5 rounded bg-white/[0.06] font-mono">PR #142</span>
                    <span className="px-1.5 py-0.5 rounded bg-white/[0.06] font-mono">commit a3f2b1c</span>
                    <span>·</span>
                    <span>{t.landing.previewSources}</span>
                  </div>
                </div>

                {/* Right: Quality gate */}
                <div className="p-5 bg-[var(--surface-raised)]/30">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-5 w-5 rounded bg-emerald-500/10 flex items-center justify-center">
                      <ShieldCheck className="h-2.5 w-2.5 text-emerald-400" />
                    </div>
                    <span className="text-[12px] font-medium">{t.landing.previewQualityGate}</span>
                    <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                      {t.landing.previewPassed}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    {t.landing.previewChecks.map((check) => (
                      <div key={check} className="flex items-center gap-2 text-[var(--text-secondary)]">
                        <Check className="h-3 w-3 text-emerald-400 shrink-0" />
                        {check}
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 pt-3 border-t border-[var(--border)] flex items-center justify-between">
                    <span className="text-[11px] text-[var(--text-muted)]">{t.landing.previewReady}</span>
                    <div className="text-[11px] px-2 py-1 rounded bg-white text-[#0c0c0f] font-medium">
                      {t.landing.previewPublish}
                    </div>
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
              <h2 className="text-xl font-semibold tracking-tight mb-2">{t.landing.howItWorksTitle}</h2>
              <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                {t.landing.howItWorksSubtitle}
              </p>
            </div>

            <div className="space-y-px bg-[var(--border)] rounded-xl overflow-hidden border border-[var(--border)]">
              {[
                { icon: <GitMerge className="h-3.5 w-3.5" />, ...t.landing.steps[0] },
                { icon: <Sparkles className="h-3.5 w-3.5" />, ...t.landing.steps[1] },
                { icon: <ShieldCheck className="h-3.5 w-3.5" />, ...t.landing.steps[2] },
                { icon: <PenLine className="h-3.5 w-3.5" />, ...t.landing.steps[3] },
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
              {t.landing.trustTitle}
            </h2>
            <p className="text-[15px] text-[var(--text-secondary)] leading-relaxed">
              {t.landing.trustSubtitle}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {t.landing.trustCards.map((item, i) => (
              <div
                key={i}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--border-hover)] transition-colors"
              >
                <h3 className="font-medium text-[14px] mb-1.5">{item.title}</h3>
                <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">{item.desc}</p>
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
              <h2 className="text-2xl font-semibold tracking-tight">{t.landing.toolsTitle}</h2>
              <p className="text-[var(--text-secondary)] text-[15px] mt-1.5">
                {t.landing.toolsSubtitle}
              </p>
            </div>
            <Link href="/tools" className="text-[13px] text-[var(--accent)] hover:text-[#a78bfa] flex items-center gap-1.5 transition-colors shrink-0">
              {t.landing.allTools} <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            {t.landing.toolCards.map((tool, idx) => (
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
          <PricingCards showHeader={true} initialCount={waitlistCount} dict={dict.pricing} />
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-[var(--border)]" data-testid="faq-section">
        <div className="max-w-2xl mx-auto px-6 py-20">
          <h2 className="text-2xl font-semibold tracking-tight mb-8">{t.landing.faqTitle}</h2>
          <div className="space-y-6">
            {t.landing.faqs.map((faq, index) => (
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
              © {new Date().getFullYear()} {t.common.brand}
            </span>
          </div>
          <div className="flex items-center gap-6 text-[13px] text-[var(--text-muted)]">
            <LanguageSwitcher locale={locale} />
            <Link href="/privacy" className="hover:text-[var(--text-secondary)] transition-colors">{t.common.privacy}</Link>
            <Link href="/terms" className="hover:text-[var(--text-secondary)] transition-colors">{t.common.terms}</Link>
            <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--text-secondary)] transition-colors">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
