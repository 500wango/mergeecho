import Link from "next/link";

export default function TermsOfService() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12 text-white">
      <Link href="/" className="text-sm text-white/60 hover:text-white">← Home</Link>
      <h1 className="text-4xl font-semibold tracking-tighter mt-6" data-testid="terms-heading">Terms of Service</h1>
      <p className="text-white/60 mt-2" data-testid="terms-updated">Last updated: July 2026</p>

      <div className="mt-8 prose prose-invert text-white/90">
        <h2 data-testid="terms-accept">1. Acceptance</h2>
        <p data-testid="terms-accept-p">By using MergeEcho, you agree to these terms.</p>

        <h2 data-testid="terms-service">2. Service Description</h2>
        <p data-testid="terms-service-p">MergeEcho provides AI-powered release note generation from GitHub PRs. Features include candidate extraction, editing, Quality Gate, and public changelogs.</p>

        <h2 data-testid="terms-responsibilities">3. User Responsibilities</h2>
        <ul data-testid="terms-responsibilities-list">
          <li>You own or have permission to connect your GitHub repositories.</li>
          <li>You are responsible for the accuracy of published content.</li>
          <li>Do not use for illegal purposes or to store sensitive data beyond intended use.</li>
        </ul>

        <h2 data-testid="terms-billing">4. Plans and Billing</h2>
        <p data-testid="terms-billing-p">Free tier has limits. Paid plans are billed via Stripe. No refunds for partial periods.</p>

        <h2 data-testid="terms-ai">5. AI Generated Content</h2>
        <p data-testid="terms-ai-p">AI suggestions are assistive. You must review before publishing. We are not liable for inaccuracies in generated text.</p>

        <h2 data-testid="terms-ip">6. Intellectual Property</h2>
        <p>You retain rights to your content. We may use anonymized data to improve the service.</p>

        <h2>7. Termination</h2>
        <p>We may suspend accounts for abuse. You can cancel anytime.</p>

        <h2>8. Limitation of Liability</h2>
        <p>Service is provided &quot;as is&quot;. We are not responsible for lost data, downtime, or decisions based on generated notes.</p>

        <h2>9. Contact</h2>
        <p>support@mergeecho.com</p>
      </div>
    </div>
  );
}
