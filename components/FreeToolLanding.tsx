import Link from "next/link";
import { GitMerge } from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import type { Locale } from "@/lib/i18n";

type FreeToolLandingProps = {
  locale: Locale;
  brand: string;
  navCta: string;
  eyebrow: string;
  title: string;
  description: string;
  inputName: string;
  inputLabel: string;
  placeholder: string;
  submitLabel: string;
  formAction: (formData: FormData) => Promise<void>;
  toneName?: string;
  audienceName?: string;
  helperText: string;
  toneLabel: string;
  audienceLabel: string;
  toneOptions: { professional: string; friendly: string; technical: string; plain: string };
  audienceOptions: { customer: string; developer: string; internal: string };
  footerNote: string;
  asidePrefix: string;
  asideLink: string;
  asideSuffix: string;
};

export default function FreeToolLanding({
  locale,
  brand,
  navCta,
  eyebrow,
  title,
  description,
  inputName,
  inputLabel,
  placeholder,
  submitLabel,
  formAction,
  toneName = "tone",
  audienceName = "audience",
  helperText,
  toneLabel,
  audienceLabel,
  toneOptions,
  audienceOptions,
  footerNote,
  asidePrefix,
  asideLink,
  asideSuffix,
}: FreeToolLandingProps) {
  return (
    <div className="min-h-screen bg-noise">
      {/* Nav */}
      <nav className="sticky top-0 z-50 border-b border-[var(--border)] glass">
        <div className="max-w-3xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/tools" className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-md bg-gradient-to-br from-[#7c6cf0] to-[#a78bfa] flex items-center justify-center">
              <GitMerge className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="font-semibold text-[15px] tracking-tight">{brand}</span>
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitcher locale={locale} />
            <Link href="/login" className="text-[13px] text-[var(--accent)] hover:text-[#a78bfa] transition-colors">
              {navCta}
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto px-6 py-12">
        <div className="mb-8">
          <div className="text-[12px] text-[var(--text-muted)] mb-2">{eyebrow}</div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 max-w-xl text-[15px] text-[var(--text-secondary)]">{description}</p>
        </div>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <form action={formAction} className="space-y-4">
            <div>
              <label className="block text-[12px] text-[var(--text-muted)] mb-1.5">{inputLabel}</label>
              <textarea
                name={inputName}
                required
                maxLength={8000}
                className="h-48 w-full resize-y rounded-lg border border-[var(--border)] bg-[var(--background)] p-4 font-mono text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]/40 focus:outline-none transition-colors"
                placeholder={placeholder}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] text-[var(--text-muted)] mb-1.5">{toneLabel}</label>
                <select name={toneName} className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)]/40 focus:outline-none transition-colors">
                  <option value="professional">{toneOptions.professional}</option>
                  <option value="friendly">{toneOptions.friendly}</option>
                  <option value="technical">{toneOptions.technical}</option>
                  <option value="plain">{toneOptions.plain}</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] text-[var(--text-muted)] mb-1.5">{audienceLabel}</label>
                <select name={audienceName} className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3.5 py-2.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)]/40 focus:outline-none transition-colors">
                  <option value="customer">{audienceOptions.customer}</option>
                  <option value="developer">{audienceOptions.developer}</option>
                  <option value="internal">{audienceOptions.internal}</option>
                </select>
              </div>
            </div>

            <button type="submit" className="w-full rounded-lg bg-white py-2.5 text-[14px] font-medium text-[#0c0c0f] hover:bg-white/90 active:scale-[0.98] transition-all">
              {submitLabel}
            </button>
          </form>

          <p className="mt-4 text-[12px] leading-relaxed text-[var(--text-muted)]">
            {helperText} {footerNote}
          </p>
        </section>

        <aside className="mt-6 rounded-xl border border-[var(--accent)]/20 bg-[var(--accent-soft)] p-5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
          {asidePrefix}{" "}
          <Link href="/login" className="text-[var(--accent)] underline underline-offset-4 hover:text-[#a78bfa] transition-colors">
            {asideLink}
          </Link>{" "}
          {asideSuffix}
        </aside>
      </main>
    </div>
  );
}
