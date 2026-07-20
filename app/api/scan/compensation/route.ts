import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { queueMissedMergedPrsForIntegration } from "@/lib/compensation";
import { requireProjectAccess } from "@/lib/access";

// Manual or scheduled compensation scan for missed merged PRs (5.1)
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { projectId } = await req.json();
  if (!projectId) return NextResponse.json({ error: "projectId required" }, { status: 400 });

  let accessProject;
  try {
    accessProject = await requireProjectAccess(projectId, session.user.id, { write: true });
  } catch {
    return NextResponse.json({ error: "Project not found or access denied" }, { status: 404 });
  }
  const project = await prisma.project.findUnique({
    where: { id: accessProject.id },
    include: { integrations: true },
  });

  if (!project || project.integrations.length === 0) {
    return NextResponse.json({ error: "No GitHub integration" }, { status: 400 });
  }

  const integration = project.integrations.find((item) => item.isActive && !item.repoFullName.startsWith("__installation_"));
  if (!integration || !integration.githubInstallationId || !integration.repoFullName) {
    return NextResponse.json({ error: "Incomplete integration" }, { status: 400 });
  }

  const result = await queueMissedMergedPrsForIntegration(integration);
  return NextResponse.json({ success: true, processed: result.queued, skipped: result.skipped });
}
