import { prisma } from "@/lib/prisma";

type SubscriptionUsage = {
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
  next.setMonth(next.getMonth() + 1);
  return next;
}

function currentCycleStart(start: Date, now: Date) {
  let cycleStart = new Date(start);
  while (addMonth(cycleStart) <= now) {
    cycleStart = addMonth(cycleStart);
  }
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

/**
 * Resets an expired monthly cycle and reserves exactly one generation. The
 * conditional update keeps concurrent webhook jobs from exceeding a plan's
 * allowance.
 */
export async function reserveAIGeneration(subscription: SubscriptionUsage) {
  let activeSubscription = subscription;
  let usage = getUsageStatus(activeSubscription);

  if (usage.shouldReset) {
    const reset = await prisma.subscription.updateMany({
      where: {
        id: activeSubscription.id,
        billingCycleStart: activeSubscription.billingCycleStart,
      },
      data: {
        billingCycleStart: usage.cycleStart,
        aiGenerationsUsed: 0,
      },
    });

    if (reset.count === 0) {
      const refreshed = await prisma.subscription.findUnique({ where: { id: activeSubscription.id } });
      if (!refreshed) throw new Error("Subscription not found");
      activeSubscription = refreshed;
      usage = getUsageStatus(activeSubscription);
    } else {
      activeSubscription = {
        ...activeSubscription,
        billingCycleStart: usage.cycleStart,
        aiGenerationsUsed: 0,
      };
      usage = getUsageStatus(activeSubscription);
    }
  }

  const reservation = await prisma.subscription.updateMany({
    where: {
      id: activeSubscription.id,
      aiGenerationsUsed: { lt: activeSubscription.aiGenerationsLimit },
    },
    data: { aiGenerationsUsed: { increment: 1 } },
  });

  return {
    success: reservation.count === 1,
    usage: {
      ...usage,
      used: reservation.count === 1 ? usage.used + 1 : usage.used,
      remaining: reservation.count === 1 ? Math.max(usage.remaining - 1, 0) : usage.remaining,
      percentage: activeSubscription.aiGenerationsLimit > 0
        ? Math.min(((reservation.count === 1 ? usage.used + 1 : usage.used) / activeSubscription.aiGenerationsLimit) * 100, 100)
        : 100,
    },
  };
}

export async function releaseAIGeneration(subscriptionId: string) {
  await prisma.subscription.updateMany({
    where: { id: subscriptionId, aiGenerationsUsed: { gt: 0 } },
    data: { aiGenerationsUsed: { decrement: 1 } },
  });
}
