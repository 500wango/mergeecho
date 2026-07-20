/**
 * Monitoring & Alerting with Sentry (Sprint 5.12)
 */
import * as Sentry from "@sentry/nextjs";

export function logEvent(name: string, data?: Record<string, unknown>) {
  console.log(`[MONITOR] ${name}`, data || '');
  Sentry.addBreadcrumb({
    category: "custom",
    message: name,
    data,
    level: "info",
  });
}

export function captureError(error: Error, context?: Record<string, unknown>) {
  console.error('[MONITOR ERROR]', error.message, context || '');
  Sentry.captureException(error, { extra: context });
}

export function trackAIUsage(projectId: string, tokens: number, cost: number) {
  logEvent('ai_usage', { projectId, tokens, cost });
  Sentry.setContext("ai", { projectId, tokens, cost });
}
