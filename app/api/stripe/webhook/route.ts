import { NextRequest, NextResponse } from "next/server";
import { FREE_AI_LIMIT, PLAN_LIMITS, planFromPriceId, stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || "";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const headerList = await headers();
  const sig = headerList.get("stripe-signature")!;

  let event: ReturnType<typeof stripe.webhooks.constructEvent>;
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
  } catch (error: unknown) {
    console.error("Webhook signature verification failed.", error);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const workspaceId = session.metadata?.workspaceId;
    const plan = session.metadata?.plan || "STARTER";

    if (workspaceId) {
      const normalizedPlan = normalizePlan(plan);
      if (!normalizedPlan) return NextResponse.json({ error: "Unknown plan metadata" }, { status: 400 });
      await prisma.subscription.upsert({
        where: { workspaceId },
        create: {
          workspaceId,
          stripeCustomerId: session.customer as string,
          stripeSubscriptionId: session.subscription as string,
          plan: normalizedPlan,
          aiGenerationsLimit: PLAN_LIMITS[normalizedPlan],
          billingCycleStart: new Date(),
        },
        update: {
          stripeSubscriptionId: session.subscription as string,
          plan: normalizedPlan,
          aiGenerationsUsed: 0,
          aiGenerationsLimit: PLAN_LIMITS[normalizedPlan],
          billingCycleStart: new Date(),
          status: "active",
        },
      });
    }
  }

  if (event.type === "customer.subscription.updated") {
    const subscription = event.data.object;
    const plan = planFromPriceId(subscription.items.data[0]?.price.id || "");
    if (!plan) return NextResponse.json({ error: "Unknown Stripe price" }, { status: 400 });
    await prisma.subscription.updateMany({
      where: { stripeSubscriptionId: subscription.id },
      data: {
        status: subscription.status,
        plan,
        aiGenerationsLimit: PLAN_LIMITS[plan],
      },
    });
  }

  if (event.type === "customer.subscription.deleted") {
    const subscription = event.data.object;
    await prisma.subscription.updateMany({
      where: { stripeSubscriptionId: subscription.id },
      data: {
        stripeSubscriptionId: null,
        plan: "FREE",
        aiGenerationsLimit: FREE_AI_LIMIT,
        aiGenerationsUsed: 0,
        billingCycleStart: new Date(),
        status: "canceled",
      },
    });
  }

  return NextResponse.json({ received: true });
}

function normalizePlan(plan: string) {
  const upper = plan.toUpperCase();
  return upper === "STARTER" || upper === "PRO" || upper === "TEAM" ? upper : null;
}
