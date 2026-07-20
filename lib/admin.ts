import "server-only";

/**
 * System administration is deliberately separate from workspace membership.
 * Configure one or more comma-separated addresses in MERGEECHO_ADMIN_EMAILS.
 */
export function isAdminEmail(email: string | null | undefined) {
  if (!email) return false;

  const allowedEmails = (process.env.MERGEECHO_ADMIN_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

  return allowedEmails.includes(email.trim().toLowerCase());
}
