import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getPlanEntitlements } from "@/lib/entitlements";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const origin = new URL(req.url).origin;

  const project = await prisma.project.findFirst({
    where: { slug },
    include: {
      workspace: {
        include: { subscription: true },
      },
      changelogPosts: {
        where: { status: "PUBLISHED" },
        orderBy: { publishedAt: "desc" },
        take: 20,
      },
    },
  });

  if (!project || !getPlanEntitlements(project.workspace.subscription?.plan).hasRss) {
    return new NextResponse("Not found", { status: 404 });
  }

  const items = project.changelogPosts
    .map((post) => {
      const date = post.publishedAt ? new Date(post.publishedAt).toUTCString() : new Date().toUTCString();
      return `
        <item>
          <title>${escapeXml(post.title)}</title>
          <link>${escapeXml(`${origin}/changelog/${slug}`)}</link>
          <pubDate>${date}</pubDate>
          <description>${escapeXml(post.bodyMarkdown.substring(0, 300))}</description>
        </item>
      `;
    })
    .join("");

  const rss = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0">
<channel>
  <title>${escapeXml(project.name)} Changelog</title>
  <link>${escapeXml(`${origin}/changelog/${slug}`)}</link>
  <description>${escapeXml(`Release notes for ${project.name}`)}</description>
  ${items}
</channel>
</rss>`;

  return new NextResponse(rss, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
    },
  });
}

function escapeXml(unsafe: string) {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case "<": return "&lt;";
      case ">": return "&gt;";
      case "&": return "&amp;";
      case "'": return "&apos;";
      case '"': return "&quot;";
      default: return c;
    }
  });
}
