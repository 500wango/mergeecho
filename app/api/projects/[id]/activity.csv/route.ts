import { auth } from "@/auth";
import { requireProjectAccess } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const MAX_EXPORTED_ACTIVITY = 1_000;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await params;
  try {
    await requireProjectAccess(projectId, session.user.id);
  } catch {
    // Keep the membership boundary opaque to callers without access.
    return NextResponse.json({ error: "Project not found or access denied" }, { status: 404 });
  }

  const activity = await prisma.userActionLog.findMany({
    where: { projectId },
    orderBy: { createdAt: "desc" },
    take: MAX_EXPORTED_ACTIVITY,
    select: {
      createdAt: true,
      actionType: true,
      targetType: true,
      targetId: true,
      user: { select: { name: true, email: true } },
    },
  });

  const header = ["occurred_at", "actor", "action", "target_type", "target_id"];
  const rows = activity.map((item) => [
    item.createdAt.toISOString(),
    item.user.name || item.user.email,
    item.actionType,
    item.targetType,
    item.targetId,
  ]);
  // Include a BOM so Excel recognizes UTF-8, and protect consumers that open
  // the audit file in spreadsheet software from formula injection.
  const csv = `\uFEFF${[header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n")}\r\n`;
  const filename = `mergeecho-${projectId.replace(/[^A-Za-z0-9_-]/g, "")}-activity.csv`;

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

function escapeCsvCell(value: string) {
  const normalized = value.replace(/[\r\n]+/g, " ");
  const protectedValue = /^[=+\-@]/.test(normalized) ? `'${normalized}` : normalized;
  return `"${protectedValue.replaceAll('"', '""')}"`;
}
