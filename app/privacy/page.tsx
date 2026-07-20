import Link from "next/link";

export default function PrivacyPolicy() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12 text-white">
      <Link href="/" className="text-sm text-white/60 hover:text-white">← Home</Link>
      <h1 className="text-4xl font-semibold tracking-tighter mt-6" data-testid="privacy-heading">Privacy Policy</h1>
      <p className="text-white/60 mt-2" data-testid="privacy-updated">Last updated: July 2026</p>

      <div className="mt-8 prose prose-invert text-white/90">
        <h2>Introduction</h2>
        <p>MergeEcho (&quot;we&quot;, &quot;us&quot;) respects your privacy. This policy explains how we collect, use, and protect your information when you use our service.</p>

        <h2 data-testid="privacy-collect">Information We Collect</h2>
        <ul data-testid="privacy-collect-list">
          <li>Account info (email, name, GitHub profile) via OAuth.</li>
          <li>GitHub data: repositories, PRs, commits (read-only via GitHub App).</li>
          <li>Usage data: AI generations, published changelogs.</li>
          <li>Payment info via Stripe (we do not store card details).</li>
        </ul>

        <h2 data-testid="privacy-use">How We Use Information</h2>
        <ul data-testid="privacy-use-list">
          <li>To provide the changelog automation service.</li>
          <li>To improve AI quality using anonymized data.</li>
          <li>For billing and account management.</li>
        </ul>

        <h2 data-testid="privacy-share">Data Sharing</h2>
        <p data-testid="privacy-share-text">We do not sell your data. We share with:
          - GitHub (for integration)
          - Stripe (for payments)
          - Hosting providers (Vercel, database)
        </p>

        <h2>Your Rights</h2>
        <p>You can request data deletion by contacting support. Disconnect GitHub at any time in settings.</p>

        <h2>Security</h2>
        <p>We use encryption in transit, least-privilege GitHub permissions, and secure session management.</p>

        <h2>Contact</h2>
        <p>Questions? Email support@mergeecho.com</p>
      </div>
    </div>
  );
}
