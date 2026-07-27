import type { Metadata } from "next";
import FreeToolLanding from "@/components/FreeToolLanding";
import { generatePullRequestNotesAction } from "../actions";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return {
    title: dict.tools.prGenerator.metaTitle,
    description: dict.tools.prGenerator.metaDescription,
  };
}

export default async function PrToReleaseNotesPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const t = dict.tools.prGenerator;

  return (
    <FreeToolLanding
      locale={locale}
      brand={dict.common.brand}
      navCta={dict.tools.freeToolNavCta}
      eyebrow={t.eyebrow}
      title={t.title}
      description={t.description}
      inputName="prInput"
      inputLabel={t.inputLabel}
      placeholder={`feat(billing): Let owners download invoices\n\nOwners can download invoices directly from Billing.\n\n- Added a download invoice button\n- Added an empty state when no invoices exist\n- Closes #421`}
      submitLabel={t.submitLabel}
      formAction={generatePullRequestNotesAction}
      toneName="prTone"
      audienceName="prAudience"
      helperText={t.helperText}
      toneLabel={dict.tools.tone}
      audienceLabel={dict.tools.audience}
      toneOptions={dict.tools.toneOptions}
      audienceOptions={dict.tools.audienceOptions}
      footerNote={dict.tools.freeToolFooter}
      asidePrefix={dict.tools.freeToolAsidePrefix}
      asideLink={dict.tools.freeToolAsideLink}
      asideSuffix={dict.tools.freeToolAsideSuffix}
    />
  );
}
