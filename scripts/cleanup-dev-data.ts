/**
 * Clean local MergeEcho DB clutter from repeated demos/tests.
 * Keeps the newest workspace that has real project activity when possible.
 * Does NOT drop the user account.
 */
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

async function main() {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  const workspaces = await prisma.workspace.findMany({
    include: {
      projects: {
        include: {
          _count: {
            select: {
              changelogPosts: true,
              changeCandidates: true,
              integrations: true,
              sourceEvents: true,
            },
          },
        },
      },
      _count: { select: { projects: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  function score(ws: (typeof workspaces)[number]) {
    return ws.projects.reduce(
      (s, p) =>
        s +
        p._count.changelogPosts * 10 +
        p._count.changeCandidates * 3 +
        p._count.integrations * 5 +
        p._count.sourceEvents * 2 +
        1,
      0
    );
  }

  const ranked = [...workspaces].sort((a, b) => score(b) - score(a) || b.createdAt.getTime() - a.createdAt.getTime());
  const keep = ranked[0];
  const drop = ranked.slice(1);

  console.log(
    "workspaces total=",
    workspaces.length,
    "keep=",
    keep ? `${keep.slug} score=${score(keep)}` : "none",
    "drop=",
    drop.length
  );

  if (drop.length) {
    const ids = drop.map((w) => w.id);
    // Cascade deletes projects etc.
    const res = await prisma.workspace.deleteMany({ where: { id: { in: ids } } });
    console.log("deleted workspaces", res.count);
  }

  // Remove synthetic/stale installation placeholders project-wide
  const placeholders = await prisma.repositoryIntegration.deleteMany({
    where: {
      OR: [{ repoFullName: { startsWith: "__installation_" } }, { isActive: false, repoFullName: { startsWith: "__" } }],
    },
  });
  console.log("deleted installation placeholders", placeholders.count);

  // Drop orphan closed-loop AI scan noise repos without evidence needed
  const orphanEvents = await prisma.sourceEvent.deleteMany({
    where: {
      repoFullName: { in: ["demo/closed-loop", "demo/closed-loop-ai"] },
    },
  });
  console.log("deleted closed-loop scan events", orphanEvents.count);

  // Expired installation attempts
  const attempts = await prisma.gitHubInstallationAttempt.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  console.log("deleted expired install attempts", attempts.count);

  const left = await prisma.workspace.count();
  const projects = await prisma.project.count();
  const integrations = await prisma.repositoryIntegration.count();
  console.log("remaining", { workspaces: left, projects, integrations });

  await prisma.$disconnect();
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
