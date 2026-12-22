# Shrinidhi Packers & Movers

Bilingual (English & Kannada) web application and enquiry backend for **Shrinidhi Packers & Movers** in Hubballi, Karnataka.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, scoped landing-page CSS
- **Backend API:** Hono REST API (`api/index.ts`, `src/server/app.ts`)
- **Source layout:** Landing, enquiry and language modules live under `src/features/`. Shared contracts live under `src/shared/`, and backend modules live under `src/server/`.
- **Validation:** Zod (`src/shared/enquiry.ts`)
- **Database:** Drizzle ORM + `postgres` (`postgres.js`) with Supabase PostgreSQL (`src/server/db/`)
- **Email:** Resend (`src/server/services/email.ts`)
- **Deployment:** Single-project Vercel deployment (`vercel.json` + `dist/` + `/api/index`)
- **Package Manager:** pnpm (`pnpm@12.29.0`, Node.js `24.x`)

## Prerequisites

- Node.js `24.x`
- pnpm `12.x` (`corepack enable` or standalone `pnpm`)

## Getting Started

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Create a local `.env` from `.env.example` and fill in your server-only values:

   ```bash
   cp .env.example .env
   ```

   Required server variables:
   - `DATABASE_URL` — Supabase Transaction Pooler URL (port `6543`, `sslmode=require`) for runtime queries
   - `DATABASE_MIGRATION_URL` — Supabase Direct or Session Pooler URL (port `5432`, `sslmode=require`) for `drizzle-kit`
   - `RESEND_API_KEY`, `EMAIL_FROM`, `OWNER_EMAIL` — Resend transactional email configuration
   - `CORS_ORIGIN`, `PORT` — local development API settings (`http://localhost:5173`, `3001`)

   > Never prefix server secrets with `VITE_`.

3. Run frontend and Hono backend concurrently:

   ```bash
   pnpm dev
   ```

   Vite serves the SPA at `http://localhost:5173` and proxies `/api/*` to the Hono dev server on `http://127.0.0.1:3001`.

## Available Scripts

| Command          | Description                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------ |
| `pnpm dev`       | Run Vite frontend and Hono API server concurrently                                         |
| `pnpm dev:web`   | Run Vite dev server only                                                                   |
| `pnpm dev:api`   | Run Hono API dev server (`tsx watch src/server/dev.ts`)                                        |
| `pnpm build`     | Build production SPA into `dist/`                                                          |
| `pnpm preview`   | Preview production frontend build                                                          |
| `pnpm lint`      | Run ESLint + Prettier checks                                                               |
| `pnpm format`    | Format repository files with Prettier                                                      |
| `pnpm typecheck` | Run TypeScript typechecking (`tsc --noEmit`)                                               |
| `pnpm test`      | Run Vitest unit, API, email, and PostgreSQL integration tests                              |
| `pnpm test:e2e`  | Run Playwright end-to-end tests against production `dist/`, Vite proxy, Hono, and Postgres |
| `pnpm db:check`  | Verify Drizzle migration history against `src/server/db/schema.ts`                             |
| `pnpm db:verify` | Run read-only schema/RLS/privilege verification (`--strict` requires migration `0001`)     |
| `pnpm env:check` | Validate deployment environment variables without exposing secrets                         |

## API Endpoints

- `GET /api/health` — Returns service and database connectivity status (`200` when healthy, `503` when degraded)
- `POST /api/enquiries` — Validates enquiry input via Zod, rejects invalid/honeypot (`trap`) submissions, persists idempotently to `moving_enquiries`, enforces distributed rate limits, and dispatches an owner notification email via Resend

## Deployment (Vercel)

`vercel.json` configures single-project deployment (`framework: "vite"`, `installCommand: "pnpm install --frozen-lockfile"`, `buildCommand: "pnpm build"`, `outputDirectory: "dist"`):

- Static frontend build output in `dist/` with strict CSP, HSTS, and security headers
- Serverless Hono API entrypoint at `api/index.ts` (`maxDuration: 10`) routed from `/api/:path*` -> `/api/index`
- SPA fallback rewrite from non-`/api` routes to `/index.html`

Configure `DATABASE_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, `OWNER_EMAIL`, and `CORS_ORIGIN` (plus optional `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` and external `DATABASE_MIGRATION_URL`) per [PRODUCTION_CHECKLIST.md](docs/PRODUCTION_CHECKLIST.md) before deploying.

See the [refactor report](docs/REFACTOR_REPORT.md) for the source layout, cleanup details and verification results.
