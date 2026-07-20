import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getGitHubApp } from "@/lib/github";
import { hashInstallationState } from "@/lib/github-installation-state";
import { requireProjectAccess } from "@/lib/access";

// GitHub redirects here after a user installs (or updates) the GitHub App.
// Query params usually include:
//   installation_id=123456
//   setup_action=install
//   state=<the projectId we passed earlier>

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const loginUrl = new URL("/login", base);
    loginUrl.searchParams.set("callbackUrl", req.url);
    return NextResponse.redirect(loginUrl);
  }

  const { searchParams } = new URL(req.url);
  const installationId = searchParams.get("installation_id");
  const state = searchParams.get("state");

  if (!installationId || !state) {
    const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    return NextResponse.redirect(
      new URL("/dashboard?error=missing_installation_data", base)
    );
  }

  const attempt = await prisma.gitHubInstallationAttempt.findUnique({
    where: {
      stateHash: hashInstallationState(state),
    },
  });

  if (!attempt || attempt.userId !== session.user.id || attempt.expiresAt <= new Date()) {
    const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    return NextResponse.redirect(new URL("/dashboard?error=invalid_installation_state", base));
  }

  const projectId = attempt.projectId;

  try {
    await requireProjectAccess(projectId, session.user.id, { write: true });
  } catch {
    const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    return NextResponse.redirect(new URL("/dashboard?error=project_not_found", base));
  }

  try {
    await getGitHubApp().octokit.rest.apps.getInstallation({
      installation_id: Number(installationId),
    });
  } catch {
    const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    return NextResponse.redirect(new URL("/dashboard?error=invalid_installation", base));
  }

  await prisma.gitHubInstallationAttempt.delete({ where: { id: attempt.id } });

  // Store only an inactive placeholder. Repositories are validated against the
  // installation token before they can be activated in connectRepository.
  await prisma.repositoryIntegration.upsert({
    where: {
      // We use a synthetic unique key for "whole installation" placeholder
      projectId_repoFullName: {
        projectId,
        repoFullName: `__installation_${installationId}`,
      },
    },
    create: {
      projectId,
      githubInstallationId: installationId,
      repoFullName: `__installation_${installationId}`, // placeholder until user picks real repo
      watchedBranches: ["main", "master"],
      labelFilters: [],
      isActive: false,
    },
    update: {
      githubInstallationId: installationId,
      isActive: false,
    },
  });

  // Redirect user to project settings / repo selection page
  const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return NextResponse.redirect(
    new URL(`/dashboard/projects/${projectId}?tab=repositories&installed=true`, base)
  );
}
