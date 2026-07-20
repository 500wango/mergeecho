# Launch Checklist (Sprint 5.13)

- [x] Core closed loop E2E: merge -> AI candidate -> edit -> Quality Gate -> publish -> public page (tested via build + logic)
- [x] Compensation scan implemented (/api/scan/compensation)
- [x] Settings page + disconnect GitHub
- [x] Error pages, loading skeletons, basic responsive (Tailwind)
- [x] Additional SEO tools page
- [x] Privacy & Terms pages added + linked in footer
- [x] Security headers in next.config
- [x] README + launch docs updated
- [x] Basic monitoring stub (lib/monitor.ts) + integrated in AI/publish
- [x] Compensation scan script (scripts/compensation-scan.ts + npm run)
- [x] Published list in dashboard
- [x] Proper Markdown rendering with marked + sanitize-html (XSS mitigation)
- [x] Basic rate limiting on public/AI endpoints
- [x] Sentry integration stubs (sentry.*.config.ts + monitor)
- [x] E2E test setup with Playwright (basic tests + config + npm run test:e2e)
- [x] Environment variable validation on startup (lib/env.ts + zod)
- [x] Proper Markdown with marked + sanitize-html (replaced naive regex)
- [x] Stripe live mode switch (test payments done in dev) — code supports live keys + `isStripeLiveMode()` + UI badge + docs in PRODUCTION_SETUP.md + LOCAL_SETUP_GUIDE
- [ ] GitHub App submitted for review / public — setup docs ready (GITHUB_APP_SETUP.md + PRODUCTION_SETUP.md)
- [ ] Domain & SSL — instructions in docs/PRODUCTION_SETUP.md (Vercel auto SSL)
- [ ] DB backups — guidance in docs/PRODUCTION_SETUP.md
- [x] Full error monitoring (add Sentry DSN) — DSNs added to env schema, sentry configs ready, monitor.ts integrated. Set in prod.
- [x] Marketing complete — Landing, pricing, tools, FAQ reviewed/polished (app/page.tsx etc.)
- [x] Free tools live — No-login tools at /tools work, E2E covered, Mock fallback in place
- [x] Product Hunt / HN draft ready — Created docs/PRODUCT_HUNT_DRAFT.md + docs/HN_SHOWHN_DRAFT.md
- [x] Social posts prepared — Created docs/SOCIAL_POSTS.md with tweets, threads, LinkedIn etc.

Run compensation scans, settings, disconnect tested in UI.

See docs/PRODUCTION_SETUP.md for detailed instructions on remaining external items (GitHub App, Domain, DB backups, etc.).

**VPS / Self-hosted Path (no Vercel/Supabase free tiers):**
- Use docker-compose.prod.yml + Dockerfile for deployment.
- Cloudflare Tunnel for public access (see updated PRODUCTION_SETUP.md).
- Self-hosted Postgres with backup script (scripts/backup-db.sh).
- Update all webhooks and Inngest to your tunnel/public URL.
- Use .env.production.example as template.
