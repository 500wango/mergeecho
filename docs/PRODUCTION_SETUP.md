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

## 4. DB Backups (Self-hosted Postgres on VPS)

Use a simple cron script on the VPS:

Create `scripts/backup-db.sh`:
```bash
#!/bin/bash
DATE=$(date +%F_%H-%M)
BACKUP_DIR="/backups"
mkdir -p $BACKUP_DIR
docker exec mergeecho-db-prod pg_dump -U $POSTGRES_USER -d $POSTGRES_DB > $BACKUP_DIR/backup_$DATE.sql
# Keep only last 7 days
find $BACKUP_DIR -name "backup_*.sql" -mtime +7 -delete
# Optional: rsync or upload to S3 / external storage
```

Make executable and add to crontab:
```bash
chmod +x scripts/backup-db.sh
crontab -e
# Add: 0 3 * * * /path/to/scripts/backup-db.sh
```

Store offsite if possible. Test restore procedure:
```bash
docker exec -i mergeecho-db-prod psql -U user -d db < backup.sql
```

Add `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` to your .env.production.

## 5. Full error monitoring (Sentry DSN)

- Sign up at sentry.io and create a Next.js project.
- Copy DSN.
- Set in production env (in .env.production):
  ```
  SENTRY_DSN=https://xxx@yyy.ingest.sentry.io/123
  NEXT_PUBLIC_SENTRY_DSN=https://xxx@yyy.ingest.sentry.io/123
  ```
- Added to `lib/env.ts` schema.
- Sentry configs (`sentry.*.config.ts`) already read the DSNs.
- `lib/monitor.ts` uses `captureError` and breadcrumbs.
- Used in AI pipeline, Inngest, publish, webhooks.
- For production: disable `debug: true`, adjust sample rates if needed.
- Monitor dashboard for errors, performance, replays.

Current status: Stubs upgraded to full by adding DSN support in env.

**For VPS:** Just put in .env.production and restart the container/app. Sentry will auto-capture.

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
- Use Mock LLM when no OPENAI key (see `lib/ai.ts`).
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
3. Clone repo, create `.env.production` with all secrets (use production values).
4. Use `docker-compose.prod.yml` (see root of project):
   ```bash
   cp .env.production .env
   docker compose -f docker-compose.prod.yml up --build -d
   ```
5. Install cloudflared and run tunnel for public access.
6. Update GitHub App, Stripe, Inngest dashboard with the public tunnel URL.
7. Run migrations: `docker compose -f docker-compose.prod.yml exec app npx prisma migrate deploy`
8. Test: Trigger a test PR merge and confirm its candidate appears. The Inngest endpoint also runs a daily compensation scan at 02:15 UTC.
9. Set up cron for database backups. `npm run scan:compensation` remains available for an on-demand manual reconciliation.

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
