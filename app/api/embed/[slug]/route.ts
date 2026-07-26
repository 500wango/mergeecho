import { prisma } from "@/lib/prisma";
import { marked } from "marked";
import sanitizeHtml from "sanitize-html";

function excerpt(markdown: string) {
  const html = marked.parse(markdown) as string;
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

function scriptJson(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = await prisma.project.findUnique({
    where: { slug },
    select: {
      name: true,
      slug: true,
      changelogPosts: {
        where: { status: "PUBLISHED" },
        orderBy: { publishedAt: "desc" },
        take: 5,
        select: { id: true, title: true, version: true, bodyMarkdown: true, publishedAt: true },
      },
    },
  });

  if (!project) {
    return new Response("console.error('MergeEcho widget: changelog not found');", {
      status: 404,
      headers: { "Content-Type": "application/javascript; charset=utf-8" },
    });
  }

  const data = {
    name: project.name,
    url: `/changelog/${project.slug}`,
    releases: project.changelogPosts.map((post) => ({
      id: post.id,
      title: post.title,
      version: post.version,
      excerpt: excerpt(post.bodyMarkdown),
      publishedAt: post.publishedAt?.toISOString() || null,
    })),
  };

  const script = `(() => {
  const data = ${scriptJson(data)};
  const script = document.currentScript;
  const requestedTarget = script && script.dataset.target ? document.querySelector(script.dataset.target) : null;
  const target = requestedTarget || document.querySelector('[data-mergeecho-widget="${project.slug}"]');
  if (!target || target.dataset.mergeechoReady === 'true') return;
  target.dataset.mergeechoReady = 'true';
  const root = target.attachShadow ? target.attachShadow({ mode: 'open' }) : target;
  const style = document.createElement('style');
  style.textContent = ':host{color-scheme:light dark}.wrap{font-family:ui-sans-serif,system-ui,-apple-system,sans-serif;color:#e8e6e3;background:#141417;border:1px solid rgba(255,255,255,.1);border-radius:8px;overflow:hidden}.head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px;border-bottom:1px solid rgba(255,255,255,.1)}.name{font-size:15px;font-weight:650}.all{color:#9f95f5;font-size:12px;text-decoration:none;white-space:nowrap}.release{padding:16px;border-bottom:1px solid rgba(255,255,255,.08)}.release:last-child{border:0}.meta{display:flex;align-items:baseline;gap:8px;color:rgba(232,230,227,.48);font-size:11px}.title{margin:5px 0 0;color:#e8e6e3;font-size:14px;font-weight:600;line-height:1.4}.excerpt{margin:6px 0 0;color:rgba(232,230,227,.66);font-size:12px;line-height:1.55}.empty{padding:24px 16px;color:rgba(232,230,227,.6);font-size:13px}@media (prefers-color-scheme:light){.wrap{color:#19191d;background:#fff;border-color:#e4e4e7}.head,.release{border-color:#e4e4e7}.title{color:#19191d}.meta{color:#71717a}.excerpt,.empty{color:#52525b}}';
  root.appendChild(style);
  const wrap = document.createElement('section');
  wrap.className = 'wrap';
  wrap.setAttribute('aria-label', data.name + ' changelog');
  const head = document.createElement('header');
  head.className = 'head';
  const name = document.createElement('div');
  name.className = 'name';
  name.textContent = data.name + ' updates';
  const all = document.createElement('a');
  all.className = 'all';
  all.href = new URL(data.url, script.src).href;
  all.target = '_blank';
  all.rel = 'noopener';
  all.textContent = 'View all';
  head.append(name, all);
  wrap.appendChild(head);
  if (data.releases.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No releases published yet.';
    wrap.appendChild(empty);
  } else {
    for (const release of data.releases) {
      const article = document.createElement('article');
      article.className = 'release';
      const meta = document.createElement('div');
      meta.className = 'meta';
      const date = release.publishedAt ? new Date(release.publishedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';
      meta.textContent = [release.version, date].filter(Boolean).join(' | ');
      const title = document.createElement('h3');
      title.className = 'title';
      title.textContent = release.title;
      const body = document.createElement('p');
      body.className = 'excerpt';
      body.textContent = release.excerpt;
      article.append(meta, title, body);
      wrap.appendChild(article);
    }
  }
  root.appendChild(wrap);
})();`;

  return new Response(script, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
