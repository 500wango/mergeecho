import Link from "next/link";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { getDictionary, getLocale } from "@/lib/i18n";

export default async function TermsOfService() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const l = dict.legal;

  return (
    <div className="max-w-3xl mx-auto px-6 py-12 text-white">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="text-sm text-white/60 hover:text-white">{l.backHome}</Link>
        <LanguageSwitcher locale={locale} />
      </div>
      <h1 className="text-4xl font-semibold tracking-tighter mt-6" data-testid="terms-heading">{l.termsTitle}</h1>
      <p className="text-white/60 mt-2" data-testid="terms-updated">{l.lastUpdated}</p>

      <div className="mt-8 prose prose-invert text-white/90">
        <h2 data-testid="terms-accept">{l.termsAcceptTitle}</h2>
        <p data-testid="terms-accept-p">{l.termsAccept}</p>

        <h2 data-testid="terms-service">{l.termsServiceTitle}</h2>
        <p data-testid="terms-service-p">{l.termsService}</p>

        <h2 data-testid="terms-responsibilities">{l.termsRespTitle}</h2>
        <ul data-testid="terms-responsibilities-list">
          {l.termsResp.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <h2 data-testid="terms-billing">{l.termsBillingTitle}</h2>
        <p data-testid="terms-billing-p">{l.termsBilling}</p>

        <h2 data-testid="terms-ai">{l.termsAiTitle}</h2>
        <p data-testid="terms-ai-p">{l.termsAi}</p>

        <h2 data-testid="terms-ip">{l.termsIpTitle}</h2>
        <p>{l.termsIp}</p>

        <h2>{l.termsTermTitle}</h2>
        <p>{l.termsTerm}</p>

        <h2>{l.termsLiabilityTitle}</h2>
        <p>{l.termsLiability}</p>

        <h2>{l.termsContactTitle}</h2>
        <p>{l.termsContact}</p>
      </div>
    </div>
  );
}
