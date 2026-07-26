import { NextRequest, NextResponse } from "next/server";
import { getLLMProvider } from "@/lib/ai";
import { getClientIP, rateLimit } from "@/lib/rate-limit";
import { auth } from "@/auth";
import { requireProjectAccess } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { releaseAIGeneration, reserveAIGeneration } from "@/lib/billing";
import { captureError, logEvent, trackAIUsage } from "@/lib/monitor";
import { z } from "zod";

const GenerateCopySchema = z.object({
  projectId: z.string().cuid(),
  draft: z.string().min(1).max(20_000),
  tone: z.enum(["plain", "professional", "friendly", "technical"]),
  audience: z.enum(["customer", "developer", "internal", "support"]),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const limitResult = await rateLimit(`ai-generate:${session.user.id}:${getClientIP(req)}`, { limit: 10, windowMs: 60 * 1000 });
  if (!limitResult.success) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  let subscriptionId: string | null = null;
  let quotaReserved = false;
  let aiJobId: string | null = null;

  try {
    const parsed = GenerateCopySchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid generation request" }, { status: 400 });
    const { projectId, draft, tone, audience } = parsed.data;

    await requireProjectAccess(projectId, session.user.id, { write: true });

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { workspace: { include: { subscription: true } } },
    });
    if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    const subscription = project.workspace.subscription;
    if (!subscription) {
      return NextResponse.json(
        { error: "This workspace is missing its billing configuration. Please contact support." },
        { status: 409 },
      );
    }

    const reservation = await reserveAIGeneration(subscription);
    if (!reservation.success) {
      return NextResponse.json(
        { error: "AI generation limit reached for the current billing cycle." },
        { status: 429 },
      );
    }
    subscriptionId = subscription.id;
    quotaReserved = true;

    const startTime = Date.now();
    const aiJob = await prisma.aIJob.create({
      data: {
        projectId,
        jobType: "GENERATE_COPY",
        status: "RUNNING",
      },
    });
    aiJobId = aiJob.id;

    const provider = getLLMProvider();
    const result = await provider.generateReleaseCopy({
      draft,
      tone,
      audience,
      projectDescription: project.description,
    });
    const inputTokens = result.usage?.prompt_tokens ?? 0;
    const outputTokens = result.usage?.completion_tokens ?? 0;

    await prisma.aIJob.update({
      where: { id: aiJob.id },
      data: {
        status: "COMPLETED",
        durationMs: Date.now() - startTime,
        modelUsed: process.env.DEFAULT_AI_MODEL || "mock",
        inputTokens,
        outputTokens,
        completedAt: new Date(),
      },
    });

    trackAIUsage(projectId, inputTokens + outputTokens, 0);
    logEvent("ai_copy_generated", {
      projectId,
      jobId: aiJob.id,
      audience,
      tone,
      contentLength: result.content.length,
    });

    return NextResponse.json({ content: result.content });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);

    if (aiJobId) {
      try {
        await prisma.aIJob.update({
          where: { id: aiJobId },
          data: {
            status: "FAILED",
            errorMessage: message,
            completedAt: new Date(),
          },
        });
      } catch (jobError: unknown) {
        captureError(toError(jobError), { aiJobId, operation: "mark_copy_job_failed" });
      }
    }

    if (quotaReserved && subscriptionId) {
      try {
        await releaseAIGeneration(subscriptionId);
      } catch (releaseError: unknown) {
        captureError(toError(releaseError), { subscriptionId, operation: "release_copy_generation" });
      }
    }

    captureError(toError(error), { aiJobId, subscriptionId, operation: "generate_copy" });
    return NextResponse.json({ error: "Unable to generate copy" }, { status: 502 });
  }
}

function toError(error: unknown) {
  return error instanceof Error ? error : new Error(String(error));
}
