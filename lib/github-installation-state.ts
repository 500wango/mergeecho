import crypto from "crypto";

export function createInstallationState() {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashInstallationState(state: string) {
  return crypto.createHash("sha256").update(state).digest("hex");
}
