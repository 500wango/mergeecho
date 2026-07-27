export const INITIAL_BACKFILL_LOOKBACK_DAYS = 90;
export const INITIAL_BACKFILL_MAX_PULL_REQUESTS = 10;

/** Keep first-run automation within both the product promise and AI quota. */
export function getInitialBackfillLimit(remainingGenerations?: number | null) {
  if (remainingGenerations === undefined || remainingGenerations === null) {
    return INITIAL_BACKFILL_MAX_PULL_REQUESTS;
  }

  return Math.max(0, Math.min(INITIAL_BACKFILL_MAX_PULL_REQUESTS, Math.floor(remainingGenerations)));
}
