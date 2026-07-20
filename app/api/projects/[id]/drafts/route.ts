import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { requireProjectAccess } from "@/lib/access";
import { z } from "zod";

const DraftSchema = z.object({
  draftId: z.string().cuid().optional(),
  draftUpdatedAt: z.string().datetime().optional(),
  bodyMarkdown: z.string().min(1).max(100_000),
  title: z.string().trim().min(1).max(160).optional(),
  version: z.string().trim().max(80).optional(),
  sourceCandidateIds: z.array(z.string().cuid()).max(100).default([]),
});

class DraftSaveError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

// POST to save a draft ChangelogPost
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await params;
  const parsed = DraftSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid draft payload" }, { status: 400 });
  const { draftId, draftUpdatedAt, bodyMarkdown, title = "Draft Release", version, sourceCandidateIds } = parsed.data;
  const uniqueCandidateIds = [...new Set(sourceCandidateIds)];

  // Verify access to project (security fix - prevent IDOR)
  try {
    await requireProjectAccess(projectId, session.user.id, { write: true });
  } catch {
    return NextResponse.json({ error: "Project not found or access denied" }, { status: 404 });
  }

  try {
    const post = await prisma.$transaction(async (tx) => {
      // sourceCandidateIds are stored as JSON, so PostgreSQL cannot express a
      // unique constraint across release batches. Serialize draft saves for a
      // project and perform every reservation check while holding the lock.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`mergeecho:draft:${projectId}`}))`;

      if (uniqueCandidateIds.length > 0) {
        const candidateCount = await tx.changeCandidate.count({
          where: {
            id: { in: uniqueCandidateIds },
            projectId,
            status: "DRAFT",
            feedbackStatus: "NONE",
          },
        });
        if (candidateCount !== uniqueCandidateIds.length) {
          throw new DraftSaveError("A selected candidate is no longer available for this release", 409);
        }
      }

      // A draft id keeps parallel release batches independent. A missing id
      // creates a new batch instead of overwriting another in-progress release.
      const existing = draftId
        ? await tx.changelogPost.findFirst({ where: { id: draftId, projectId, status: "DRAFT" } })
        : null;
      if (draftId && !existing) {
        throw new DraftSaveError("Draft not found or no longer editable", 404);
      }

      if (uniqueCandidateIds.length > 0) {
        const otherDrafts = await tx.changelogPost.findMany({
          where: {
            projectId,
            status: "DRAFT",
            ...(existing ? { id: { not: existing.id } } : {}),
          },
          select: { sourceCandidateIds: true },
        });
        const reservedIds = new Set(otherDrafts.flatMap((draft) => (
          Array.isArray(draft.sourceCandidateIds)
            ? draft.sourceCandidateIds.filter((id): id is string => typeof id === "string")
            : []
        )));
        if (uniqueCandidateIds.some((id) => reservedIds.has(id))) {
          throw new DraftSaveError("A selected candidate already belongs to another release batch", 409);
        }
      }

      if (existing) {
        if (!draftUpdatedAt) {
          throw new DraftSaveError("Draft version is required to save changes", 400);
        }
        const expectedUpdatedAt = new Date(draftUpdatedAt);
        if (Number.isNaN(expectedUpdatedAt.getTime())) {
          throw new DraftSaveError("Draft version is invalid", 400);
        }

        // Do not silently overwrite another editor's changes. Prisma's
        // @updatedAt field advances on a successful update as a revision.
        const updated = await tx.changelogPost.updateMany({
          where: {
            id: existing.id,
            projectId,
            status: "DRAFT",
            updatedAt: expectedUpdatedAt,
          },
          data: {
            bodyMarkdown,
            title: title || existing.title,
            version: version || null,
            sourceCandidateIds: uniqueCandidateIds,
          },
        });
        if (updated.count !== 1) {
          throw new DraftSaveError(
            "This draft changed in another session. Refresh before saving so you do not overwrite newer edits.",
            409,
          );
        }

        const post = await tx.changelogPost.findUniqueOrThrow({ where: { id: existing.id } });
        await tx.userActionLog.create({
          data: {
            userId: session.user.id,
            projectId,
            targetType: "ChangelogPost",
            targetId: post.id,
            actionType: "edit_draft",
            afterText: JSON.stringify({ title: post.title, version: post.version, candidateCount: uniqueCandidateIds.length }),
          },
        });
        return post;
      }

      const post = await tx.changelogPost.create({
        data: {
          projectId,
          title: title || "Draft Release",
          slug: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          bodyMarkdown,
          status: "DRAFT",
          authorId: session.user.id,
          version: version || null,
          sourceCandidateIds: uniqueCandidateIds,
        },
      });
      await tx.userActionLog.create({
        data: {
          userId: session.user.id,
          projectId,
          targetType: "ChangelogPost",
          targetId: post.id,
          actionType: "create_draft",
          afterText: JSON.stringify({ title: post.title, version: post.version, candidateCount: uniqueCandidateIds.length }),
        },
      });
      return post;
    });

    return NextResponse.json({ success: true, draftId: post.id, updatedAt: post.updatedAt.toISOString() });
  } catch (error: unknown) {
    if (error instanceof DraftSaveError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}

// GET to load latest draft
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: projectId } = await params;

  // Verify access
  try {
    await requireProjectAccess(projectId, session.user.id);
  } catch {
    return NextResponse.json({ error: "Project not found or access denied" }, { status: 404 });
  }

  const requestedDraftId = req.nextUrl.searchParams.get("draftId");
  const draft = await prisma.changelogPost.findFirst({
    where: {
      projectId,
      status: "DRAFT",
      ...(requestedDraftId ? { id: requestedDraftId } : {}),
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ draft });
}
