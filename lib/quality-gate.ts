import type { ChangeCandidate } from "../app/generated/prisma/client";

// Values that should never appear in AI context or a public changelog. These
// patterns deliberately look for a value, rather than blocking ordinary copy
// such as "improved token management" or "updated password settings".
const SENSITIVE_VALUE_PATTERNS = [
  /-----BEGIN(?: [A-Z]+)? PRIVATE KEY-----[\s\S]*?-----END(?: [A-Z]+)? PRIVATE KEY-----/gi,
  /\b(?:gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/gi,
  /\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b/gi,
  /\bxox[baprs]-[A-Za-z0-9-]{16,}\b/gi,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  /(?:api[_-]?key|secret|token|password|private[_-]?key|auth[_-]?token|access[_-]?token|client[_-]?secret)\s*[:=]\s*["']?[^\s"',;]{8,}/gi,
  /https?:\/\/[^/\s:@]+:[^@\s]+@/gi,
  // Kept above 48 characters so normal Git SHAs remain valid release-note text.
  /\b[A-Za-z0-9_-]{48,}\b/g,
];

function hasSensitiveValue(value: string) {
  return SENSITIVE_VALUE_PATTERNS.some((pattern) => new RegExp(pattern.source, pattern.flags).test(value));
}

/**
 * Redacts credential-shaped values before an untrusted PR is sent to an LLM.
 * This is defense in depth, not a replacement for GitHub App least privilege.
 */
export function redactSensitiveContent(value: string | null | undefined) {
  return SENSITIVE_VALUE_PATTERNS.reduce(
    (redacted, pattern) => redacted.replace(new RegExp(pattern.source, pattern.flags), "[REDACTED]"),
    value || "",
  );
}

// Breaking change indicators
const BREAKING_KEYWORDS = [
  "breaking",
  "breaking change",
  "remove",
  "removed",
  "deprecated",
  "deprecate",
  "migration required",
  "incompatible",
  "no longer",
  "dropped support",
];

// Overly marketing language
const MARKETING_WORDS = [
  "revolutionary", "game-changing", "best ever", "mind-blowing", 
  "unbelievable", "magical", "perfect", "ultimate"
];

// Internal jargon
const INTERNAL_JARGON = [
  "refactor", "cleanup", "chore", "internal", "dev only", 
  "tech debt", "wip", "work in progress", "ci", "build"
];

export interface QualityCheckResult {
  hasEvidence: boolean;
  hasClaimEvidence: boolean;
  lowConfidence: boolean;
  isBreaking: boolean;
  hasSensitive: boolean;
  overMarketing: boolean;
  internalJargon: boolean;
  requiresConfirmation: boolean;
  confirmationReasons: string[];
  errors: string[];
  warnings: string[];
  canPublish: boolean;
}

export type ReleaseContext = {
  releaseStage?: string | null;
  availabilityNote?: string | null;
  releaseLimitations?: string | null;
};

type ClaimEvidence = { text: string; evidenceIds: string[] };

function getClaimEvidence(value: unknown): ClaimEvidence[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((claim) => {
    if (!claim || typeof claim !== "object" || Array.isArray(claim)) return [];
    const record = claim as Record<string, unknown>;
    const text = typeof record.text === "string" ? record.text.trim() : "";
    const evidenceIds = Array.isArray(record.evidenceIds)
      ? [...new Set(record.evidenceIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0))]
      : [];
    return text && evidenceIds.length > 0 ? [{ text, evidenceIds }] : [];
  });
}

export function runPublishContentGate(markdown: string): Pick<QualityCheckResult, "hasSensitive" | "errors" | "warnings" | "canPublish"> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const normalized = markdown.trim();

  if (!normalized) {
    errors.push("发布内容不能为空");
  }

  if (hasSensitiveValue(normalized)) {
    errors.push("检测到敏感信息（API key / token / secret 等），禁止发布");
  }

  if (normalized.length < 20) {
    warnings.push("发布内容过短，建议补充用户可见影响说明");
  }

  return {
    hasSensitive: errors.length > 0,
    errors,
    warnings,
    canPublish: errors.length === 0,
  };
}

export function runQualityGate(candidate: Partial<ChangeCandidate>, releaseContext: ReleaseContext = {}): QualityCheckResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const confirmationReasons: string[] = [];

  const evidenceIds = Array.isArray(candidate.sourceEvidenceIds) ? candidate.sourceEvidenceIds : [];
  const hasEvidence = evidenceIds.length > 0;

  if (!hasEvidence) {
    errors.push("缺少证据链：此变更没有关联的 PR / commit / diff 证据");
  }

  const claimEvidence = getClaimEvidence(candidate.claimEvidence);
  const hasClaimEvidence = claimEvidence.length > 0;
  // `null` represents older candidates created before the claim-level mapping
  // existed. They remain publishable only after an explicit human review; new
  // candidates persist an array and are blocked when that array is empty.
  if (!hasClaimEvidence) {
    if (Array.isArray(candidate.claimEvidence)) {
      errors.push("缺少逐项证据：候选中的具体表述没有关联到来源证据");
    } else {
      const reason = "此历史候选没有逐项证据映射：发布前需要人工确认每项表述";
      warnings.push(reason);
      confirmationReasons.push(reason);
    }
  }

  const lowConfidence = candidate.aiConfidence === "LOW";
  if (lowConfidence) {
    const reason = "AI 置信度低：发布前需要人工确认";
    warnings.push(reason);
    confirmationReasons.push(reason);
  }

  if (candidate.requiresHumanReview) {
    const reason = "AI 标记为需要人工审核";
    warnings.push(reason);
    confirmationReasons.push(reason);
  }

  const releaseStage = releaseContext.releaseStage?.trim();
  if (releaseStage && releaseStage !== "general_availability") {
    const reason = `当前发布阶段为 ${releaseStage}：请确认候选未夸大可用范围`;
    warnings.push(reason);
    confirmationReasons.push(reason);
  }
  if (releaseContext.availabilityNote?.trim()) {
    const reason = "项目设置包含可用范围说明：请确认发布内容准确反映目标用户或地区";
    warnings.push(reason);
    confirmationReasons.push(reason);
  }
  if (releaseContext.releaseLimitations?.trim()) {
    const reason = "项目设置包含限制或迁移说明：请在发布前确认这些信息已被妥善处理";
    warnings.push(reason);
    confirmationReasons.push(reason);
  }

  const text = `${candidate.title || ""} ${candidate.summary || ""}`.toLowerCase();
  const isBreaking = BREAKING_KEYWORDS.some(kw => text.includes(kw));
  if (isBreaking) {
    const reason = text.includes("migration")
      ? "疑似 Breaking Change：请确认迁移说明准确且完整"
      : "疑似 Breaking Change：请确认是否需要迁移说明";
    warnings.push(reason);
    confirmationReasons.push(reason);
  }

  const hasSensitive = hasSensitiveValue(text);
  if (hasSensitive) {
    errors.push("检测到敏感信息（API key / token / secret 等），禁止发布");
  }

  const overMarketing = MARKETING_WORDS.some(w => text.includes(w));
  if (overMarketing) {
    warnings.push("措辞可能过度营销，建议更中性描述");
  }

  const internalJargon = INTERNAL_JARGON.some(w => text.includes(w));
  if (internalJargon) {
    warnings.push("包含内部术语，建议面向用户重新表述");
  }

  // Additional: check for very short or vague content
  if ((candidate.summary || "").length < 20) {
    warnings.push("摘要过短，建议补充更多用户可见影响说明");
  }

  const risks = Array.isArray(candidate.risks)
    ? candidate.risks.filter((risk): risk is string => typeof risk === "string" && risk.trim().length > 0)
    : [];
  if (risks.length > 0) {
    const reason = `AI 标记的风险：${risks.slice(0, 3).join("；")}`;
    warnings.push(reason);
    confirmationReasons.push(reason);
  }

  const canPublish = errors.length === 0;

  return {
    hasEvidence,
    hasClaimEvidence,
    lowConfidence,
    isBreaking,
    hasSensitive,
    overMarketing,
    internalJargon,
    requiresConfirmation: confirmationReasons.length > 0,
    confirmationReasons: [...new Set(confirmationReasons)],
    errors,
    warnings,
    canPublish,
  };
}

export function getQualityGateSummary(result: QualityCheckResult): string {
  if (result.errors.length > 0) return "❌ 阻断发布";
  if (result.warnings.length > 0) return "⚠️ 有警告";
  return "✅ 通过";
}
