export const RELEASE_NOTES_TONES = ["professional", "friendly", "technical", "plain"] as const;
export const RELEASE_NOTES_AUDIENCES = ["customer", "developer", "internal"] as const;

export type ReleaseNotesTone = (typeof RELEASE_NOTES_TONES)[number];
export type ReleaseNotesAudience = (typeof RELEASE_NOTES_AUDIENCES)[number];

export type ReleaseNotesOptions = {
  tone?: ReleaseNotesTone;
  audience?: ReleaseNotesAudience;
  includeAttribution?: boolean;
  title?: string;
};

type CommitGroupKey =
  | "features"
  | "fixes"
  | "improvements"
  | "changes"
  | "documentation"
  | "maintenance"
  | "tests"
  | "reverted";

type CommitGroup = {
  key: CommitGroupKey;
  heading: string;
  items: string[];
};

const MAX_INPUT_LENGTH = 8_000;
const MAX_OUTPUT_LENGTH = 3_800;
const MAX_ITEMS_PER_GROUP = 12;

const conventionalCommitPattern = /^(feat|fix|perf|refactor|docs|build|ci|chore|test|style|revert)(?:\(([^)]+)\))?(!)?:\s*(.+)$/i;

const conventionalCommitGroups: Record<string, Omit<CommitGroup, "items">> = {
  feat: { key: "features", heading: "New features" },
  fix: { key: "fixes", heading: "Fixed" },
  perf: { key: "improvements", heading: "Improved" },
  refactor: { key: "changes", heading: "Changed" },
  style: { key: "changes", heading: "Changed" },
  docs: { key: "documentation", heading: "Documentation" },
  build: { key: "maintenance", heading: "Maintenance" },
  ci: { key: "maintenance", heading: "Maintenance" },
  chore: { key: "maintenance", heading: "Maintenance" },
  test: { key: "tests", heading: "Tests" },
  revert: { key: "reverted", heading: "Reverted" },
};

const invisibleForCustomers = new Set<CommitGroupKey>(["maintenance", "tests"]);

function trimAndLimit(value: string, length: number): string {
  const normalized = value.replace(/\r\n?/g, "\n").trim();
  return normalized.length > length ? normalized.slice(0, length).trimEnd() : normalized;
}

function cleanItem(value: string): string | null {
  const withoutPrefix = value
    .replace(/^\s*(?:[-*•]|\d+[.)]|\[[ xX]\])\s+/, "")
    .replace(/^#{1,6}\s+/, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!withoutPrefix) return null;
  if (/^(?:closes|fixes|resolves|references)\s+#?\d+/i.test(withoutPrefix)) return null;
  if (/^(?:co-authored-by|signed-off-by):/i.test(withoutPrefix)) return null;

  return withoutPrefix.slice(0, 320);
}

function getFirstUsefulLine(input: string): string | null {
  for (const line of input.split("\n")) {
    const item = cleanItem(line);
    if (!item) continue;
    if (conventionalCommitPattern.test(item)) {
      const match = item.match(conventionalCommitPattern);
      return match ? cleanItem(match[4]) : item;
    }
    return item;
  }

  return null;
}

function parseConventionalCommits(input: string): CommitGroup[] {
  const groups = new Map<CommitGroupKey, CommitGroup>();

  for (const line of input.split("\n")) {
    const candidate = cleanItem(line);
    if (!candidate) continue;

    const match = candidate.match(conventionalCommitPattern);
    if (!match) continue;

    const [, type, scope, breaking, subject] = match;
    const template = conventionalCommitGroups[type.toLowerCase()];
    if (!template) continue;

    const item = `${breaking ? "Breaking: " : ""}${scope ? `${scope}: ` : ""}${subject.trim()}`;
    const existing = groups.get(template.key) ?? { ...template, items: [] };

    if (!existing.items.includes(item) && existing.items.length < MAX_ITEMS_PER_GROUP) {
      existing.items.push(item);
    }
    groups.set(template.key, existing);
  }

  return [...groups.values()];
}

function extractBulletItems(input: string): string[] {
  const lines = input.split("\n");
  const bullets = lines
    .filter((line) => /^\s*(?:[-*•]|\d+[.)]|\[[ xX]\])\s+/.test(line))
    .map(cleanItem)
    .filter((item): item is string => Boolean(item));

  if (bullets.length) return [...new Set(bullets)].slice(0, MAX_ITEMS_PER_GROUP);

  const title = getFirstUsefulLine(input);
  if (!title) return [];

  const shortDescription = lines
    .slice(1)
    .map(cleanItem)
    .filter((item): item is string => Boolean(item))
    .filter((item) => item !== title)
    .slice(0, 3);

  return [...new Set([title, ...shortDescription])].slice(0, MAX_ITEMS_PER_GROUP);
}

function getHeading(tone: ReleaseNotesTone, audience: ReleaseNotesAudience): string {
  if (audience === "developer") return "Developer updates";
  if (audience === "internal") return "Release summary";
  if (tone === "technical") return "Changes";
  if (tone === "friendly") return "What’s new";
  if (tone === "plain") return "Updates";
  return "What’s new";
}

function formatOutput(output: string): string {
  if (output.length <= MAX_OUTPUT_LENGTH) return output;

  return `${output.slice(0, MAX_OUTPUT_LENGTH).trimEnd()}\n\n- Additional changes omitted for this free preview.`;
}

/**
 * Produces deterministic, local release notes from PR text or conventional commits.
 * No input is persisted or sent to an external AI provider by this free-tool path.
 */
export function generateReleaseNotes(input: string, options: ReleaseNotesOptions = {}): string {
  const source = trimAndLimit(input, MAX_INPUT_LENGTH);
  const tone = options.tone ?? "professional";
  const audience = options.audience ?? "customer";
  const includeAttribution = options.includeAttribution ?? true;
  const heading = getHeading(tone, audience);
  const title = cleanItem(options.title ?? "") ?? getFirstUsefulLine(source);
  const conventionalGroups = parseConventionalCommits(source).filter(
    (group) => audience !== "customer" || !invisibleForCustomers.has(group.key),
  );

  const sections: string[] = [`## ${heading}`];

  if (conventionalGroups.length > 0) {
    for (const group of conventionalGroups) {
      sections.push(`### ${group.heading}\n\n${group.items.map((item) => `- ${item}`).join("\n")}`);
    }
  } else {
    const items = extractBulletItems(source);
    const uniqueItems = title && !items.includes(title) ? [title, ...items] : items;
    const visibleItems = uniqueItems.slice(0, MAX_ITEMS_PER_GROUP);

    sections.push(visibleItems.length > 0
      ? visibleItems.map((item) => `- ${item}`).join("\n")
      : "- No release-note-ready changes were found. Add a PR title or commit list and try again.");
  }

  if (includeAttribution) {
    sections.push("---\n*Generated with [MergeEcho](https://mergeecho.com) — trusted release notes from merged PRs.*");
  }

  return formatOutput(sections.join("\n\n"));
}

export type GitHubPullRequestReference = {
  owner: string;
  repository: string;
  pullNumber: number;
  canonicalUrl: string;
};

/** Only accepts github.com pull-request URLs, so the public fetch route cannot be used for SSRF. */
export function parseGitHubPullRequestUrl(value: string): GitHubPullRequestReference | null {
  let url: URL;

  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (url.protocol !== "https:" || (url.hostname !== "github.com" && url.hostname !== "www.github.com")) {
    return null;
  }

  const [owner, repository, resource, number, extra] = url.pathname.split("/").filter(Boolean);
  if (resource !== "pull" || (extra && extra !== "files" && extra !== "commits")) return null;
  if (!owner || !repository || !number || !/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repository)) {
    return null;
  }

  const pullNumber = Number(number);
  if (!Number.isSafeInteger(pullNumber) || pullNumber < 1) return null;

  return {
    owner,
    repository,
    pullNumber,
    canonicalUrl: `https://github.com/${owner}/${repository}/pull/${pullNumber}`,
  };
}
