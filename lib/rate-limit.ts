import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getRateLimitWindow } from "@/lib/rate-limit-utils";

export { getClientIP, getRateLimitWindow } from "@/lib/rate-limit-utils";

interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

let lastCleanupAt = 0;

export async function rateLimit(
  key: string,
  options: RateLimitOptions = { limit: 60, windowMs: 60 * 1000 },
) {
  if (!Number.isInteger(options.limit) || options.limit <= 0) {
    throw new Error("Rate limit must be a positive integer");
  }

  const now = Date.now();
  const keyHash = createHash("sha256").update(key).digest("hex");
  const { windowStart, expiresAt } = getRateLimitWindow(now, options.windowMs);

  // Cleanup is housekeeping only. Admission always uses the atomic upsert.
  if (now - lastCleanupAt > 5 * 60 * 1000) {
    lastCleanupAt = now;
    await prisma.rateLimitBucket.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
  }

  const bucket = await prisma.rateLimitBucket.upsert({
    where: { keyHash_windowStart: { keyHash, windowStart } },
    create: { keyHash, windowStart, expiresAt, requestCount: 1 },
    update: { requestCount: { increment: 1 }, expiresAt },
    select: { requestCount: true },
  });

  return {
    success: bucket.requestCount <= options.limit,
    remaining: Math.max(options.limit - bucket.requestCount, 0),
    resetAt: expiresAt,
  };
}
