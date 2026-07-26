export type RepositoryIgnoreRules = {
  ignoredKeywords: string[];
  ignoredLabels: string[];
  ignoredAuthors: string[];
  ignoredPaths: string[];
};

function stringList(value: unknown) {
  return Array.isArray(value)
    ? [...new Set(value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean))]
    : [];
}

export function getRepositoryIgnoreRules(value: unknown): RepositoryIgnoreRules {
  if (!value || typeof value !== "object") {
    return { ignoredKeywords: [], ignoredLabels: [], ignoredAuthors: [], ignoredPaths: [] };
  }

  const rules = value as Record<string, unknown>;
  return {
    ignoredKeywords: stringList(rules.ignoredKeywords),
    ignoredLabels: stringList(rules.ignoredLabels),
    ignoredAuthors: stringList(rules.ignoredAuthors),
    ignoredPaths: stringList(rules.ignoredPaths),
  };
}

type PullRequestFilterInput = {
  title?: string | null;
  body?: string | null;
  labels?: string[];
  author?: string | null;
  files?: string[];
};

function normalized(values: string[]) {
  return values.map((value) => value.trim().toLowerCase()).filter(Boolean);
}

function pathMatches(filename: string, rule: string) {
  const cleanFilename = filename.replace(/^\.\//, "").toLowerCase();
  const cleanRule = rule.replace(/^\.\//, "").replace(/^\//, "").toLowerCase();
  if (!cleanRule) return false;
  const prefix = cleanRule.endsWith("*") ? cleanRule.slice(0, -1) : cleanRule;
  return cleanFilename === prefix || cleanFilename.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`)
    || (cleanRule.endsWith("*") && cleanFilename.startsWith(prefix));
}

export function getRepositoryIgnoreReason(rules: RepositoryIgnoreRules, input: PullRequestFilterInput) {
  const labels = normalized(input.labels || []);
  const ignoredLabels = normalized(rules.ignoredLabels);
  if (ignoredLabels.some((label) => labels.includes(label))) {
    return "PR has an ignored label";
  }

  const author = input.author?.trim().toLowerCase();
  if (author && normalized(rules.ignoredAuthors).includes(author)) {
    return "PR author is ignored";
  }

  const searchableText = `${input.title || ""}\n${input.body || ""}`.toLowerCase();
  if (normalized(rules.ignoredKeywords).some((keyword) => searchableText.includes(keyword))) {
    return "PR matches an ignore keyword";
  }

  const files = input.files || [];
  if (files.length > 0 && rules.ignoredPaths.length > 0
    && files.every((filename) => rules.ignoredPaths.some((rule) => pathMatches(filename, rule)))) {
    return "All changed files match ignored paths";
  }

  return null;
}
