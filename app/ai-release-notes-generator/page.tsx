import { redirect } from "next/navigation";

/** Legacy short URL kept for existing links and search listings. */
export default function AiReleaseNotesGeneratorRedirect() {
  redirect("/tools/ai-release-notes-generator");
}
