import { redirect } from "next/navigation";

/** Legacy short URL kept for existing links and search listings. */
export default function GitHubChangelogGeneratorRedirect() {
  redirect("/tools/github-changelog-generator");
}
