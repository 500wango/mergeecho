import type { Metadata } from "next";
import FreeToolLanding from "@/components/FreeToolLanding";
import { generateConventionalChangelogAction } from "../actions";

export const metadata: Metadata = {
  title: "Conventional Commits to Changelog | MergeEcho",
  description: "Turn feat, fix, perf, and other conventional commits into a grouped changelog. Free and no login required.",
};

export default function ConventionalCommitsToChangelogPage() {
  return (
    <FreeToolLanding
      eyebrow="Free changelog tool"
      title="Conventional Commits to Changelog"
      description="Paste conventional commits and get a readable changelog grouped by new features, fixes, improvements, and other change types."
      inputName="commits"
      inputLabel="CONVENTIONAL COMMITS"
      placeholder={`feat(editor): add version comparison\nfix(auth): prevent expired invitation loop\nperf(api): reduce changelog query time\nchore(ci): update Node version`}
      submitLabel="Generate grouped changelog"
      formAction={generateConventionalChangelogAction}
      toneName="commitsTone"
      audienceName="commitsAudience"
      helperText="Customer-facing output omits routine CI and test maintenance, while developer and internal output keeps those details."
    />
  );
}
