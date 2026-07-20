/**
 * Simple in-memory rate limiter (for demo / small scale)
 * In production, use Upstash Redis, Vercel KV, or similar for distributed rate limiting.
 */

const requests = new Map<string, { count: number; resetTime: number }>();

interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

export function rateLimit(key: string, options: RateLimitOptions = { limit: 60, windowMs: 60 * 1000 }) {
  const now = Date.now();
  const record = requests.get(key);

  if (!record || now > record.resetTime) {
    requests.set(key, { count: 1, resetTime: now + options.windowMs });
    return { success: true, remaining: options.limit - 1 };
  }

  if (record.count >= options.limit) {
    return { success: false, remaining: 0 };
  }

  record.count++;
  return { success: true, remaining: options.limit - record.count };
}

// Helper to get client IP (best effort)
export function getClientIP(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return 'unknown';
}
