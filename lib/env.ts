import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  AUTH_SECRET: z.string().min(1).optional(), // Required in runtime, optional for build
  AUTH_GITHUB_ID: z.string().min(1).optional(),
  AUTH_GITHUB_SECRET: z.string().min(1).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  DEEPSEEK_API_KEY: z.string().min(1).optional(),
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  // Sentry for full error monitoring (prod)
  SENTRY_DSN: z.string().min(1).optional(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().min(1).optional(),
  MERGEECHO_ADMIN_EMAILS: z.string().optional(),
  // Individual Stripe price IDs (use live values in production)
  STRIPE_STARTER_MONTHLY: z.string().optional(),
  STRIPE_STARTER_YEARLY: z.string().optional(),
  STRIPE_PRO_MONTHLY: z.string().optional(),
  STRIPE_PRO_YEARLY: z.string().optional(),
  STRIPE_TEAM_MONTHLY: z.string().optional(),
  STRIPE_TEAM_YEARLY: z.string().optional(),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.warn("Environment validation warnings:", result.error.format());
}

// For build-time, don't throw; runtime will validate strictly if needed
export const env = result.success ? result.data : undefined;

// Call in layout for runtime validation
export function validateEnv() {
  const strict = envSchema.safeParse(process.env);
  if (!strict.success) {
    console.error("Missing required environment variables:", strict.error.format());
    // In production you may want to throw
  }
  return strict.success ? strict.data : undefined;
}
