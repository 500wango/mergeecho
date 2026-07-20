'use client'

import { useEffect } from "react";
import Link from "next/link";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Keep diagnostic details in browser/server logs without exposing an error message to visitors.
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950 px-6 text-white" data-testid="error-page">
      <div className="max-w-md text-center">
        <div className="text-xs uppercase tracking-[2px] text-amber-300">Temporary problem</div>
        <h1 className="mt-3 text-4xl font-semibold tracking-tighter">We couldn&apos;t load this page</h1>
        <p className="mt-4 text-white/60">Please try again. If this keeps happening, return home and try the action once more.</p>
        {error.digest ? <p className="mt-3 font-mono text-xs text-white/35">Reference: {error.digest}</p> : null}
        <div className="mt-7 flex justify-center gap-3">
          <button onClick={() => reset()} className="rounded-xl bg-white px-5 py-2.5 text-sm font-medium text-black hover:bg-zinc-200">
            Try again
          </button>
          <Link href="/" className="rounded-xl border border-white/20 px-5 py-2.5 text-sm hover:bg-white/5">Go home</Link>
        </div>
      </div>
    </div>
  );
}
