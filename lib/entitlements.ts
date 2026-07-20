import type { WorkspacePlan } from "@/app/generated/prisma/client";

export type EntitlementPlan = "FREE" | "STARTER" | "PRO" | "TEAM";

export type PlanEntitlements = {
  projectLimit: number;
  memberLimit: number;
  aiGenerationLimit: number;
  hasRss: boolean;
  evidenceLevel: "basic" | "full";
  qualityGateLevel: "essential" | "full";
  watermark: boolean;
};

/**
 * The single source of truth for product packaging. Safety checks remain
 * available to every plan; paid tiers expand distribution and capacity.
 */
export const PLAN_ENTITLEMENTS: Record<EntitlementPlan, PlanEntitlements> = {
  FREE: {
    projectLimit: 1,
    memberLimit: 1,
    aiGenerationLimit: 5,
    hasRss: false,
    evidenceLevel: "basic",
    qualityGateLevel: "essential",
    watermark: true,
  },
  STARTER: {
    projectLimit: 1,
    memberLimit: 1,
    aiGenerationLimit: 20,
    hasRss: true,
    evidenceLevel: "basic",
    qualityGateLevel: "essential",
    watermark: false,
  },
  PRO: {
    projectLimit: 5,
    memberLimit: 3,
    aiGenerationLimit: 200,
    hasRss: true,
    evidenceLevel: "full",
    qualityGateLevel: "full",
    watermark: false,
  },
  TEAM: {
    projectLimit: 15,
    memberLimit: 10,
    aiGenerationLimit: 600,
    hasRss: true,
    evidenceLevel: "full",
    qualityGateLevel: "full",
    watermark: false,
  },
};

export function getPlanEntitlements(plan: WorkspacePlan | EntitlementPlan | null | undefined) {
  return PLAN_ENTITLEMENTS[plan || "FREE"];
}

export function getCapacity(used: number, limit: number) {
  const safeUsed = Math.max(used, 0);
  return {
    used: safeUsed,
    limit,
    remaining: Math.max(limit - safeUsed, 0),
    isAtLimit: safeUsed >= limit,
  };
}
