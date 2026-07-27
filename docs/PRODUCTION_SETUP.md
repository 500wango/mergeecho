# Production / Launch Setup Guide

This complements LOCAL_SETUP_GUIDE.md. Use for going live.

## 1. Stripe Live Mode Switch

- In Stripe Dashboard, switch to **Live** mode.
- Create real products and prices for Starter / Pro / Team (monthly + yearly).
- Copy the **live** Price IDs (start with `price_...` not test).
- Update `.env` (or Vercel env vars):
  ```
  STRIPE_SECRET_KEY=sk_live_...
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
  STRIPE_WEBHOOK_SECRET=whsec_...   # From live webhook endpoint
  STRIPE_STARTER_MONTHLY=price_xxx
  ... (all six)
  ```
- Redeploy.
- In code, `lib/stripe.ts` exports `isStripeLiveMode()` which is used in billing UI to show "LIVE" badge.
- Test a real subscription end-to-end before public launch.
- Webhook endpoint must be configured in live mode too (`/api/stripe/webhook`).

**Checklist item**: Stripe live mode switch — handled (code + docs support ready).

## 2. GitHub App submitted for review / public

- Use the GitHub App you created (see `docs/GITHUB_APP_SETUP.md`).
- To make public:
  1. In GitHub App settings → "Make this GitHub App public" (or submit for review if required).
  2. Fill "Privacy policy URL" and "Terms of service URL" (link to your /privacy and /terms).
  3. Provide a clear description and screenshots.
- For production webhook: set to your real domain.
- Update `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY` (PEM), `GITHUB_WEBHOOK_SECRET` to production values.
- The app can be installed by any user once public.

**Next step for user**: Log into GitHub and submit the app for public listing / review.

## 3. Domain & SSL (VPS / Self-hosted)

Since we're self-hosting (no Vercel free tier):

**Option A: Cloudflare Tunnel (easiest, recommended for start)**
- Install `cloudflared` on your VPS.
- Run: `cloudflared tunnel --url http://localhost:3000`
- Use the provided `https://xxx.trycloudflare.com` as temporary public URL.
- Update all webhooks and `NEXT_PUBLIC_APP_URL`.
- For custom domain: Buy a cheap domain, point DNS to Cloudflare, then configure Tunnel with custom hostname (requires Cloudflare account).

**Option B: Caddy / Nginx + Domain**
- Install Caddy on VPS for automatic HTTPS.
- Example Caddyfile:
  ```
  yourdomain.com {
      reverse_proxy localhost:3000
  }
  ```
- Point domain A record to VPS IP.
- Update `NEXT_PUBLIC_APP_URL=https://yourdomain.com`

Also update:
- GitHub App webhook URL: `https://yourdomain.com/api/webhook/github`
- Stripe webhook: `https://yourdomain.com/api/stripe/webhook`
- Inngest serve URL in dashboard: `https://yourdomain.com/api/inngest`

## 4. Database: Neon (production) + backups

**Strategy**
- **Local development**: local PostgreSQL (see `docs/LOCAL_SETUP_GUIDE.md`, `.env`)
- **Production**: [Neon](https://console.neon.tech) managed Postgres (`.env.production`)

### Create Neon project

1. Sign up / log in at https://console.neon.tech
2. Create a project (region close to your VPS/users)
3. Open **Connection details** and copy:
   - **Pooled** connection string → `DATABASE_URL` (host contains `-pooler`) — used by the app
   - **Direct** connection string → `DIRECT_URL` (no `-pooler`) — used by Prisma migrations / optional `pg_dump`
4. Keep Neon-recommended `sslmode=require` on both URLs. The app removes that libpq option before configuring Node `pg` with full CA verification.
5. Quote both values in `.env.production`; copied Neon URLs may contain `&channel_binding=require`

Example (shape only):

```env
DATABASE_URL="postgresql://USER:PASSWORD@ep-xxxx-pooler.region.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
DIRECT_URL="postgresql://USER:PASSWORD@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
```

The repository includes versioned Prisma migrations, including distributed rate-limit buckets and changelog email subscriptions. Run them through the dedicated Docker target if you need to initialize or update the database manually:

```bash
docker compose -f docker-compose.prod.yml \
  --env-file .env.production \
  run --build --rm migrate
```

The normal `docker compose up` command also runs this idempotent migration job before starting the app. It does not require Node, npm, Prisma, or PostgreSQL tools on the VPS host. There is no Postgres server container; Neon remains external.

### Backups

Neon provides automated backups / point-in-time recovery (plan-dependent). Enable or verify backups in the Neon console.

Optional extra dump via `scripts/backup-db.sh`. The script asks Compose to load `.env.production` and runs `pg_dump` inside a PostgreSQL client container, preferring `DIRECT_URL` when set:

```bash
chmod +x scripts/backup-db.sh
./scripts/backup-db.sh

# Optional destinations/client overrides:
BACKUP_DIR=/srv/mergeecho-backups \
PG_DUMP_IMAGE=postgres:17-alpine \
ENV_FILE=/path/to/mergeecho/.env.production \
./scripts/backup-db.sh
```

Use a `PG_DUMP_IMAGE` major version that is the same as or newer than the Neon PostgreSQL version. The default is `postgres:17-alpine`. Dumps are written as `backup_YYYY-MM-DD_HH-MM-SS.sql.gz`; no host `pg_dump` installation is needed.

Cron example:

```bash
# 0 3 * * * ENV_FILE=/path/to/mergeecho/.env.production BACKUP_DIR=/srv/mergeecho-backups /path/to/mergeecho/scripts/backup-db.sh
```

## 5. Full error monitoring (Sentry DSN)

- Sign up at sentry.io and create a Next.js project.
- Copy DSN.
- Set in production env (in .env.production):
  ```
  SENTRY_DSN=https://xxx@yyy.ingest.sentry.io/123
  NEXT_PUBLIC_SENTRY_DSN=https://xxx@yyy.ingest.sentry.io/123
  SENTRY_TRACES_SAMPLE_RATE=0.1
  ```
- Added to `lib/env.ts` schema.
- Sentry configs (`sentry.*.config.ts`) already read the DSNs.
- `lib/monitor.ts` uses `captureError` and breadcrumbs.
- Used in AI pipeline, Inngest, publish, webhooks.
- Production defaults to a 0.1 trace sample rate. Override it only after checking Sentry volume and cost.
- Monitor dashboard for errors, performance, replays.

Current status: Stubs upgraded to full by adding DSN support in env.

**For VPS:** Just put in .env.production and restart the container/app. Sentry will auto-capture.

## 5.1 Changelog email delivery

MergeEcho uses Resend for double opt-in changelog subscriptions and release notifications. Verify your sending domain in Resend, then configure:

```env
RESEND_API_KEY=re_xxx
EMAIL_FROM="MergeEcho Updates <updates@your-domain.com>"
```

The publish flow queues an Inngest delivery event. Sent messages are recorded per subscriber and release, retries skip successful deliveries, and a 15-minute reconciliation job catches publish events that could not be queued. Test confirmation, release delivery, and unsubscribe links before launch.

## 5.2 Startup validation and rate limiting

- `instrumentation.ts` validates all production secrets before the server accepts traffic. Missing auth, GitHub, Stripe, AI, Inngest, Sentry, or email configuration stops startup.
- AI copy generation and public email subscription use PostgreSQL-backed fixed-window limits. Apply all migrations before starting the app.
- `x-forwarded-for` uses the closest proxy's appended hop. Configure the VPS so clients cannot bypass the trusted reverse proxy and reach the app port directly.

## 6. Marketing complete

- Landing page (`app/page.tsx`): Hero, trust bar, how it works, free tools, trust layer, pricing embed, FAQ — reviewed and solid.
- Pricing (`/pricing`, `components/PricingCards.tsx`)
- Tools pages (`/tools` and sub)
- Legal pages done.
- SEO: metadata, sitemaps if needed, public changelogs.
- Polish suggestions done: added clear CTAs, evidence of trust.

Mark as ready after final review of copy.

## 7. Free tools live

- `/tools` and generators work without login.
- Local development can use the Mock LLM without an API key. Production startup fails unless OpenAI or DeepSeek is configured.
- No account required for basic usage.
- Privacy note displayed.
- Tested in E2E.
- Ready for traffic.

## 8. Product Hunt / HN draft ready

See separate files:
- `docs/PRODUCT_HUNT_DRAFT.md`
- `docs/HN_SHOWHN_DRAFT.md`

## 9. Social posts prepared

See `docs/SOCIAL_POSTS.md`

## Additional Production Notes (VPS Self-host)

### Deployment Steps on VPS + Cloudflare Tunnel

1. **Provision VPS** (Hetzner CX22 or better, 4GB+ RAM recommended).
2. Install Docker + Docker Compose.
3. Create a **Neon** project and copy pooled + direct connection strings (see §4).
4. Clone repo, create `.env.production` from `.env.production.example` with all secrets (including Neon `DATABASE_URL`).
5. Build and start the app. Compose runs `prisma migrate deploy` in its dedicated container first, then starts the app only after migrations succeed:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.production up --build -d
   ```
6. Check `docker compose -f docker-compose.prod.yml ps -a`; the migration service must show exit code 0 and the app must be running.
7. Install cloudflared and run tunnel for public access.
8. Update GitHub App, Stripe, and Inngest with the public tunnel URL.
9. Configure Inngest before syncing the URL:
   - In [Inngest Cloud](https://app.inngest.com), switch to the **Production** environment.
   - Open **Manage/Keys** (or the app's **Keys** page) and copy both the **Event Key** and **Signing Key**.
   - Put them in `.env.production` as `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY`, then recreate the app container:
     ```bash
     docker compose -f docker-compose.prod.yml --env-file .env.production up -d --force-recreate app
     ```
   - In **Apps**, choose **Sync App** and use `https://your-domain.com/api/inngest`.
   - A plain unauthenticated `curl` to this URL returning `401 Unauthorized` is expected; Inngest's signed sync request should succeed after the keys are configured.
10. Test: Trigger a test PR merge and confirm its candidate appears. The Inngest endpoint also runs a daily compensation scan at 02:15 UTC.
11. Confirm Neon backups in the console; optionally schedule `scripts/backup-db.sh`. `npm run scan:compensation` remains available for on-demand reconciliation.
12. **Optional — auto deploy on push to `main`:** install a GitHub Actions self-hosted runner on this same VPS and use `.github/workflows/deploy.yml`. Full steps: [`docs/SELF_HOSTED_DEPLOY.md`](./SELF_HOSTED_DEPLOY.md).

### Environment
- Use `.env.production` (never commit).
- For Inngest Cloud: Ensure your /api/inngest endpoint is publicly reachable.
- Stripe: Switch to live keys + update webhooks.
- GitHub App: Use production keys + update webhook.

Run `npm run build` and `npm run test:e2e` (if possible on VPS) before going live.

After deploy: Test full loop with a real GitHub PR merge.

Monitor first users closely. Use Sentry.

Compensation scan: The Inngest daily job is the default. Use `npm run scan:compensation` only for on-demand diagnosis or recovery.

Update this file as you complete items.
