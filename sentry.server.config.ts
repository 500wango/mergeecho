// This file configures the initialization of Sentry on the server.
// The config you add here will be used whenever Sentry is initialized on the server.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.SENTRY_DSN,

  tracesSampleRate: Number(
    process.env.SENTRY_TRACES_SAMPLE_RATE || (process.env.NODE_ENV === "production" ? "0.1" : "1"),
  ),

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,
});
