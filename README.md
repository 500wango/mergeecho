# MergeEcho

AI release notes from merged PRs you can trust.

Turn every merge into a customer-ready update.

## Tech Stack

- Next.js 16 (App Router) + TypeScript + Tailwind
- PostgreSQL + Prisma 7
  - **Local dev**: local Postgres (system or `docker compose`)
  - **Production**: [Neon](https://neon.tech)
- Auth.js (NextAuth v5) + GitHub OAuth
- Inngest
- Stripe

See full details in `docs/MergeEcho_DevPlan.md`, `docs/MergeEcho_PRD_v1.3.md`, and `docs/PRODUCTION_SETUP.md` (for launch).

## Getting Started (Local)

1. **Start the local database** (not Neon)

   ```bash
   docker compose up -d
   # or use system PostgreSQL — keep DATABASE_URL in .env pointed at localhost
   ```

2. **Configure environment**

   ```bash
   cp .env.example .env
   # Edit .env — local Postgres URL only; Neon goes in .env.production for deploy
   # At minimum set AUTH_GITHUB_ID / AUTH_GITHUB_SECRET for login
   ```

3. **Install + generate**

   ```bash
   npm install
   npm run prisma:generate
   npm run db:push
   ```

4. **Run dev server**

   ```bash
   npm run dev
   ```

   Visit http://localhost:3000

## Authentication

- GitHub OAuth (configure OAuth App at https://github.com/settings/applications/new)
- Callback URL: `http://localhost:3000/api/auth/callback/github`

## Current Status (All Sprints Complete)

✅ Sprint 0: Infrastructure, Auth, Data model, Basic UI
✅ Sprint 1: GitHub App integration, Webhooks, Free tools, Marketing
✅ Sprint 2: AI Pipeline, ChangeCandidate generation, Pending dashboard
✅ Sprint 3: Quality Gate, Markdown Editor, Draft management
✅ Sprint 4: Public changelog + RSS, Stripe billing, Publish flow, Limits
✅ Sprint 5: Polish (settings, compensation scan, error states, SEO pages, launch prep, rate limiting, Sentry stubs, E2E setup, env validation, safe Markdown)

**Core loop fully functional**: GitHub merge → AI candidates (with evidence/score) → Edit + Quality Gate → Publish → Public page + RSS

## Launch Readiness
See `docs/LAUNCH_CHECKLIST.md`. Most items complete in dev. Configure production envs (Stripe live, GitHub App, domain) before going live.

## Production deploy (VPS)

- Manual: `docker compose -f docker-compose.prod.yml --env-file .env.production up --build -d` (see `docs/PRODUCTION_SETUP.md`)
- Auto on `main` (self-hosted runner on the same VPS): `docs/SELF_HOSTED_DEPLOY.md`

## Key Commands

- `npm run dev`
- `npm run build`
- `npm run db:studio` — open Prisma Studio
- `npm run db:push`

## Key Commands

- `npm run dev`
- `npm run build`
- `npm run db:studio` — open Prisma Studio
- `npm run db:push`

## Project Documentation

All planning docs live in `/docs`.

## License

Private — early development.


## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
