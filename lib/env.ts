import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  AUTH_URL: z.string().url().optional(),
  AUTH_SECRET: z.string().min(1).optional(),
  AUTH_GITHUB_ID: z.string().min(1).optional(),
  AUTH_GITHUB_SECRET: z.string().min(1).optional(),
  GITHUB_APP_ID: z.string().min(1).optional(),
  GITHUB_APP_SLUG: z.string().min(1).optional(),
  GITHUB_APP_PRIVATE_KEY: z.string().min(1).optional(),
  GITHUB_WEBHOOK_SECRET: z.string().min(1).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  DEEPSEEK_API_KEY: z.string().min(1).optional(),
  DEFAULT_AI_MODEL: z.string().min(1).optional(),
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  INNGEST_EVENT_KEY: z.string().min(1).optional(),
  INNGEST_SIGNING_KEY: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(3).optional(),
  SENTRY_DSN: z.string().min(1).optional(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().min(1).optional(),
  SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).optional(),
  MERGEECHO_ADMIN_EMAILS: z.string().optional(),
  STRIPE_STARTER_MONTHLY: z.string().optional(),
  STRIPE_STARTER_YEARLY: z.string().optional(),
  STRIPE_PRO_MONTHLY: z.string().optional(),
  STRIPE_PRO_YEARLY: z.string().optional(),
  STRIPE_TEAM_MONTHLY: z.string().optional(),
  STRIPE_TEAM_YEARLY: z.string().optional(),
});

const productionEnvSchema = envSchema.extend({
  NEXT_PUBLIC_APP_URL: z.string().url(),
  AUTH_URL: z.string().url(),
  AUTH_SECRET: z.string().min(1),
  AUTH_GITHUB_ID: z.string().min(1),
  AUTH_GITHUB_SECRET: z.string().min(1),
  GITHUB_APP_ID: z.string().min(1),
  GITHUB_APP_SLUG: z.string().min(1),
  GITHUB_APP_PRIVATE_KEY: z.string().min(1),
  GITHUB_WEBHOOK_SECRET: z.string().min(1),
  STRIPE_SECRET_KEY: z.string().min(1),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().min(1),
  STRIPE_WEBHOOK_SECRET: z.string().min(1),
  STRIPE_STARTER_MONTHLY: z.string().min(1),
  STRIPE_STARTER_YEARLY: z.string().min(1),
  STRIPE_PRO_MONTHLY: z.string().min(1),
  STRIPE_PRO_YEARLY: z.string().min(1),
  STRIPE_TEAM_MONTHLY: z.string().min(1),
  STRIPE_TEAM_YEARLY: z.string().min(1),
  INNGEST_EVENT_KEY: z.string().min(1),
  INNGEST_SIGNING_KEY: z.string().min(1),
  RESEND_API_KEY: z.string().min(1),
  EMAIL_FROM: z.string().min(3),
  SENTRY_DSN: z.string().url(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().url(),
}).superRefine((value, context) => {
  if (!value.OPENAI_API_KEY && !value.DEEPSEEK_API_KEY) {
    context.addIssue({
      code: "custom",
      path: ["OPENAI_API_KEY"],
      message: "Configure OPENAI_API_KEY or DEEPSEEK_API_KEY in production",
    });
  }
});

export const env = envSchema.safeParse(process.env).data;

export function validateEnv(environment: NodeJS.ProcessEnv = process.env, nodeEnv = environment.NODE_ENV) {
  const schema = nodeEnv === "production" ? productionEnvSchema : envSchema;
  const result = schema.safeParse(environment);

  if (!result.success) {
    const message = `Invalid environment configuration: ${result.error.issues
      .map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
      .join("; ")}`;
    if (nodeEnv === "production") throw new Error(message);
    console.warn(message);
  }

  return result.success ? result.data : undefined;
}
