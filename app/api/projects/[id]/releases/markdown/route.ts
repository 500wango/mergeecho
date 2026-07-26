import { auth } from "@/auth";
import { requireProjectAccess } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return new NextResponse("Unauthorized", { status: 401 });

  const { id: projectId } = await params;
  try {
    await requireProjectAccess(projectId, session.user.id);
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      name: true,
      slug: true,
      changelogPosts: {
        where: { status: "PUBLISHED" },
        orderBy: { publishedAt: "desc" },
        select: { title: true, version: true, bodyMarkdown: true, publishedAt: true },
      },
    },
  });
  if (!project) return new NextResponse("Not found", { status: 404 });

  const releases = project.changelogPosts.map((post) => {
    const metadata = [post.version, post.publishedAt?.toISOString().slice(0, 10)].filter(Boolean).join(" | ");
    return `## ${post.title}\n${metadata ? `\n${metadata}\n` : ""}\n${post.bodyMarkdown.trim()}`;
  });
  const markdown = `# ${project.name} changelog\n\n${releases.join("\n\n---\n\n")}\n`;

  return new NextResponse(markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${project.slug}-changelog.md"`,
      "Cache-Control": "private, no-store",
    },
  });
}
