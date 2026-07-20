// Inngest client for MergeEcho async jobs (webhooks, AI pipeline, etc.)
// Full usage will be added in Sprint 2 (AI) and Sprint 1 (webhook processing)

import { Inngest } from "inngest"

export const inngest = new Inngest({
  id: "mergeecho",
  // Event key / signing key configured via env in production
})

// Example future function signatures (not wired yet):
//
// export const processSourceEvent = inngest.createFunction(
//   { id: "process-source-event" },
//   { event: "github/pr.merged" },
//   async ({ event, step }) => { ... }
// )
