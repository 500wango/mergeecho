export type ReleaseDraftCandidate = {
  title: string;
  summary: string;
};

function candidateBlock(candidate: ReleaseDraftCandidate) {
  const title = candidate.title.replace(/[\r\n]+/g, " ").trim();
  const summary = candidate.summary.trim();
  return `### ${title}\n\n${summary}`;
}

/** Builds an editable, reviewable release draft without another model call. */
export function buildReleaseDraftMarkdown(candidates: ReleaseDraftCandidate[]) {
  const blocks = candidates
    .filter((candidate) => candidate.title.trim() && candidate.summary.trim())
    .map(candidateBlock);

  return ["# What's new", ...blocks].join("\n\n").trimEnd() + "\n";
}

export function appendCandidateToReleaseDraft(
  existingMarkdown: string,
  candidate: ReleaseDraftCandidate,
) {
  const existing = existingMarkdown.trim();
  if (!existing) return buildReleaseDraftMarkdown([candidate]);

  return `${existing}\n\n${candidateBlock(candidate)}\n`;
}
