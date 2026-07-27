import type { Metadata } from "next";
import FreeToolLanding from "@/components/FreeToolLanding";
import { generateConventionalChangelogAction } from "../actions";
import { getDictionary, getLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return {
    title: dict.tools.commitsGenerator.metaTitle,
    description: dict.tools.commitsGenerator.metaDescription,
  };
}

export default async function ConventionalCommitsToChangelogPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const t = dict.tools.commitsGenerator;

  return (
    <FreeToolLanding
      locale={locale}
      brand={dict.common.brand}
      navCta={dict.tools.freeToolNavCta}
      eyebrow={t.eyebrow}
      title={t.title}
      description={t.description}
      inputName="commits"
      inputLabel={t.inputLabel}
      placeholder={`feat(editor): add version comparison\nfix(auth): prevent expired invitation loop\nperf(api): reduce changelog query time\nchore(ci): update Node version`}
      submitLabel={t.submitLabel}
      formAction={generateConventionalChangelogAction}
      toneName="commitsTone"
      audienceName="commitsAudience"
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
