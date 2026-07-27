import Link from "next/link";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { getDictionary, getLocale } from "@/lib/i18n";

export default async function PrivacyPolicy() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const l = dict.legal;

  return (
    <div className="max-w-3xl mx-auto px-6 py-12 text-white">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="text-sm text-white/60 hover:text-white">{l.backHome}</Link>
        <LanguageSwitcher locale={locale} />
      </div>
      <h1 className="text-4xl font-semibold tracking-tighter mt-6" data-testid="privacy-heading">{l.privacyTitle}</h1>
      <p className="text-white/60 mt-2" data-testid="privacy-updated">{l.lastUpdated}</p>

      <div className="mt-8 prose prose-invert text-white/90">
        <h2>{l.privacyIntroTitle}</h2>
        <p>{l.privacyIntro}</p>

        <h2 data-testid="privacy-collect">{l.privacyCollectTitle}</h2>
        <ul data-testid="privacy-collect-list">
          {l.privacyCollect.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <h2 data-testid="privacy-use">{l.privacyUseTitle}</h2>
        <ul data-testid="privacy-use-list">
          {l.privacyUse.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <h2 data-testid="privacy-share">{l.privacyShareTitle}</h2>
        <p data-testid="privacy-share-text">{l.privacyShare}</p>

        <h2>{l.privacyRightsTitle}</h2>
        <p>{l.privacyRights}</p>

        <h2>{l.privacySecurityTitle}</h2>
        <p>{l.privacySecurity}</p>

        <h2>{l.privacyContactTitle}</h2>
        <p>{l.privacyContact}</p>
      </div>
    </div>
  );
}
