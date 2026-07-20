import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { z } from "zod";

const PortalSchema = z.object({ workspaceId: z.string().cuid() });

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = PortalSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid billing request" }, { status: 400 });

  const workspace = await prisma.workspace.findFirst({
    where: { id: parsed.data.workspaceId, ownerId: session.user.id },
    include: { subscription: true },
  });
  const customerId = workspace?.subscription?.stripeCustomerId;
  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  if (!customerId) return NextResponse.json({ error: "No Stripe customer found for this workspace" }, { status: 400 });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) return NextResponse.json({ error: "Application URL is not configured" }, { status: 503 });

  const portalSession = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${appUrl}/dashboard/billing?workspace=${workspace.id}`,
  });

  return NextResponse.json({ url: portalSession.url });
}
