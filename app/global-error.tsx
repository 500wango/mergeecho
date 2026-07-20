'use client'

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#09090b", color: "#fff", fontFamily: "Arial, sans-serif" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px", textAlign: "center" }}>
          <div style={{ maxWidth: "460px" }}>
            <p style={{ color: "#fcd34d", fontSize: "12px", letterSpacing: "0.12em", textTransform: "uppercase" }}>Temporary problem</p>
            <h1 style={{ margin: "12px 0", fontSize: "36px" }}>MergeEcho couldn&apos;t start this page</h1>
            <p style={{ color: "#a1a1aa", lineHeight: 1.5 }}>Please try again. If the problem persists, return to the MergeEcho home page.</p>
            {error.digest ? <p style={{ color: "#71717a", fontFamily: "monospace", fontSize: "12px" }}>Reference: {error.digest}</p> : null}
            <div style={{ display: "flex", justifyContent: "center", gap: "12px", marginTop: "24px" }}>
              <button onClick={() => reset()} style={{ border: 0, borderRadius: "10px", cursor: "pointer", padding: "10px 16px" }}>Try again</button>
              <Link href="/" style={{ border: "1px solid #3f3f46", borderRadius: "10px", color: "#fff", padding: "10px 16px", textDecoration: "none" }}>Go home</Link>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
