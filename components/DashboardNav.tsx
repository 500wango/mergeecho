import Link from "next/link"
import Image from "next/image"
import { GitMerge } from "lucide-react"
import { signOut } from "@/auth"
import LanguageSwitcher from "@/components/LanguageSwitcher"
import type { Dictionary, Locale } from "@/lib/i18n"

type DashboardNavProps = {
  locale: Locale
  dict: Dictionary
  user: {
    name?: string | null
    email?: string | null
    image?: string | null
  }
  active?: "dashboard" | "billing"
}

export default function DashboardNav({
  locale,
  dict,
  user,
  active = "dashboard",
}: DashboardNavProps) {
  const d = dict.dashboard

  return (
    <nav className="sticky top-0 z-50 border-b border-[var(--border)] bg-[var(--background)]/80 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-md bg-gradient-to-br from-[#7c6cf0] to-[#a78bfa] flex items-center justify-center">
            <GitMerge className="h-3.5 w-3.5 text-white" />
          </div>
          <span className="font-semibold text-[15px] tracking-tight">{dict.common.brand}</span>
        </div>

        <div className="flex items-center gap-5 text-[13px]">
          <Link
            href="/dashboard"
            className={active === "dashboard" ? "text-white hover:text-white" : "text-[var(--text-secondary)] hover:text-white transition-colors"}
          >
            {d.navDashboard}
          </Link>
          <Link
            href="/dashboard/billing"
            className={active === "billing" ? "text-white hover:text-white" : "text-[var(--text-secondary)] hover:text-white transition-colors"}
          >
            {d.navBilling}
          </Link>
          <LanguageSwitcher locale={locale} />

          <div className="h-4 w-px bg-[var(--border)]" />

          <div className="flex items-center gap-3">
            {user.image && (
              <Image
                src={user.image}
                alt={user.name || ""}
                width={28}
                height={28}
                className="h-7 w-7 rounded-full ring-1 ring-white/10"
              />
            )}
            <span className="text-[13px] text-[var(--text-secondary)] hidden sm:block">
              {user.name || user.email}
            </span>

            <form
              action={async () => {
                "use server"
                await signOut({ redirectTo: "/" })
              }}
            >
              <button
                type="submit"
                className="text-[12px] px-3 py-1.5 rounded-md border border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-white transition-colors"
              >
                {d.signOut}
              </button>
            </form>
          </div>
        </div>
      </div>
    </nav>
  )
}
