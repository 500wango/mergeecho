import Link from "next/link"
import PricingCards from "@/components/PricingCards"
import LanguageSwitcher from "@/components/LanguageSwitcher"
import { prisma } from "@/lib/prisma"
import { GitMerge } from "lucide-react"
import { getDictionary, getLocale } from "@/lib/i18n"

async function getWaitlistCount() {
  try {
    return await prisma.waitlist.count()
  } catch {
    return 0
  }
}

export default async function PricingPage() {
  const locale = await getLocale()
  const [waitlistCount, dict] = await Promise.all([
    getWaitlistCount(),
    getDictionary(locale),
  ])

  return (
    <div className="min-h-screen bg-noise py-16">
      <div className="max-w-5xl mx-auto px-6">
        <div className="mb-8 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)] hover:text-white transition-colors">
            <GitMerge className="h-3.5 w-3.5" />
            {dict.common.brand}
          </Link>
          <div className="flex items-center gap-4">
            <LanguageSwitcher locale={locale} />
            <Link href="#waitlist-form" className="text-[13px] text-[var(--accent)] hover:text-[#a78bfa] transition-colors">
              {dict.pricing.skipToForm}
            </Link>
          </div>
        </div>

        <PricingCards showHeader={true} initialCount={waitlistCount} dict={dict.pricing} />
      </div>
    </div>
  )
}
