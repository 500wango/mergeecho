import { createHmac, timingSafeEqual } from "node:crypto";

type SubscriptionTokenPurpose = "confirm" | "unsubscribe";

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET is required for subscription links");
  return value;
}

function signature(subscriberId: string, purpose: SubscriptionTokenPurpose) {
  return createHmac("sha256", secret()).update(`${purpose}:${subscriberId}`).digest("base64url");
}

export function createSubscriptionToken(subscriberId: string, purpose: SubscriptionTokenPurpose) {
  return `${subscriberId}.${signature(subscriberId, purpose)}`;
}

export function verifySubscriptionToken(token: string, purpose: SubscriptionTokenPurpose) {
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;
  const subscriberId = token.slice(0, separator);
  const supplied = Buffer.from(token.slice(separator + 1));
  const expected = Buffer.from(signature(subscriberId, purpose));
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
  return subscriberId;
}
