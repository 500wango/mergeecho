'use client'

import { useState } from 'react'

export default function CopyLink({ url, label = 'Copy link' }: { url: string; label?: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {}
  }

  return (
    <button
      onClick={handleCopy}
      className="text-xs text-white/50 hover:text-white underline decoration-white/30 hover:decoration-white"
    >
      {copied ? 'Copied!' : label}
    </button>
  )
}
