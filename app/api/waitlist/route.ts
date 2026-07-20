import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const WaitlistSchema = z.object({
  email: z.string().trim().email().max(320),
  name: z.string().trim().max(100).optional(),
  company: z.string().trim().max(120).optional(),
  interestedPlan: z.enum(["free", "starter", "pro", "team"]).optional(),
  notes: z.string().trim().max(500).optional(),
  source: z.string().max(50).optional(),
});

export async function GET() {
  try {
    const count = await prisma.waitlist.count();
    // Return total + breakdown for internal insight (safe for now)
    const byPlan = await prisma.waitlist.groupBy({
      by: ["interestedPlan"],
      _count: { interestedPlan: true },
    });

    return NextResponse.json({
      total: count,
      byPlan: byPlan.map((p) => ({
        plan: p.interestedPlan || "unspecified",
        count: p._count.interestedPlan,
      })),
    });
  } catch (err) {
    console.error("Waitlist count error", err);
    return NextResponse.json({ total: 0 }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const parsed = WaitlistSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 });
  }

  const { email, name, company, interestedPlan, notes, source } = parsed.data;

  try {
    await prisma.waitlist.upsert({
      where: { email: email.toLowerCase() },
      update: {
        name: name || undefined,
        company: company || undefined,
        interestedPlan: interestedPlan ?? undefined,
        notes: notes || undefined,
        source: source ?? undefined,
      },
      create: {
        email: email.toLowerCase(),
        name,
        company,
        interestedPlan,
        notes,
        source,
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Waitlist error", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
