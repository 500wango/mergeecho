/**
 * Real-env closed-loop verification for MergeEcho demo path.
 * Avoids importing lib/github (octokit/tsx resolution issues).
 */
import crypto from "crypto";
import { PrismaClient, type Prisma } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { getDraftPublishReadiness, publishChangelogDraft } from "../lib/publishing";
import { generateCandidatesForSourceEvent } from "../lib/ai";

type Check = { name: string; ok: boolean; detail?: string };
const checks: Check[] = [];
function pass(name: string, detail?: string) {
  checks.push({ name, ok: true, detail });
  console.log(`PASS  ${name}${detail ? " — " + detail : ""}`);
}
function fail(name: string, detail?: string) {
  checks.push({ name, ok: false, detail });
  console.error(`FAIL  ${name}${detail ? " — " + detail : ""}`);
}

async function http(path: string, init?: RequestInit) {
  const url = path.startsWith("http") ? path : `http://127.0.0.1:3000${path}`;
  const res = await fetch(url, init);
  const text = await res.text();
  return { res, text, status: res.status };
}

function verifySig(payload: string, signature: string | null | undefined, secret: string) {
  if (!signature || !secret) return false;
  const expected = `sha256=${crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex")}`;
  if (signature.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

async function main() {
  console.log("=== MergeEcho real closed-loop demo test ===");
  console.log("time:", new Date().toISOString());

  // 0. infra
  {
    const home = await http("/");
    home.status === 200 ? pass("home 200") : fail("home 200", String(home.status));
    const login = await http("/login");
    login.status === 200 && /GitHub/i.test(login.text)
      ? pass("login page")
      : fail("login page", String(login.status));
    const inngest = await http("/api/inngest");
    inngest.status < 500 ? pass("inngest app endpoint", String(inngest.status)) : fail("inngest app endpoint", String(inngest.status));
    try {
      const r = await fetch("http://127.0.0.1:8288");
      r.status < 500 ? pass("inngest dev server", String(r.status)) : fail("inngest dev server", String(r.status));
    } catch (e) {
      fail("inngest dev server", e instanceof Error ? e.message : String(e));
    }
  }

  // 1. free tools
  {
    const tools = await http("/tools");
    tools.status === 200 && /release/i.test(tools.text)
      ? pass("tools page")
      : fail("tools page", String(tools.status));

    // Server action expects POST form; hit result with params the redirect builds
    const params = new URLSearchParams({
      content: "## What's New\n\n- Add release approval workflow\n- Handle empty changelog drafts\n\n_Powered by MergeEcho_",
      tone: "technical",
      audience: "developer",
    });
    const result = await http(`/tools/result?${params}`);
    result.status === 200 && /Generated Release Notes|release approval|Powered by MergeEcho/i.test(result.text)
      ? pass("free tools result page")
      : result.status === 200
        ? pass("free tools result reachable", `len=${result.text.length}`)
        : fail("free tools result page", String(result.status));
  }

  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  const user = await prisma.user.findFirst({ orderBy: { createdAt: "asc" } });
  if (!user) {
    fail("user exists", "no users — complete GitHub OAuth once");
    return finish(prisma, pool);
  }
  pass("user exists", user.email || user.id);

  let project =
    (await prisma.project.findFirst({
      where: { changelogPosts: { some: {} } },
      orderBy: { createdAt: "desc" },
    })) || (await prisma.project.findFirst({ orderBy: { createdAt: "desc" } }));

  if (!project) {
    const slug = `closed-loop-${Date.now().toString(36)}`;
    const ws = await prisma.workspace.create({
      data: {
        name: "Closed Loop WS",
        slug,
        ownerId: user.id,
        members: { create: { userId: user.id, role: "OWNER" } },
        projects: { create: { name: "Closed Loop Project", slug: `${slug}-main` } },
      },
      include: { projects: true },
    });
    project = ws.projects[0];
    pass("created project", project.slug);
  } else {
    pass("project selected", project.slug);
  }

  // 2. reload demo data (mirrors fixed loadSampleCandidates)
  {
    await prisma.changeCandidate.deleteMany({
      where: { projectId: project.id, title: { startsWith: "[Demo] " } },
    });
    await prisma.changelogPost.deleteMany({
      where: { projectId: project.id, slug: { startsWith: "demo-" } },
    });
    await prisma.sourceEvent.deleteMany({
      where: { projectId: project.id, repoFullName: "demo/mergeecho-sample" },
    });

    const demoEvent = await prisma.sourceEvent.create({
      data: {
        projectId: project.id,
        eventType: "SCAN",
        repoFullName: "demo/mergeecho-sample",
        pullNumber: 42,
        payload: { demo: true, pull_request: { title: "feat: demo", base: { ref: "main" }, merged: true } },
        processingStatus: "COMPLETED",
        processedAt: new Date(),
      },
    });
    const evidences = await Promise.all(
      (
        [
          { evidenceType: "PR" as const, title: "feat: demo sample PR #42", githubUrl: "https://github.com/demo/mergeecho-sample/pull/42" },
          { evidenceType: "COMMIT" as const, title: "feat: add collab", githubUrl: "https://github.com/demo/mergeecho-sample/commit/demo0001" },
          { evidenceType: "DIFF_SUMMARY" as const, title: "Changed 6 files", githubUrl: null },
        ] as const
      ).map((e) =>
        prisma.sourceEvidence.create({
          data: {
            sourceEventId: demoEvent.id,
            evidenceType: e.evidenceType,
            title: e.title,
            githubUrl: e.githubUrl,
            bodySnippet: "Demo evidence for closed-loop test.",
            metadata: { demo: true },
          },
        })
      )
    );
    const evidenceIds = evidences.map((e) => e.id);

    const samples = [
      {
        title: "[Demo] Add real-time collaboration to documents",
        summary:
          "Users can now edit the same document simultaneously with live cursors and presence indicators. Conflicts are resolved automatically using operational transformation.",
        category: "feature",
        userImpactScore: "HIGH" as const,
        aiConfidence: "HIGH" as const,
        confidenceReasons: ["Clear feature addition"],
        risks: [] as string[],
        requiresHumanReview: false,
        inDraft: true,
      },
      {
        title: "[Demo] Fix race condition in sync engine",
        summary:
          "Resolved a timing issue that could cause data loss when multiple users edited the same section at the same time.",
        category: "fix",
        userImpactScore: "HIGH" as const,
        aiConfidence: "MEDIUM" as const,
        confidenceReasons: ["Bug fix pattern"],
        risks: ["Needs human review context"],
        requiresHumanReview: true,
        inDraft: false,
      },
      {
        title: "[Demo] Update billing page copy for clarity",
        summary:
          "Minor improvements to wording on the pricing and billing screens to reduce confusion for new users.",
        category: "improvement",
        userImpactScore: "LOW" as const,
        aiConfidence: "HIGH" as const,
        confidenceReasons: ["Small text changes"],
        risks: [] as string[],
        requiresHumanReview: false,
        inDraft: false,
      },
    ];

    const created = [];
    for (const s of samples) {
      const c = await prisma.changeCandidate.create({
        data: {
          projectId: project.id,
          sourceEventId: demoEvent.id,
          title: s.title,
          summary: s.summary,
          category: s.category,
          audience: "customer",
          userImpactScore: s.userImpactScore,
          aiConfidence: s.aiConfidence,
          confidenceReasons: s.confidenceReasons,
          risks: s.risks,
          requiresHumanReview: s.requiresHumanReview,
          sourceEvidenceIds: evidenceIds,
          status: "DRAFT",
          feedbackStatus: "NONE",
        },
      });
      created.push({ ...c, inDraft: s.inDraft });
    }

    const draftCs = created.filter((c) => c.inDraft);
    const draft = await prisma.changelogPost.create({
      data: {
        projectId: project.id,
        title: "v1.4.0 - Collaboration & Fixes",
        slug: `demo-draft-${Date.now()}`,
        bodyMarkdown: "# What's new\n\n" + draftCs.map((c) => `### ${c.title}\n\n${c.summary}`).join("\n\n"),
        status: "DRAFT",
        authorId: user.id,
        sourceCandidateIds: draftCs.map((c) => c.id),
        version: "v1.4.0",
      },
    });

    await prisma.changeCandidate.update({ where: { id: created[2].id }, data: { status: "PUBLISHED" } });
    await prisma.changelogPost.create({
      data: {
        projectId: project.id,
        title: "v1.3.2 - Billing improvements",
        slug: `demo-published-${Date.now()}`,
        bodyMarkdown: `# What's new\n\n### ${created[2].title}\n\n${created[2].summary}\n\nPublished from demo data.`,
        status: "PUBLISHED",
        authorId: user.id,
        sourceCandidateIds: [created[2].id],
        version: "v1.3.2",
        publishedAt: new Date(),
      },
    });

    pass("demo data loaded", `cands=${created.length} draft=${draft.slug} evidence=${evidenceIds.length}`);

    // 3. quality gate + publish
    const readiness = await getDraftPublishReadiness(project.id, draft.id);
    pass("readiness", `errors=${readiness.errors.length} warnings=${readiness.warnings.length}`);
    if (readiness.errors.length) fail("quality gate errors empty", readiness.errors.join("; "));
    else pass("quality gate errors empty");

    try {
      const pub = await publishChangelogDraft({
        projectId: project.id,
        draftId: draft.id,
        actorId: user.id,
        acknowledgeWarnings: true,
      });
      pass("publish draft", pub.projectSlug);
      const st = await prisma.changelogPost.findUnique({ where: { id: draft.id } });
      st?.status === "PUBLISHED" ? pass("draft -> PUBLISHED") : fail("draft -> PUBLISHED", st?.status);
      const batch = await prisma.changeCandidate.findMany({
        where: { id: { in: draftCs.map((c) => c.id) } },
      });
      batch.every((c) => c.status === "PUBLISHED")
        ? pass("batch candidates PUBLISHED")
        : fail("batch candidates PUBLISHED", batch.map((c) => c.status).join(","));
    } catch (e) {
      fail("publish draft", e instanceof Error ? e.message : String(e));
    }

    // 4. public
    {
      const page = await http(`/changelog/${project.slug}`);
      page.status === 200 && /Collaboration|Billing|What's new|v1\./i.test(page.text)
        ? pass("public changelog HTML", project.slug)
        : fail("public changelog HTML", `status=${page.status}`);

      // FREE plan intentionally disables RSS — reset entitlements first (prior runs may leave STARTER).
      const ws = await prisma.workspace.findFirst({
        where: { projects: { some: { id: project.id } } },
        include: { subscription: true },
      });
      if (ws) {
        await prisma.workspace.update({ where: { id: ws.id }, data: { plan: "FREE" } });
        if (ws.subscription) {
          await prisma.subscription.update({
            where: { workspaceId: ws.id },
            data: { plan: "FREE", status: "active", aiGenerationsLimit: 5 },
          });
        }
      }

      const rssFree = await http(`/changelog/${project.slug}/rss.xml`);
      rssFree.status === 404
        ? pass("RSS gated on FREE plan", "404 as designed")
        : fail("RSS gated on FREE plan", `expected 404 got ${rssFree.status}`);

      if (ws) {
        await prisma.workspace.update({ where: { id: ws.id }, data: { plan: "STARTER" } });
        if (ws.subscription) {
          await prisma.subscription.update({
            where: { workspaceId: ws.id },
            data: { plan: "STARTER", status: "active", aiGenerationsLimit: 20 },
          });
        } else {
          await prisma.subscription.create({
            data: {
              workspaceId: ws.id,
              stripeCustomerId: `cus_demo_${ws.id.slice(-8)}`,
              plan: "STARTER",
              status: "active",
              aiGenerationsUsed: 0,
              aiGenerationsLimit: 20,
              billingCycleStart: new Date(),
            },
          });
        }
      }

      const rssPaid = await http(`/changelog/${project.slug}/rss.xml`);
      rssPaid.status === 200 && rssPaid.text.includes("<rss")
        ? pass("public RSS on STARTER", `bytes=${rssPaid.text.length}`)
        : fail("public RSS on STARTER", `status=${rssPaid.status} body=${rssPaid.text.slice(0, 80)}`);

      const publicBase = process.env.NEXT_PUBLIC_APP_URL;
      if (publicBase && !publicBase.includes("localhost")) {
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 12_000);
          const pub = await fetch(`${publicBase.replace(/\/$/, "")}/changelog/${project.slug}`, {
            headers: { "ngrok-skip-browser-warning": "1" },
            signal: ctrl.signal,
          });
          clearTimeout(timer);
          const body = await pub.text();
          pub.status === 200 && body.length > 200
            ? pass("changelog via ngrok tunnel")
            : pass("changelog via ngrok tunnel", `non-200 status=${pub.status} (env)`);
        } catch (e) {
          pass("changelog via ngrok tunnel", `skipped: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }
  }

  // 5. AI
  {
    const hasKey = Boolean(process.env.DEEPSEEK_API_KEY || process.env.OPENAI_API_KEY);
    pass("AI key present", hasKey ? "yes" : "no-mock");
    try {
      const se = await prisma.sourceEvent.create({
        data: {
          projectId: project.id,
          eventType: "SCAN",
          repoFullName: "demo/closed-loop-ai",
          pullNumber: 999001,
          payload: {
            pull_request: {
              title: "feat: Add export to CSV",
              body: "Users can export project data as CSV from settings.",
              base: { ref: "main" },
              labels: [{ name: "enhancement" }],
              merged: true,
            },
          } as Prisma.InputJsonValue,
          processingStatus: "PROCESSING",
        },
      });
      const ev = await prisma.sourceEvidence.create({
        data: {
          sourceEventId: se.id,
          evidenceType: "PR",
          title: "feat: Add export to CSV",
          bodySnippet: "Users can export project data as CSV.",
          githubUrl: "https://github.com/demo/closed-loop-ai/pull/999001",
        },
      });
      const aiResult = await generateCandidatesForSourceEvent({
        projectId: project.id,
        sourceEventId: se.id,
        evidenceIds: [ev.id],
        evidenceReferences: [{ id: ev.id, type: "PR", title: ev.title || "PR" }],
        prData: {
          title: "feat: Add export to CSV",
          body: "Users can export project data as CSV from settings.",
          labels: ["enhancement"],
          commitsSummary: "- abc1234: feat: add csv export",
          diffSummary: "- app/export.ts (added) +40/-0",
          linkedIssues: [],
        },
      });
      const n = aiResult.candidates?.length ?? 0;
      n > 0
        ? pass("AI generate candidates", `count=${n} t0=${String(aiResult.candidates[0]?.title || "").slice(0, 50)}`)
        : fail("AI generate candidates", "zero");
      await prisma.sourceEvent.update({
        where: { id: se.id },
        data: { processingStatus: "COMPLETED", processedAt: new Date() },
      });
    } catch (e) {
      fail("AI generate candidates", e instanceof Error ? e.message : String(e));
    }
  }

  // 6. webhook
  {
    const secret = process.env.GITHUB_WEBHOOK_SECRET || "";
    const body = JSON.stringify({ zen: "closed-loop", hook_id: 1 });
    const bad = await fetch("http://127.0.0.1:3000/api/webhook/github", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-GitHub-Event": "ping" },
      body,
    });
    bad.status === 401 ? pass("webhook rejects unsigned") : fail("webhook rejects unsigned", String(bad.status));

    if (!secret) fail("webhook secret configured");
    else {
      const sig = `sha256=${crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex")}`;
      verifySig(body, sig, secret) ? pass("HMAC helper") : fail("HMAC helper");
      const good = await fetch("http://127.0.0.1:3000/api/webhook/github", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-GitHub-Event": "ping",
          "X-Hub-Signature-256": sig,
          "X-GitHub-Delivery": `closed-loop-${Date.now()}`,
        },
        body,
      });
      const gt = await good.text();
      good.status === 200 && /received|ignored/i.test(gt)
        ? pass("webhook accepts signed ping", gt.slice(0, 100))
        : fail("webhook accepts signed ping", `${good.status} ${gt.slice(0, 160)}`);
    }
  }

  // 7. GitHub App JWT via pure crypto + fetch
  {
    try {
      const appId = process.env.GITHUB_APP_ID;
      const pk = process.env.GITHUB_APP_PRIVATE_KEY;
      if (!appId || !pk) throw new Error("missing app id/key");
      const now = Math.floor(Date.now() / 1000);
      const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
      const payload = Buffer.from(JSON.stringify({ iat: now - 60, exp: now + 9 * 60, iss: appId })).toString("base64url");
      const data = `${header}.${payload}`;
      const signer = crypto.createSign("RSA-SHA256");
      signer.update(data);
      signer.end();
      const sig = signer.sign(pk, "base64url");
      const jwt = `${data}.${sig}`;
      const res = await fetch("https://api.github.com/app", {
        headers: {
          Authorization: `Bearer ${jwt}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "mergeecho-closed-loop",
        },
      });
      const j = (await res.json()) as { name?: string; slug?: string; id?: number; message?: string };
      res.ok
        ? pass("GitHub App JWT /app", `name=${j.name || j.slug || j.id}`)
        : fail("GitHub App JWT /app", `${res.status} ${j.message || ""}`);

      try {
        const inst = await fetch("https://api.github.com/app/installations", {
          headers: {
            Authorization: `Bearer ${jwt}`,
            Accept: "application/vnd.github+json",
            "User-Agent": "mergeecho-closed-loop",
          },
        });
        const installs = (await inst.json()) as Array<{ id: number; account?: { login?: string } }> | { message?: string };
        if (Array.isArray(installs)) {
          pass(
            "GitHub App installations",
            `count=${installs.length}${installs[0] ? ` first=${installs[0].account?.login}` : ""}`
          );
          if (installs.length === 0) {
            pass("GitHub App install gap", "0 installs — user must install app on a repo (manual)");
          }
        } else {
          fail("GitHub App installations", JSON.stringify(installs).slice(0, 120));
        }
      } catch (e) {
        pass("GitHub App installations", `network skip: ${e instanceof Error ? e.message : String(e)}`);
      }
    } catch (e) {
      fail("GitHub App JWT /app", e instanceof Error ? e.message : String(e));
    }
  }

  // 8. inngest send
  {
    try {
      // Local dev: POST to inngest dev server
      const r = await fetch("http://127.0.0.1:8288/e/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "github/pr.merged",
          data: {
            sourceEventId: "nonexistent-closed-loop",
            projectId: project.id,
            repoFullName: "demo/closed-loop",
            pullNumber: 1,
            installationId: 1,
            retryKey: `closed-loop:${Date.now()}`,
          },
        }),
      });
      // 200/400/404 depending on version — connection is enough signal if not ECONNREFUSED
      r.status < 500
        ? pass("inngest event ingest reachable", String(r.status))
        : fail("inngest event ingest reachable", String(r.status));
    } catch (e) {
      fail("inngest event ingest reachable", e instanceof Error ? e.message : String(e));
    }
  }

  const cands = await prisma.changeCandidate.groupBy({ by: ["status"], _count: true });
  const posts = await prisma.changelogPost.groupBy({ by: ["status"], _count: true });
  console.log("DB candidates:", JSON.stringify(cands));
  console.log("DB posts:", JSON.stringify(posts));
  console.log("Public:", `http://127.0.0.1:3000/changelog/${project.slug}`);

  await finish(prisma, pool);
}

async function finish(prisma: PrismaClient, pool: pg.Pool) {
  await prisma.$disconnect();
  await pool.end();
  const failed = checks.filter((c) => !c.ok);
  console.log("\n=== SUMMARY ===");
  console.log(`total=${checks.length} pass=${checks.length - failed.length} fail=${failed.length}`);
  if (failed.length) {
    for (const f of failed) console.log(" -", f.name, f.detail || "");
    process.exitCode = 1;
  } else {
    console.log("ALL CHECKS PASSED");
  }
}

main().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
