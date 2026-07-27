import { prisma } from "@/lib/prisma";

type BackfillRunCounts = {
  queuedCount: number;
  completedCount: number;
  ignoredCount: number;
  failedCount: number;
};

function countByStatus(groups: Array<{ processingStatus: string; _count: { _all: number } }>): BackfillRunCounts {
  const counts = Object.fromEntries(groups.map((group) => [group.processingStatus, group._count._all]));
  return {
    queuedCount: groups.reduce((total, group) => total + group._count._all, 0),
    completedCount: counts.COMPLETED || 0,
    ignoredCount: counts.IGNORED || 0,
    failedCount: counts.FAILED || 0,
  };
}

/**
 * Recomputes a backfill run from its child events. It deliberately counts from
 * source events instead of trusting worker callbacks, so retries remain safe.
 */
export async function refreshBackfillRun(backfillRunId: string) {
  const [groups, failedEvent] = await Promise.all([
    prisma.sourceEvent.groupBy({
      by: ["processingStatus"],
      where: { backfillRunId },
      _count: { _all: true },
    }),
    prisma.sourceEvent.findFirst({
      where: { backfillRunId, processingStatus: "FAILED", lastError: { not: null } },
      orderBy: { createdAt: "desc" },
      select: { lastError: true },
    }),
  ]);

  const counts = countByStatus(groups);
  const terminalCount = counts.completedCount + counts.ignoredCount + counts.failedCount;
  const isFinished = counts.queuedCount === terminalCount;
  const status = !isFinished
    ? "RUNNING"
    : counts.failedCount > 0
      ? "FAILED"
      : "COMPLETED";

  return prisma.backfillRun.update({
    where: { id: backfillRunId },
    data: {
      ...counts,
      status,
      startedAt: new Date(),
      completedAt: isFinished ? new Date() : null,
      lastError: failedEvent?.lastError || null,
    },
  });
}

export async function refreshBackfillRunForSourceEvent(sourceEventId: string) {
  const sourceEvent = await prisma.sourceEvent.findUnique({
    where: { id: sourceEventId },
    select: { backfillRunId: true },
  });
  if (!sourceEvent?.backfillRunId) return null;
  return refreshBackfillRun(sourceEvent.backfillRunId);
}

export async function markBackfillRunRunning(backfillRunId: string) {
  return prisma.backfillRun.update({
    where: { id: backfillRunId },
    data: {
      status: "RUNNING",
      startedAt: new Date(),
      completedAt: null,
      lastError: null,
    },
  });
}

export async function markBackfillRunFailed(backfillRunId: string, error: string) {
  return prisma.backfillRun.update({
    where: { id: backfillRunId },
    data: {
      status: "FAILED",
      lastError: error.slice(0, 2_000),
      completedAt: new Date(),
    },
  });
}
