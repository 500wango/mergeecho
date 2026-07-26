import { prisma } from "@/lib/prisma";
import { getUsageStatus, type SubscriptionUsage } from "@/lib/billing-usage";

export { getUsageStatus, type UsageStatus } from "@/lib/billing-usage";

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
