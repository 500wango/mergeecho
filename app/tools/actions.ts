"use server";

import { redirect } from "next/navigation";
import {
  generateReleaseNotes,
  parseGitHubPullRequestUrl,
  type ReleaseNotesAudience,
  type ReleaseNotesTone,
} from "@/lib/free-tools";
import { getLocale } from "@/lib/i18n";

const allowedTones = new Set<ReleaseNotesTone>(["professional", "friendly", "technical", "plain"]);
const allowedAudiences = new Set<ReleaseNotesAudience>(["customer", "developer", "internal"]);

type ToolSource = "release-notes" | "pr-text" | "conventional-commits" | "github-pr";

type PublicPullRequest = {
  title: string;
  body: string | null;
  labels: string[];
};

function getText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function getTone(formData: FormData, key = "tone"): ReleaseNotesTone {
  const tone = getText(formData, key) as ReleaseNotesTone;
  return allowedTones.has(tone) ? tone : "professional";
}

function getAudience(formData: FormData, key = "audience"): ReleaseNotesAudience {
  const audience = getText(formData, key) as ReleaseNotesAudience;
  return allowedAudiences.has(audience) ? audience : "customer";
}

function redirectWithError(path: string, code: string): never {
  redirect(`${path}?error=${encodeURIComponent(code)}`);
}

function redirectToResult(output: string, tone: ReleaseNotesTone, audience: ReleaseNotesAudience, source: ToolSource): never {
  const params = new URLSearchParams({ output, tone, audience, source });
  redirect(`/tools/result?${params.toString()}`);
}

async function generateFromForm(
  formData: FormData,
  inputKey: string,
  source: Exclude<ToolSource, "github-pr">,
  toneKey = "tone",
  audienceKey = "audience",
  errorPath = "/tools",
): Promise<never> {
  const input = getText(formData, inputKey);
  if (!input) redirectWithError(errorPath, "missing-input");

  const tone = getTone(formData, toneKey);
  const audience = getAudience(formData, audienceKey);
  const locale = await getLocale();
  redirectToResult(generateReleaseNotes(input, { tone, audience, locale }), tone, audience, source);
}

export async function generateReleaseNotesAction(formData: FormData) {
  await generateFromForm(formData, "input", "release-notes");
}

export async function generatePullRequestNotesAction(formData: FormData) {
  await generateFromForm(formData, "prInput", "pr-text", "prTone", "prAudience");
}

export async function generateConventionalChangelogAction(formData: FormData) {
  await generateFromForm(formData, "commits", "conventional-commits", "commitsTone", "commitsAudience");
}

function asPublicPullRequest(value: unknown): PublicPullRequest | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  if (typeof data.title !== "string" || typeof data.html_url !== "string") return null;

  const labels = Array.isArray(data.labels)
    ? data.labels.flatMap((label) => (
      label && typeof label === "object" && typeof (label as { name?: unknown }).name === "string"
        ? [(label as { name: string }).name]
        : []
    ))
    : [];

  return {
    title: data.title,
    body: typeof data.body === "string" ? data.body : null,
    labels,
  };
}

async function fetchPublicPullRequest(url: string): Promise<PublicPullRequest> {
  const reference = parseGitHubPullRequestUrl(url);
  if (!reference) throw new Error("invalid-pr-url");

  const endpoint = `https://api.github.com/repos/${encodeURIComponent(reference.owner)}/${encodeURIComponent(reference.repository)}/pulls/${reference.pullNumber}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "MergeEcho-Free-Tools",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new Error("github-unavailable");
  }

  if (response.status === 404) throw new Error("github-not-found");
  if (response.status === 403 || response.status === 429) throw new Error("github-rate-limited");
  if (!response.ok) throw new Error("github-unavailable");

  const pullRequest = asPublicPullRequest(await response.json());
  if (!pullRequest) throw new Error("github-unavailable");
  return pullRequest;
}

export async function generateGitHubPullRequestNotesAction(formData: FormData) {
  const path = "/tools/github-changelog-generator";
  const url = getText(formData, "url");
  if (!url) redirectWithError(path, "missing-url");

  const tone = getTone(formData);
  const audience = getAudience(formData);

  let pullRequest: PublicPullRequest;
  try {
    pullRequest = await fetchPublicPullRequest(url);
  } catch (error) {
    const code = error instanceof Error ? error.message : "github-unavailable";
    redirectWithError(path, ["invalid-pr-url", "github-not-found", "github-rate-limited"].includes(code) ? code : "github-unavailable");
  }

  const labels = pullRequest.labels.length ? `\n\nLabels: ${pullRequest.labels.join(", ")}` : "";
  const input = `${pullRequest.title}\n\n${pullRequest.body ?? ""}${labels}`;
  const locale = await getLocale();
  redirectToResult(
    generateReleaseNotes(input, { tone, audience, title: pullRequest.title, locale }),
    tone,
    audience,
    "github-pr",
  );
}
