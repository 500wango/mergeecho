"use client"

import { useState, useEffect } from "react"

interface PricingCardsProps {
  showHeader?: boolean
  initialCount?: number
}

type PlanKey = "free" | "starter" | "pro" | "team"

interface Plan {
  key: PlanKey
  name: string
  price: string
  desc: string
  highlights: string[]
  popular?: boolean
}

const plans: Plan[] = [
  {
    key: "free",
    name: "Free",
    price: "$0",
    desc: "Side projects and evaluation.",
    highlights: ["5 AI generations / month", "Public changelog", "Core evidence features"],
  },
  {
    key: "starter",
    name: "Starter",
    price: "$19",
    desc: "Indie makers shipping weekly.",
    highlights: ["20 generations / month", "No watermark", "RSS feed + Quality Gate"],
  },
  {
    key: "pro",
    name: "Pro",
    price: "$59",
    desc: "Growing products with real users.",
    highlights: ["200 generations / month", "Full Trust Layer", "5 projects · 3 seats"],
    popular: true,
  },
  {
    key: "team",
    name: "Team",
    price: "$99",
    desc: "Orgs that release frequently.",
    highlights: ["600 generations / month", "15 projects · 10 seats", "Priority support"],
  },
]

export default function PricingCards({ showHeader = true, initialCount = 0 }: PricingCardsProps) {
  const [selectedPlan, setSelectedPlan] = useState<PlanKey>("pro")
  const [email, setEmail] = useState("")
  const [name, setName] = useState("")
  const [company, setCompany] = useState("")
  const [notes, setNotes] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [liveCount, setLiveCount] = useState(initialCount)

  useEffect(() => {
    fetch("/api/waitlist")
      .then((r) => r.json())
      .then((data) => {
        if (data?.total) setLiveCount(data.total)
      })
      .catch(() => {})
  }, [])

  const handleJoinWaitlist = (planKey: PlanKey) => {
    setSelectedPlan(planKey)
    setError(null)
    const formEl = document.getElementById("waitlist-form")
    if (formEl) {
      formEl.scrollIntoView({ behavior: "smooth", block: "center" })
    }
  }

  const submitWaitlist = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return

    setIsSubmitting(true)
    setError(null)

    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim() || undefined,
          company: company.trim() || undefined,
          notes: notes.trim() || undefined,
          interestedPlan: selectedPlan,
          source: "pricing-cards",
        }),
      })

      const data = await res.json().catch(() => ({}))

      if (res.ok) {
        setSubmitted(true)
        setEmail("")
        setName("")
        setCompany("")
        setNotes("")
        setLiveCount((c) => c + 1)
      } else {
        setError(data?.error || "Something went wrong. Please try again.")
      }
    } catch {
      setError("Network error. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div>
      {showHeader && (
        <div className="mb-12">
          <h2 className="text-2xl font-semibold tracking-tight">Early access pricing</h2>
          <p className="mt-2 text-[15px] text-[var(--text-secondary)] max-w-md">
            Join the waitlist to lock in founding rates. We&apos;ll email you when it&apos;s your turn.
          </p>
          {liveCount > 0 && (
            <p className="mt-2 text-[13px] text-[var(--text-muted)]">
              {liveCount}+ teams already on the list
            </p>
          )}
        </div>
      )}

      {/* Plan Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--border)] rounded-xl overflow-hidden border border-[var(--border)]" data-testid="pricing-grid">
        {plans.map((plan) => (
          <div
            key={plan.key}
            data-testid={`pricing-card-${plan.key}`}
            className={`relative flex flex-col p-5 transition-colors ${
              plan.popular
                ? "bg-[var(--surface-raised)]"
                : "bg-[var(--surface)] hover:bg-[var(--surface-raised)]"
            }`}
          >
            {plan.popular && (
              <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[var(--accent)] to-transparent" />
            )}

            <div className="flex items-center justify-between mb-3">
              <span className="font-medium text-[14px]">{plan.name}</span>
              {plan.popular && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] font-medium">
                  Popular
                </span>
              )}
            </div>

            <div className="text-2xl font-semibold tracking-tight mb-1">
              {plan.price}
              <span className="text-[13px] font-normal text-[var(--text-muted)]">/mo</span>
            </div>

            <p className="text-[13px] text-[var(--text-secondary)] mb-4">{plan.desc}</p>

            <ul className="space-y-1.5 mb-5 flex-1">
              {plan.highlights.map((h, idx) => (
                <li key={idx} className="flex items-start gap-2 text-[13px] text-[var(--text-secondary)]">
                  <span className="text-[var(--accent)] mt-px shrink-0">·</span>
                  {h}
                </li>
              ))}
            </ul>

            <button
              data-testid={`pricing-cta-${plan.key}`}
              onClick={() => handleJoinWaitlist(plan.key)}
              className={`w-full rounded-lg py-2 text-[13px] font-medium transition-all active:scale-[0.98] ${
                plan.popular
                  ? "bg-white text-[#0c0c0f] hover:bg-white/90"
                  : "border border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-white"
              }`}
            >
              Select {plan.name}
            </button>
          </div>
        ))}
      </div>

      {/* Waitlist Form */}
      <div id="waitlist-form" className="mt-10 max-w-md mx-auto">
        {submitted ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
            <div className="text-lg font-semibold mb-2">You&apos;re on the list</div>
            <p className="text-[14px] text-[var(--text-secondary)]">
              We&apos;ll email you when early access opens — including your founding rate.
            </p>
            <button
              onClick={() => {
                setSubmitted(false)
                setSelectedPlan("pro")
              }}
              className="mt-5 text-[13px] text-[var(--accent)] hover:text-[#a78bfa] transition-colors"
            >
              Join with another email
            </button>
          </div>
        ) : (
          <form onSubmit={submitWaitlist} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <div className="space-y-4">
              <div>
                <label htmlFor="waitlist-email" className="block text-[12px] text-[var(--text-muted)] mb-1.5">
                  Email
                </label>
                <input
                  id="waitlist-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]/40 transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="waitlist-name" className="block text-[12px] text-[var(--text-muted)] mb-1.5">
                    Name <span className="text-[var(--text-muted)]/60">(optional)</span>
                  </label>
                  <input
                    id="waitlist-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex"
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]/40 transition-colors"
                  />
                </div>
                <div>
                  <label htmlFor="waitlist-company" className="block text-[12px] text-[var(--text-muted)] mb-1.5">
                    Company <span className="text-[var(--text-muted)]/60">(optional)</span>
                  </label>
                  <input
                    id="waitlist-company"
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Acme Inc"
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]/40 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] text-[var(--text-muted)] mb-1.5">Plan interest</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {plans.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setSelectedPlan(p.key)}
                      className={`rounded-lg py-1.5 text-[12px] border transition-all ${
                        selectedPlan === p.key
                          ? "bg-white text-[#0c0c0f] border-white font-medium"
                          : "border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]"
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="waitlist-notes" className="block text-[12px] text-[var(--text-muted)] mb-1.5">
                  What are you building? <span className="text-[var(--text-muted)]/60">(optional)</span>
                </label>
                <input
                  id="waitlist-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="SaaS, dev tools, internal platform..."
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]/40 transition-colors"
                />
              </div>
            </div>

            {error && <p className="mt-3 text-[13px] text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={isSubmitting || !email.trim()}
              className="mt-5 w-full rounded-lg bg-white py-2.5 text-[14px] font-medium text-[#0c0c0f] hover:bg-white/90 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none transition-all"
            >
              {isSubmitting ? "Joining..." : `Join waitlist — ${plans.find((p) => p.key === selectedPlan)?.name}`}
            </button>

            <p className="mt-3 text-center text-[11px] text-[var(--text-muted)]">
              No spam. One email when we launch.
            </p>
          </form>
        )}
      </div>
    </div>
  )
}
