import assert from "node:assert/strict";
import test from "node:test";
import { getUsageStatus } from "../../lib/billing-usage";
import { validateEnv } from "../../lib/env";
import { getClientIP, getRateLimitWindow } from "../../lib/rate-limit-utils";
import { getRepositoryIgnoreReason, getRepositoryIgnoreRules } from "../../lib/repository-filters";
import { createSubscriptionToken, verifySubscriptionToken } from "../../lib/subscription-token";

const productionEnvironment: NodeJS.ProcessEnv = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://ci:ci@127.0.0.1:5432/mergeecho",
  NEXT_PUBLIC_APP_URL: "https://mergeecho.example",
  AUTH_URL: "https://mergeecho.example",
  AUTH_SECRET: "test-auth-secret",
  AUTH_GITHUB_ID: "github-oauth-id",
  AUTH_GITHUB_SECRET: "github-oauth-secret",
  GITHUB_APP_ID: "123",
  GITHUB_APP_SLUG: "mergeecho-test",
  GITHUB_APP_PRIVATE_KEY: "test-private-key",
  GITHUB_WEBHOOK_SECRET: "test-webhook-secret",
  DEEPSEEK_API_KEY: "test-ai-key",
  STRIPE_SECRET_KEY: "sk_test_ci",
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_ci",
  STRIPE_WEBHOOK_SECRET: "whsec_ci",
  STRIPE_STARTER_MONTHLY: "price_starter_monthly_ci",
  STRIPE_STARTER_YEARLY: "price_starter_yearly_ci",
  STRIPE_PRO_MONTHLY: "price_pro_monthly_ci",
  STRIPE_PRO_YEARLY: "price_pro_yearly_ci",
  STRIPE_TEAM_MONTHLY: "price_team_monthly_ci",
  STRIPE_TEAM_YEARLY: "price_team_yearly_ci",
  INNGEST_EVENT_KEY: "inngest-event-ci",
  INNGEST_SIGNING_KEY: "inngest-signing-ci",
  SENTRY_DSN: "https://public@example.ingest.sentry.io/1",
  NEXT_PUBLIC_SENTRY_DSN: "https://public@example.ingest.sentry.io/1",
  RESEND_API_KEY: "re_ci",
  EMAIL_FROM: "MergeEcho Updates <updates@example.com>",
};

test("production environment validation fails closed", () => {
  const missingAuthSecret = { ...productionEnvironment };
  delete missingAuthSecret.AUTH_SECRET;
  assert.throws(() => validateEnv(missingAuthSecret, "production"), /AUTH_SECRET/);
  assert.doesNotThrow(() => validateEnv(productionEnvironment, "production"));
});

test("production environment requires a real AI provider selection", () => {
  const missingAI = { ...productionEnvironment };
  delete missingAI.DEEPSEEK_API_KEY;
  assert.throws(() => validateEnv(missingAI, "production"), /OPENAI_API_KEY or DEEPSEEK_API_KEY/);
});

test("rate limit windows are stable and use the trusted proxy hop", () => {
  const window = getRateLimitWindow(Date.UTC(2026, 6, 26, 12, 0, 42), 60_000);
  assert.equal(window.windowStart.toISOString(), "2026-07-26T12:00:00.000Z");
  assert.equal(window.expiresAt.toISOString(), "2026-07-26T12:01:00.000Z");

  const request = new Request("https://mergeecho.example", {
    headers: { "x-forwarded-for": "198.51.100.14, 10.0.0.8" },
  });
  assert.equal(getClientIP(request), "10.0.0.8");
});

test("repository ignore rules match labels, authors, keywords, and all-file paths", () => {
  const rules = getRepositoryIgnoreRules({
    ignoredKeywords: ["chore:"],
    ignoredLabels: ["skip-changelog"],
    ignoredAuthors: ["release-bot"],
    ignoredPaths: ["docs/", "generated/*"],
  });
  assert.equal(getRepositoryIgnoreReason(rules, { labels: ["skip-changelog"] }), "PR has an ignored label");
  assert.equal(getRepositoryIgnoreReason(rules, { author: "Release-Bot" }), "PR author is ignored");
  assert.equal(getRepositoryIgnoreReason(rules, { title: "chore: refresh dependencies" }), "PR matches an ignore keyword");
  assert.equal(
    getRepositoryIgnoreReason(rules, { files: ["docs/setup.md", "generated/client.ts"] }),
    "All changed files match ignored paths",
  );
  assert.equal(getRepositoryIgnoreReason(rules, { files: ["docs/setup.md", "app/page.tsx"] }), null);
});

test("billing usage resets expired cycles and flags exhausted allowances", () => {
  const reset = getUsageStatus({
    id: "sub-1",
    aiGenerationsUsed: 19,
    aiGenerationsLimit: 20,
    billingCycleStart: new Date("2026-06-15T00:00:00.000Z"),
  }, new Date("2026-07-26T00:00:00.000Z"));
  assert.equal(reset.shouldReset, true);
  assert.equal(reset.used, 0);
  assert.equal(reset.remaining, 20);

  const exhausted = getUsageStatus({
    id: "sub-2",
    aiGenerationsUsed: 20,
    aiGenerationsLimit: 20,
    billingCycleStart: new Date("2026-07-15T00:00:00.000Z"),
  }, new Date("2026-07-26T00:00:00.000Z"));
  assert.equal(exhausted.level, "exhausted");
});

test("subscription links are purpose-bound and reject tampering", () => {
  const previousSecret = process.env.AUTH_SECRET;
  process.env.AUTH_SECRET = "unit-test-subscription-secret";
  try {
    const token = createSubscriptionToken("subscriber-1", "confirm");
    assert.equal(verifySubscriptionToken(token, "confirm"), "subscriber-1");
    assert.equal(verifySubscriptionToken(token, "unsubscribe"), null);
    assert.equal(verifySubscriptionToken(`${token}x`, "confirm"), null);
  } finally {
    if (previousSecret === undefined) delete process.env.AUTH_SECRET;
    else process.env.AUTH_SECRET = previousSecret;
  }
});
