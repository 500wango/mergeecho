'use client'

import { useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import type { Dictionary } from "@/lib/i18n"
import { t } from "@/lib/i18n/format"

type ResultLabels = Dictionary["result"]

function decodeOutput(value: string | null, isCurrentFormat: boolean, noOutput: string): string {
  if (!value) return noOutput
  if (isCurrentFormat) return value;

  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export default function ResultClient({ labels }: { labels: ResultLabels }) {
  const searchParams = useSearchParams()
  const output = searchParams.get('output')
  const tone = searchParams.get('tone')
  const audience = searchParams.get('audience')
  const source = searchParams.get('source')
  const [copied, setCopied] = useState(false)

  const decoded = decodeOutput(output, Boolean(source), labels.noOutput)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(decoded)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      <p className="text-white/60 mt-1 text-sm">
        {t(labels.toneAudience, {
          tone: tone || "professional",
          audience: audience || "customer",
        })}
      </p>
      {source === "github-pr" ? (
        <p className="mt-2 text-xs text-emerald-300">{labels.sourceGithub}</p>
      ) : null}

      <div className="mt-8 rounded-2xl border border-white/10 bg-zinc-900 p-8" data-testid="result-output">
        <pre className="whitespace-pre-wrap text-sm leading-relaxed font-sans">{decoded}</pre>
      </div>

      <div className="mt-6 flex flex-wrap gap-4">
        <button
          onClick={handleCopy}
          data-testid="result-copy"
          className="rounded-xl border border-white/20 px-5 py-2 text-sm hover:bg-white/5"
        >
          {copied ? labels.copied : labels.copyClipboard}
        </button>

        <Link 
          href="/login" 
          className="rounded-xl border border-white/20 px-5 py-2 text-sm hover:bg-white/5"
        >
          {labels.connectGithub}
        </Link>

        <Link 
          href="/pricing" 
          className="rounded-xl bg-emerald-500 text-black px-5 py-2 text-sm font-semibold hover:bg-emerald-400"
        >
          {labels.joinWaitlist}
        </Link>
      </div>

      <p className="mt-4 text-xs text-white/50">
        {labels.freeToolsNote}
        <Link href="/pricing" className="underline hover:text-white ml-1">{labels.getEarlyAccess}</Link>
      </p>
    </>
  )
}
