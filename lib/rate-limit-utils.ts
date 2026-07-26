export function getRateLimitWindow(now: number, windowMs: number) {
  if (!Number.isFinite(windowMs) || windowMs <= 0) throw new Error("Rate limit window must be positive");
  const windowStartMs = Math.floor(now / windowMs) * windowMs;
  return {
    windowStart: new Date(windowStartMs),
    expiresAt: new Date(windowStartMs + windowMs),
  };
}

export function getClientIP(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded.split(",").map((hop) => hop.trim()).filter(Boolean);
    const trustedHop = hops.at(-1);
    if (trustedHop) return trustedHop.slice(0, 128);
  }
  return (req.headers.get("x-real-ip") || "unknown").trim().slice(0, 128);
}
