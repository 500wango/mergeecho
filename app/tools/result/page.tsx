import { Suspense } from 'react'
import Link from "next/link"
import ResultClient from './ResultClient'
import LanguageSwitcher from "@/components/LanguageSwitcher"
import { getDictionary, getLocale } from "@/lib/i18n"

export const dynamic = 'force-dynamic'

export default async function ToolResultPage() {
  const locale = await getLocale()
  const dict = await getDictionary(locale)
  const r = dict.result

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <div className="flex items-center justify-between gap-4">
          <Link href="/tools" className="text-sm text-white/60 hover:text-white">{r.generateAnother}</Link>
          <LanguageSwitcher locale={locale} />
        </div>

        <h1 className="text-3xl font-semibold tracking-tighter mt-6">{r.title}</h1>

        <Suspense fallback={<p className="text-white/60 mt-1 text-sm">{r.loading}</p>}>
          <ResultClient labels={r} />
        </Suspense>

        <p className="mt-8 text-xs text-white/40">
          {r.footer}
        </p>
      </div>
    </div>
  )
}
