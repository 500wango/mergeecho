import type { Metadata } from "next";
import FreeToolLanding from "@/components/FreeToolLanding";
import { generateReleaseNotesAction } from "../actions";

export const metadata: Metadata = {
  title: "AI Release Notes Generator | MergeEcho",
  description: "Generate polished release notes from PR text, change lists, or commits. Free and no login required.",
};

export default function AiReleaseNotesGeneratorPage() {
  return (
    <FreeToolLanding
      eyebrow="Free release notes tool"
      title="AI Release Notes Generator"
      description="Paste the raw work behind a release and turn it into a clean update for customers, developers, or your internal team."
      inputName="input"
      inputLabel="PR TITLE, DESCRIPTION, OR CHANGE LIST"
      placeholder={`feat: Add team workspaces\n\n- Invite teammates with role-based access\n- See workspace activity in one place\n- Fixed an issue where invitations could expire too early`}
      submitLabel="Generate release notes"
      formAction={generateReleaseNotesAction}
      helperText="This free preview uses local structured parsing for an instant result; connected projects use MergeEcho's full AI workflow."
    />
  );
}
