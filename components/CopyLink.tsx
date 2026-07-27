'use client'

import { useState } from 'react'

export default function CopyLink({
  url,
  value,
  label = 'Copy link',
  copiedLabel = 'Copied!',
}: {
  url?: string
  value?: string
  label?: string
  copiedLabel?: string
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value ?? url ?? '')
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {}
  }

  return (
    <button
      onClick={handleCopy}
      type="button"
      className="text-xs text-white/50 hover:text-white underline decoration-white/30 hover:decoration-white"
      aria-live="polite"
    >
      {copied ? copiedLabel : label}
    </button>
  )
}
