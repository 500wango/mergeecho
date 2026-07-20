import type { Metadata } from "next";
import FreeToolLanding from "@/components/FreeToolLanding";
import { generatePullRequestNotesAction } from "../actions";

export const metadata: Metadata = {
  title: "PR to Release Notes Generator | MergeEcho",
  description: "Paste a pull request title and description to create clear release notes in seconds. Free, no login required.",
};

export default function PrToReleaseNotesPage() {
  return (
    <FreeToolLanding
      eyebrow="Free PR tool"
      title="PR to Release Notes"
      description="Turn a pull request title and description into a release-ready customer update. Issue-closing boilerplate is excluded automatically."
      inputName="prInput"
      inputLabel="PULL REQUEST TITLE AND DESCRIPTION"
      placeholder={`feat(billing): Let owners download invoices\n\nOwners can download invoices directly from Billing.\n\n- Added a download invoice button\n- Added an empty state when no invoices exist\n- Closes #421`}
      submitLabel="Turn PR into release notes"
      formAction={generatePullRequestNotesAction}
      toneName="prTone"
      audienceName="prAudience"
      helperText="Paste private PR text safely here, or use the public GitHub PR generator for an openly available pull request."
    />
  );
}
