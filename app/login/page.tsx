import { signIn } from "@/auth"
import { GitMerge } from "lucide-react"
import Link from "next/link"
import LanguageSwitcher from "@/components/LanguageSwitcher"
import { getDictionary, getLocale } from "@/lib/i18n"

export default async function LoginPage() {
  const locale = await getLocale()
  const dict = await getDictionary(locale)

  return (
    <div className="min-h-screen flex items-center justify-center bg-noise px-6" data-testid="login-page">
      {/* Ambient glow */}
      <div className="fixed top-[-150px] left-1/2 -translate-x-1/2 w-[500px] h-[400px] bg-[radial-gradient(ellipse_at_center,rgba(124,108,240,0.06),transparent_70%)] pointer-events-none" />

      <div className="absolute top-4 right-4">
        <LanguageSwitcher locale={locale} />
      </div>

      <div className="w-full max-w-sm relative">
        <div className="text-center mb-10">
          <Link href="/" className="inline-flex items-center gap-2.5 mb-8" data-testid="login-logo">
            <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-[#7c6cf0] to-[#a78bfa] flex items-center justify-center">
              <GitMerge className="h-4 w-4 text-white" />
            </div>
            <span className="font-semibold text-lg tracking-tight text-[var(--text-primary)]">{dict.common.brand}</span>
          </Link>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]" data-testid="login-heading">
            {dict.login.heading}
          </h1>
          <p className="mt-2 text-[14px] text-[var(--text-secondary)]" data-testid="login-subheading">
            {dict.login.subheading}
          </p>
        </div>

        <form
          action={async () => {
            "use server"
            await signIn("github", { redirectTo: "/dashboard" })
          }}
        >
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-3 rounded-lg bg-white px-6 py-2.5 text-[14px] font-medium text-[#0c0c0f] transition-all hover:bg-white/90 active:scale-[0.98]"
            data-testid="github-oauth-button"
          >
            <svg className="h-4 w-4" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.012 8.012 0 0016 8c0-4.42-3.58-8-8-8z"/>
            </svg>
            {dict.login.continueGithub}
          </button>
        </form>

        <p className="mt-8 text-center text-[12px] text-[var(--text-muted)]" data-testid="login-legal-note">
          {dict.login.legalPrefix}{" "}
          <Link href="/terms" className="underline hover:text-[var(--text-secondary)] transition-colors">{dict.common.terms}</Link>
          {" "}{dict.login.and}{" "}
          <Link href="/privacy" className="underline hover:text-[var(--text-secondary)] transition-colors">{dict.login.privacyPolicy}</Link>.
        </p>
      </div>
    </div>
  )
}
