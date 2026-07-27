"use client";

import { useState } from "react";

export default function BillingActions({
  hasStripeCustomer,
  workspaceId,
  labels,
}: {
  hasStripeCustomer: boolean;
  workspaceId: string;
  labels: {
    comparePlans: string;
    manageBilling: string;
    opening: string;
    portalError: string;
  };
}) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const openPortal = async () => {
    setError(null);
    setLoading(true);
    const response = await fetch("/api/stripe/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId }),
    });
    const data = await response.json().catch(() => null);
    if (response.ok && data?.url) {
      window.location.assign(data.url);
      return;
    }

    setLoading(false);
    setError(data?.error || labels.portalError);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <a href="/pricing" className="rounded-lg border border-white/20 px-3 py-2 text-xs hover:bg-white/5">
        {labels.comparePlans}
      </a>
      {hasStripeCustomer && (
        <button
          type="button"
          onClick={openPortal}
          disabled={loading}
          className="rounded-lg bg-white px-3 py-2 text-xs font-medium text-black hover:bg-zinc-200 disabled:opacity-60"
        >
          {loading ? labels.opening : labels.manageBilling}
        </button>
      )}
      {error && <p className="basis-full text-xs text-red-300">{error}</p>}
    </div>
  );
}
