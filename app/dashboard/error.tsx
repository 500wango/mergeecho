'use client'

import { useEffect } from "react";
import Link from "next/link";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen bg-zinc-950 px-6 py-20 text-white">
      <div className="max-w-xl mx-auto rounded-3xl border border-white/10 bg-zinc-900 p-8">
        <div className="text-xs uppercase tracking-[2px] text-amber-300">Workspace unavailable</div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tighter">Your dashboard couldn&apos;t load</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/60">No changes were made. Check your connection and try again.</p>
        {error.digest ? <p className="mt-3 font-mono text-xs text-white/35">Reference: {error.digest}</p> : null}
        <div className="mt-7 flex flex-wrap gap-3">
          <button onClick={() => reset()} className="rounded-xl bg-white px-5 py-2.5 text-sm font-medium text-black hover:bg-zinc-200">Try again</button>
          <Link href="/" className="rounded-xl border border-white/20 px-5 py-2.5 text-sm hover:bg-white/5">Go home</Link>
        </div>
      </div>
    </div>
  );
}
