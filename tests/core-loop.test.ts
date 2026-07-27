import assert from "node:assert/strict";
import {
  redactSensitiveContent,
  runPublishContentGate,
  runQualityGate,
} from "../lib/quality-gate";
import { getCapacity, getPlanEntitlements } from "../lib/entitlements";
import { getInitialBackfillLimit } from "../lib/initial-backfill";
import { appendCandidateToReleaseDraft, buildReleaseDraftMarkdown } from "../lib/release-draft";

// Fast, dependency-free coverage for the trust rules that protect the full
// webhook -> candidate -> draft -> publish path. Integration tests still own
// GitHub, database, Inngest, and Stripe behaviour.
const reviewCandidate = {
  title: "Remove legacy authentication endpoint",
  summary: "Moves customers to the new authentication endpoint and requires a migration.",
  sourceEvidenceIds: ["evidence-pr-1"],
  claimEvidence: [{
    text: "Moves customers to the new authentication endpoint.",
    evidenceIds: ["evidence-pr-1"],
  }],
  aiConfidence: "LOW" as const,
  requiresHumanReview: true,
  risks: ["Existing integrations may need migration"],
};

const candidateGate = runQualityGate(reviewCandidate);
assert.equal(candidateGate.canPublish, true);
assert.equal(candidateGate.hasClaimEvidence, true);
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

const missingClaimEvidenceGate = runQualityGate({
  title: "Improve onboarding",
  summary: "Clarifies the first-time setup steps for new customers.",
  aiConfidence: "HIGH" as const,
  sourceEvidenceIds: ["evidence-pr-1"],
  claimEvidence: [],
});
assert.equal(missingClaimEvidenceGate.canPublish, false);
assert.ok(missingClaimEvidenceGate.errors.some((error) => error.includes("逐项证据")));

const limitedReleaseGate = runQualityGate(reviewCandidate, {
  releaseStage: "beta",
  releaseLimitations: "Existing workspaces need a one-time migration.",
});
assert.equal(limitedReleaseGate.canPublish, true);
assert.equal(limitedReleaseGate.requiresConfirmation, true);
assert.ok(limitedReleaseGate.confirmationReasons.some((reason) => reason.includes("发布阶段")));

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

assert.equal(getInitialBackfillLimit(), 10);
assert.equal(getInitialBackfillLimit(25), 10);
assert.equal(getInitialBackfillLimit(5), 5);
assert.equal(getInitialBackfillLimit(0), 0);
assert.equal(getInitialBackfillLimit(-1), 0);

const releaseDraft = buildReleaseDraftMarkdown([
  { title: "Add team workspaces", summary: "Teams can now manage projects in a shared workspace." },
  { title: "Fix invite expiry", summary: "Invitations now remain valid for the full configured period." },
]);
assert.match(releaseDraft, /^# What's new/m);
assert.match(releaseDraft, /### Add team workspaces/);
assert.match(releaseDraft, /### Fix invite expiry/);
assert.match(
  appendCandidateToReleaseDraft(releaseDraft, { title: "Improve search", summary: "Search results return faster." }),
  /### Improve search/,
);

console.log("Core trust and entitlement checks passed.");
