import { Suspense } from 'react'
import Link from "next/link"
import ResultClient from './ResultClient'

export const dynamic = 'force-dynamic'

export default function ToolResultPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Link href="/tools" className="text-sm text-white/60 hover:text-white">← Generate another</Link>

        <h1 className="text-3xl font-semibold tracking-tighter mt-6">Generated Release Notes</h1>

        <Suspense fallback={<p className="text-white/60 mt-1 text-sm">Loading result...</p>}>
          <ResultClient />
        </Suspense>

        <p className="mt-8 text-xs text-white/40">
          This is a free tool preview. The full MergeEcho experience adds source evidence, impact scoring, 
          quality gates, and automatic generation on every PR merge.
        </p>
      </div>
    </div>
  )
}
