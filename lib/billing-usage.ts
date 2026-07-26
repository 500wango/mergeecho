export type SubscriptionUsage = {
  id: string;
  aiGenerationsUsed: number;
  aiGenerationsLimit: number;
  billingCycleStart: Date;
};

export type UsageStatus = {
  used: number;
  limit: number;
  remaining: number;
  percentage: number;
  cycleStart: Date;
  resetsAt: Date;
  shouldReset: boolean;
  level: "healthy" | "warning" | "exhausted";
};

function addMonth(date: Date) {
  const next = new Date(date);
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

function currentCycleStart(start: Date, now: Date) {
  let cycleStart = new Date(start);
  while (addMonth(cycleStart) <= now) cycleStart = addMonth(cycleStart);
  return cycleStart;
}

export function getUsageStatus(subscription: SubscriptionUsage, now = new Date()): UsageStatus {
  const cycleStart = currentCycleStart(subscription.billingCycleStart, now);
  const shouldReset = cycleStart.getTime() !== subscription.billingCycleStart.getTime();
  const used = shouldReset ? 0 : subscription.aiGenerationsUsed;
  const limit = subscription.aiGenerationsLimit;
  const percentage = limit > 0 ? Math.min((used / limit) * 100, 100) : 100;
  const remaining = Math.max(limit - used, 0);

  return {
    used,
    limit,
    remaining,
    percentage,
    cycleStart,
    resetsAt: addMonth(cycleStart),
    shouldReset,
    level: remaining === 0 ? "exhausted" : percentage >= 80 ? "warning" : "healthy",
  };
}
