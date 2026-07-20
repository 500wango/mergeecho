import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { FREE_AI_LIMIT, isConfiguredPriceId, priceForPlan, stripe } from "@/lib/stripe";
import { z } from "zod";

const CheckoutSchema = z.object({
  workspaceId: z.string().cuid(),
  plan: z.enum(["starter", "pro", "team"]),
  interval: z.enum(["monthly", "yearly"]).default("monthly"),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = CheckoutSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid checkout request" }, { status: 400 });
  const { workspaceId, plan, interval } = parsed.data;

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const workspace = await prisma.workspace.findFirst({
    where: { id: workspaceId, ownerId: user.id },
    include: { subscription: true },
  });

  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

  const paidPlan = plan.toUpperCase() as "STARTER" | "PRO" | "TEAM";
  const priceId = priceForPlan(paidPlan, interval);
  if (!isConfiguredPriceId(priceId)) {
    return NextResponse.json({ error: "Stripe price IDs are not configured" }, { status: 503 });
  }

  // Create Stripe customer if needed
  let customerId = workspace.subscription?.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      metadata: { workspaceId: workspace.id },
    });
    customerId = customer.id;
    await prisma.subscription.upsert({
      where: { workspaceId: workspace.id },
      create: {
        workspaceId: workspace.id,
        stripeCustomerId: customerId,
        plan: "FREE",
        aiGenerationsLimit: FREE_AI_LIMIT,
        billingCycleStart: new Date(),
      },
      update: { stripeCustomerId: customerId },
    });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) return NextResponse.json({ error: "Application URL is not configured" }, { status: 503 });

  const checkoutSession = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    payment_method_types: ["card"],
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${appUrl}/dashboard/billing?workspace=${workspace.id}&success=true`,
    cancel_url: `${appUrl}/pricing?canceled=true`,
    metadata: { workspaceId: workspace.id, plan: paidPlan },
    subscription_data: { metadata: { workspaceId: workspace.id, plan: paidPlan } },
    allow_promotion_codes: true,
  });

  return NextResponse.json({ url: checkoutSession.url });
}
