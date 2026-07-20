#!/usr/bin/env tsx
/**
 * Daily Compensation Scan Script (Sprint 5.1)
 * Optional manual fallback for the Inngest daily compensation job.
 * Scans all active integrations for missed merged PRs in last 7 days.
 *
 * Note: Uses dynamic import + --conditions=node because the project uses
 * Next.js "bundler" moduleResolution + octokit which has strict "exports".
 */

import { prisma } from '../lib/prisma';

async function runCompensationScan() {
  console.log('[Compensation] Starting daily scan...');

  // Early guard: if critical GitHub config missing, we can still run but will fail later on actual calls
  if (!process.env.GITHUB_APP_ID || !process.env.GITHUB_APP_PRIVATE_KEY) {
    console.warn('[Compensation] GITHUB_APP_ID or GITHUB_APP_PRIVATE_KEY not set. Scan will fail when trying to authenticate.');
  }

  const { runCompensationScan } = await import('../lib/compensation');
  const result = await runCompensationScan();
  for (const scan of result.results) {
    if (scan.error) console.error(`[Compensation] Error for ${scan.repository}:`, scan.error);
    if (scan.queued > 0) console.log(`[Compensation] Queued ${scan.queued} PR(s) for ${scan.repository}`);
  }
  console.log(`[Compensation] Scan complete. Queued ${result.queued} missed PRs across ${result.integrations} integrations.`);
  await prisma.$disconnect();
}

runCompensationScan().catch(console.error);
