import { MemberRole } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type AccessOptions = {
  write?: boolean;
};

export async function getProjectAccess(projectId: string, userId: string) {
  return prisma.project.findFirst({
    where: {
      id: projectId,
      workspace: {
        members: {
          some: { userId },
        },
      },
    },
    include: {
      workspace: {
        include: {
          members: {
            where: { userId },
            select: { role: true },
          },
        },
      },
    },
  });
}

export async function getWorkspaceAccess(workspaceId: string, userId: string) {
  return prisma.workspace.findFirst({
    where: {
      id: workspaceId,
      members: {
        some: { userId },
      },
    },
    include: {
      members: {
        where: { userId },
        select: { role: true },
      },
    },
  });
}

export async function requireWorkspaceAccess(
  workspaceId: string,
  userId: string,
  options: AccessOptions = {},
) {
  const workspace = await getWorkspaceAccess(workspaceId, userId);
  if (!workspace) {
    throw new Error("Workspace not found or access denied");
  }

  const role = workspace.members[0]?.role;
  if (options.write && role !== MemberRole.OWNER && role !== MemberRole.ADMIN) {
    throw new Error("Administrator access is required");
  }

  return workspace;
}

export async function requireProjectAccess(
  projectId: string,
  userId: string,
  options: AccessOptions = {},
) {
  const project = await getProjectAccess(projectId, userId);
  if (!project) {
    throw new Error("Project not found or access denied");
  }

  const role = project.workspace.members[0]?.role;
  if (options.write && role !== MemberRole.OWNER && role !== MemberRole.ADMIN) {
    throw new Error("Administrator access is required");
  }

  return project;
}
