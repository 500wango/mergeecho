import Stripe from "stripe";
import { PLAN_ENTITLEMENTS } from "@/lib/entitlements";

function getStripeSecretKey() {
  const configuredKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (configuredKey) return configuredKey;
  if (process.env.NODE_ENV === "production") {
    throw new Error("STRIPE_SECRET_KEY is required in production");
  }
  return "sk_test_placeholder";
}

const secretKey = getStripeSecretKey();
export const stripe = new Stripe(secretKey, {
  apiVersion: "2026-06-24.dahlia",
});

export const isStripeLiveMode = () => secretKey.startsWith("sk_live_");

// Basic price IDs (configure in Stripe dashboard)
export const PLANS = {
  STARTER: {
    monthly: process.env.STRIPE_STARTER_MONTHLY || "price_starter_monthly",
    yearly: process.env.STRIPE_STARTER_YEARLY || "price_starter_yearly",
  },
  PRO: {
    monthly: process.env.STRIPE_PRO_MONTHLY || "price_pro_monthly",
    yearly: process.env.STRIPE_PRO_YEARLY || "price_pro_yearly",
  },
  TEAM: {
    monthly: process.env.STRIPE_TEAM_MONTHLY || "price_team_monthly",
    yearly: process.env.STRIPE_TEAM_YEARLY || "price_team_yearly",
  },
};

export const FREE_AI_LIMIT = PLAN_ENTITLEMENTS.FREE.aiGenerationLimit;

export const PLAN_LIMITS = {
  STARTER: PLAN_ENTITLEMENTS.STARTER.aiGenerationLimit,
  PRO: PLAN_ENTITLEMENTS.PRO.aiGenerationLimit,
  TEAM: PLAN_ENTITLEMENTS.TEAM.aiGenerationLimit,
} as const;

export type PaidPlan = keyof typeof PLAN_LIMITS;

export type BillingInterval = "monthly" | "yearly";

export function planFromPriceId(priceId: string): PaidPlan | null {
  for (const [plan, intervals] of Object.entries(PLANS) as Array<[PaidPlan, { monthly: string; yearly: string }]>) {
    if (intervals.monthly === priceId || intervals.yearly === priceId) return plan;
  }
  return null;
}

export function priceForPlan(plan: PaidPlan, interval: BillingInterval) {
  return PLANS[plan][interval];
}

export function isConfiguredPriceId(priceId: string) {
  const placeholders = [
    "price_starter_monthly",
    "price_starter_yearly",
    "price_pro_monthly",
    "price_pro_yearly",
    "price_team_monthly",
    "price_team_yearly",
  ];
  return !placeholders.includes(priceId) && priceId.length > 0;
}
