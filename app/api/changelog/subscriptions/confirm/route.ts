import { prisma } from "@/lib/prisma";
import { verifySubscriptionToken } from "@/lib/subscription-token";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") || "";
  const subscriberId = verifySubscriptionToken(token, "confirm");
  if (!subscriberId) return new NextResponse("Invalid subscription link", { status: 400 });

  const subscriber = await prisma.changelogSubscriber.findUnique({
    where: { id: subscriberId },
    include: { project: { select: { slug: true } } },
  });
  if (!subscriber) return new NextResponse("Subscription not found", { status: 404 });

  await prisma.changelogSubscriber.update({
    where: { id: subscriber.id },
    data: { status: "ACTIVE", verifiedAt: new Date() },
  });
  return NextResponse.redirect(new URL(`/changelog/${subscriber.project.slug}?subscription=confirmed`, request.url));
}
