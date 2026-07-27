"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"
import {
  localeCookieName,
  localeNames,
  locales,
  type Locale,
} from "@/lib/i18n/config"

type LanguageSwitcherProps = {
  locale: Locale
  className?: string
  /** Compact toggle (EN | 中文) for nav bars */
  variant?: "select" | "toggle"
}

export default function LanguageSwitcher({
  locale,
  className = "",
  variant = "toggle",
}: LanguageSwitcherProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const setLocale = (next: Locale) => {
    if (next === locale) return
    document.cookie = `${localeCookieName}=${next};path=/;max-age=31536000;samesite=lax`
    startTransition(() => {
      router.refresh()
    })
  }

  if (variant === "select") {
    return (
      <label className={`inline-flex items-center gap-2 text-[13px] text-[var(--text-secondary)] ${className}`}>
        <span className="sr-only">Language</span>
        <select
          value={locale}
          disabled={isPending}
          onChange={(e) => setLocale(e.target.value as Locale)}
          className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)]/40 focus:outline-none disabled:opacity-60"
          aria-label="Language"
        >
          {locales.map((code) => (
            <option key={code} value={code}>
              {localeNames[code]}
            </option>
          ))}
        </select>
      </label>
    )
  }

  return (
    <div
      className={`inline-flex items-center rounded-lg border border-[var(--border)] p-0.5 text-[12px] ${className}`}
      role="group"
      aria-label="Language"
    >
      {locales.map((code) => {
        const active = code === locale
        return (
          <button
            key={code}
            type="button"
            disabled={isPending}
            onClick={() => setLocale(code)}
            className={`rounded-md px-2 py-1 transition-colors disabled:opacity-60 ${
              active
                ? "bg-white/[0.1] text-white font-medium"
                : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            }`}
            aria-pressed={active}
          >
            {code === "zh" ? "中文" : "EN"}
          </button>
        )
      })}
    </div>
  )
}
