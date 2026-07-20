import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { requireProjectAccess } from "@/lib/access";
import { createInstallationState, hashInstallationState } from "@/lib/github-installation-state";

// This route starts the GitHub App installation flow
// It redirects the user to GitHub's installation page for our App

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    return NextResponse.redirect(new URL("/login", base));
  }

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");

  if (!projectId) {
    const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    return NextResponse.redirect(new URL("/dashboard?error=missing_project_id", base));
  }

  let project;
  try {
    project = await requireProjectAccess(projectId, session.user.id, { write: true });
  } catch {
    const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    return NextResponse.redirect(new URL("/dashboard?error=project_not_found_or_access_denied", base));
  }

  const state = createInstallationState();
  await prisma.gitHubInstallationAttempt.deleteMany({
    where: { userId: session.user.id, projectId: project.id },
  });
  await prisma.gitHubInstallationAttempt.create({
    data: {
      stateHash: hashInstallationState(state),
      projectId: project.id,
      userId: session.user.id,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  });

  const appSlug = process.env.GITHUB_APP_SLUG || "mergeecho";

  // Build the GitHub App installation URL
  // Users can also go directly to https://github.com/apps/<slug>/installations/new
  const installUrl = new URL(`https://github.com/apps/${appSlug}/installations/new`);
  installUrl.searchParams.set("state", state);
  // Optionally you can set suggested repositories, etc.

  // Redirect the user to GitHub
  return NextResponse.redirect(installUrl.toString());
}
