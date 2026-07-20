import assert from "node:assert/strict";
import {
  redactSensitiveContent,
  runPublishContentGate,
  runQualityGate,
} from "../lib/quality-gate";
import { getCapacity, getPlanEntitlements } from "../lib/entitlements";

// Fast, dependency-free coverage for the trust rules that protect the full
// webhook -> candidate -> draft -> publish path. Integration tests still own
// GitHub, database, Inngest, and Stripe behaviour.
const reviewCandidate = {
  title: "Remove legacy authentication endpoint",
  summary: "Moves customers to the new authentication endpoint and requires a migration.",
  sourceEvidenceIds: ["evidence-pr-1"],
  aiConfidence: "LOW" as const,
  requiresHumanReview: true,
  risks: ["Existing integrations may need migration"],
};

const candidateGate = runQualityGate(reviewCandidate);
assert.equal(candidateGate.canPublish, true);
assert.equal(candidateGate.requiresConfirmation, true);
assert.ok(candidateGate.confirmationReasons.some((reason) => reason.includes("置信度低")));
assert.ok(candidateGate.confirmationReasons.some((reason) => reason.includes("Breaking Change")));

const missingEvidenceGate = runQualityGate({
  title: "Improve onboarding",
  summary: "Clarifies the first-time setup steps for new customers.",
  aiConfidence: "HIGH" as const,
  sourceEvidenceIds: [],
});
assert.equal(missingEvidenceGate.canPublish, false);
assert.ok(missingEvidenceGate.errors.some((error) => error.includes("证据链")));

const leakedSecret = "Set apiKey=super-secret-value-123456789 before deploying.";
assert.equal(runPublishContentGate(leakedSecret).canPublish, false);
assert.match(redactSensitiveContent(leakedSecret), /\[REDACTED\]/);
assert.equal(
  runPublishContentGate("Improved access token management in workspace settings.").canPublish,
  true,
);

const freePlan = getPlanEntitlements("FREE");
assert.equal(freePlan.projectLimit, 1);
assert.equal(freePlan.hasRss, false);
assert.equal(getCapacity(1, freePlan.projectLimit).isAtLimit, true);

const proPlan = getPlanEntitlements("PRO");
assert.equal(proPlan.projectLimit, 5);
assert.equal(proPlan.memberLimit, 3);
assert.equal(getCapacity(2, proPlan.projectLimit).remaining, 3);

console.log("Core trust and entitlement checks passed.");
