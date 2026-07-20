import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

async function main() {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  const users = await prisma.user.findMany({
    select: { id: true, email: true, name: true, githubId: true, createdAt: true },
  });
  const ws = await prisma.workspace.findMany({
    select: { id: true, name: true, slug: true, plan: true, ownerId: true },
  });
  const projects = await prisma.project.findMany({
    select: { id: true, name: true, slug: true, workspaceId: true },
  });
  const repos = await prisma.repositoryIntegration.findMany({
    select: {
      id: true,
      projectId: true,
      repoFullName: true,
      isActive: true,
      githubInstallationId: true,
    },
  });
  const cands = await prisma.changeCandidate.groupBy({ by: ["status"], _count: true });
  const posts = await prisma.changelogPost.groupBy({ by: ["status"], _count: true });
  const events = await prisma.sourceEvent.findMany({
    orderBy: { createdAt: "desc" },
    take: 8,
    select: {
      id: true,
      processingStatus: true,
      eventType: true,
      repoFullName: true,
      lastError: true,
      pullNumber: true,
      createdAt: true,
    },
  });
  const demoCands = await prisma.changeCandidate.count({
    where: { title: { startsWith: "[Demo] " } },
  });
  const demoPosts = await prisma.changelogPost.findMany({
    where: { OR: [{ slug: { startsWith: "demo-" } }, { title: { contains: "Demo" } }] },
    select: { id: true, title: true, slug: true, status: true, projectId: true },
    take: 20,
  });

  console.log(
    JSON.stringify(
      { users, ws, projects, repos, cands, posts, events, demoCands, demoPosts },
      null,
      2
    )
  );

  await prisma.$disconnect();
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
