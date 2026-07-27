import type { Metadata } from "next";
import FreeToolLanding from "@/components/FreeToolLanding";
import { generateReleaseNotesAction } from "../actions";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return {
    title: dict.tools.aiGenerator.metaTitle,
    description: dict.tools.aiGenerator.metaDescription,
  };
}

export default async function AiReleaseNotesGeneratorPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const t = dict.tools.aiGenerator;

  return (
    <FreeToolLanding
      locale={locale}
      brand={dict.common.brand}
      navCta={dict.tools.freeToolNavCta}
      eyebrow={t.eyebrow}
      title={t.title}
      description={t.description}
      inputName="input"
      inputLabel={t.inputLabel}
      placeholder={`feat: Add team workspaces\n\n- Invite teammates with role-based access\n- See workspace activity in one place\n- Fixed an issue where invitations could expire too early`}
      submitLabel={t.submitLabel}
      formAction={generateReleaseNotesAction}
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
