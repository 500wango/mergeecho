import { App } from "octokit";
import crypto from "crypto";

// ============================================
// GitHub App Client
// ============================================

let githubApp: App | null = null;

export function getGitHubApp(): App {
  if (githubApp) return githubApp;

  const appId = process.env.GITHUB_APP_ID;
  const privateKey = process.env.GITHUB_APP_PRIVATE_KEY;

  if (!appId || !privateKey) {
    throw new Error("GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY must be set");
  }

  githubApp = new App({
    appId,
    privateKey,
  });

  return githubApp;
}

// Get an authenticated Octokit instance for a specific installation
export async function getInstallationOctokit(installationId: number) {
  const app = getGitHubApp();
  return await app.getInstallationOctokit(installationId);
}

export type AccessibleRepository = {
  id: string;
  fullName: string;
  defaultBranch: string | null;
  isPrivate: boolean;
};

/**
 * Lists every repository the selected GitHub App installation can read.
 * Keeping this lookup on the server means private repository names are never
 * exposed to an account that has not passed the project access check.
 */
export async function listInstallationRepositories(installationId: number): Promise<AccessibleRepository[]> {
  const octokit = await getInstallationOctokit(installationId);
  const repositories = await octokit.paginate(
    octokit.rest.apps.listReposAccessibleToInstallation,
    { per_page: 100 },
  );

  return repositories.flatMap((repository) => {
    if (!repository.full_name) return [];

    return [{
      id: String(repository.id),
      fullName: repository.full_name,
      defaultBranch: repository.default_branch ?? null,
      isPrivate: repository.private,
    }];
  });
}

// ============================================
// Webhook Signature Verification
// ============================================

export function verifyGitHubWebhookSignature(
  payload: string,
  signature: string | null | undefined,
  secret: string
): boolean {
  if (!signature || !secret) return false;

  // GitHub sends X-Hub-Signature-256: sha256=<hash>
  const expectedSignature = `sha256=${crypto
    .createHmac("sha256", secret)
    .update(payload, "utf8")
    .digest("hex")}`;

  if (signature.length !== expectedSignature.length) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

// ============================================
// PR Data Extraction Helpers
// ============================================

export interface PRData {
  title: string;
  body: string | null;
  htmlUrl: string;
  number: number;
  baseRef: string;
  merged: boolean;
  mergedAt: string | null;
  author: string;
  labels: string[];
  commits: Array<{
    sha: string;
    message: string;
    author: string;
  }>;
  files: Array<{
    filename: string;
    status: string;
    additions: number;
    deletions: number;
    patch?: string;
  }>;
  linkedIssues: Array<{
    number: number;
    title: string;
    htmlUrl: string;
  }>;
}

export interface CommitData {
  sha: string;
  message: string;
  body: string | null;
  htmlUrl: string;
  branch: string;
  committedAt: string | null;
  author: string;
  labels: string[];
  commits: Array<{
    sha: string;
    message: string;
    author: string;
  }>;
  files: PRData["files"];
  linkedIssues: PRData["linkedIssues"];
}

export async function fetchPullRequestData(
  octokit: Awaited<ReturnType<typeof getInstallationOctokit>>,
  owner: string,
  repo: string,
  pullNumber: number
): Promise<PRData> {
  // Fetch PR details
  const { data: pr } = await octokit.rest.pulls.get({
    owner,
    repo,
    pull_number: pullNumber,
  });

  // Fetch commits
  const { data: commits } = await octokit.rest.pulls.listCommits({
    owner,
    repo,
    pull_number: pullNumber,
    per_page: 100,
  });

  // Fetch files (for diff summary)
  const { data: files } = await octokit.rest.pulls.listFiles({
    owner,
    repo,
    pull_number: pullNumber,
    per_page: 100,
  });

  // Basic linked issue extraction from body (simple regex for #123 or owner/repo#123)
  const linkedIssues: PRData["linkedIssues"] = [];
  const body = pr.body || "";
  const issueMatches = body.match(/#(\d+)|([a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+)#(\d+)/g) || [];

  // For now we keep simple extraction. Full cross-repo issue fetch can be added later.
  for (const match of issueMatches) {
    const numMatch = match.match(/#(\d+)/);
    if (numMatch) {
      linkedIssues.push({
        number: parseInt(numMatch[1]),
        title: `Issue #${numMatch[1]}`,
        htmlUrl: `https://github.com/${owner}/${repo}/issues/${numMatch[1]}`,
      });
    }
  }

  return {
    title: pr.title,
    body: pr.body,
    htmlUrl: pr.html_url,
    number: pr.number,
    baseRef: pr.base.ref,
    merged: !!pr.merged,
    mergedAt: pr.merged_at,
    author: pr.user?.login || "unknown",
    labels: pr.labels.flatMap((label) => typeof label.name === "string" ? [label.name] : []),
    commits: commits.map((c) => ({
      sha: c.sha,
      message: c.commit.message,
      author: c.commit.author?.name || c.author?.login || "unknown",
    })),
    files: files.map((f) => ({
      filename: f.filename,
      status: f.status,
      additions: f.additions,
      deletions: f.deletions,
      patch: f.patch,
    })),
    linkedIssues,
  };
}

/** Fetches one direct commit with its changed files for the release pipeline. */
export async function fetchCommitData(
  octokit: Awaited<ReturnType<typeof getInstallationOctokit>>,
  owner: string,
  repo: string,
  ref: string,
  branch: string,
): Promise<CommitData> {
  const { data: commit } = await octokit.rest.repos.getCommit({ owner, repo, ref });
  const [message, ...bodyLines] = commit.commit.message.split("\n");
  const author = commit.author?.login || commit.commit.author?.name || "unknown";

  return {
    sha: commit.sha,
    message: message || commit.sha.slice(0, 7),
    body: bodyLines.join("\n").trim() || null,
    htmlUrl: commit.html_url,
    branch,
    committedAt: commit.commit.author?.date || null,
    author,
    labels: [],
    commits: [{ sha: commit.sha, message: commit.commit.message, author }],
    files: (commit.files || []).map((file) => ({
      filename: file.filename,
      status: file.status,
      additions: file.additions,
      deletions: file.deletions,
      patch: file.patch,
    })),
    linkedIssues: [],
  };
}

// Create a short diff summary (avoid sending huge diffs to LLM)
export function createDiffSummary(files: PRData["files"], maxFiles = 15): string {
  if (files.length === 0) return "No file changes.";

  const summaryLines = files.slice(0, maxFiles).map((f) => {
    const change = `+${f.additions}/-${f.deletions}`;
    return `- ${f.filename} (${f.status}) ${change}`;
  });

  let result = summaryLines.join("\n");

  if (files.length > maxFiles) {
    result += `\n... and ${files.length - maxFiles} more files`;
  }

  return result;
}

export function createCommitSummary(commits: PRData["commits"]): string {
  return commits
    .slice(0, 10)
    .map((c) => `- ${c.sha.slice(0, 7)}: ${c.message.split("\n")[0]}`)
    .join("\n");
}

// Compensation scan: fetch recent merged PRs that might have been missed by webhooks (Sprint 5.1)
export async function scanMissedMergedPRs(
  octokit: Awaited<ReturnType<typeof getInstallationOctokit>>,
  owner: string,
  repo: string,
  since: Date,
  existingEventIds: string[],
  maxResults?: number,
): Promise<PRData[]> {
  const { data: prs } = await octokit.rest.pulls.list({
    owner,
    repo,
    state: "closed",
    sort: "updated",
    direction: "desc",
    per_page: 50,
  });

  const missed: PRData[] = [];

  for (const pr of prs) {
    if (maxResults !== undefined && missed.length >= maxResults) break;
    if (!pr.merged_at) continue;
    const mergedAt = new Date(pr.merged_at);
    if (mergedAt < since) break;

    // Skip if we already have an event for this PR (simple check via html_url in payload)
    const prUrl = pr.html_url;
    if (existingEventIds.some(id => id.includes(prUrl))) continue;

    // Fetch full data like in process
    const fullData = await fetchPullRequestData(octokit, owner, repo, pr.number);
    if (fullData.merged) {
      missed.push(fullData);
    }
  }

  return missed;
}

/** Lists recent commits from one branch, excluding already-recorded SHAs. */
export async function scanRecentCommits(
  octokit: Awaited<ReturnType<typeof getInstallationOctokit>>,
  owner: string,
  repo: string,
  branch: string,
  since: Date,
  existingCommitShas: string[],
  maxResults?: number,
): Promise<CommitData[]> {
  const { data: commits } = await octokit.rest.repos.listCommits({
    owner,
    repo,
    sha: branch,
    since: since.toISOString(),
    per_page: 100,
  });
  const existing = new Set(existingCommitShas);
  const recent: CommitData[] = [];

  // GitHub returns newest first. Select the newest requested commits, then
  // reverse that small set so the pipeline processes them chronologically.
  const selected = commits
    .filter((commit) => !existing.has(commit.sha))
    .slice(0, maxResults);
  for (const commit of selected.reverse()) {
    recent.push(await fetchCommitData(octokit, owner, repo, commit.sha, branch));
  }

  return recent;
}
