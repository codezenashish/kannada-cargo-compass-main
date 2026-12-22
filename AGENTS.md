# Shrinidhi Packers & Movers — Project Guidelines

This repository is a bilingual (English + Kannada) landing site and enquiry backend for **Shrinidhi Packers & Movers** (Hubballi, Karnataka).
Local project agent skills live in `.agents/skills`.

## Architecture

- **Frontend:** React 19 + Vite SPA (`index.html`, `src/main.tsx`, `src/App.tsx`), Tailwind CSS v4 (`src/styles.css`), custom scoped landing styles (`src/site.css`), feature modules under `src/features/`, shared contracts under `src/shared/`, and a lazy Google Maps component (`src/features/landing/GoogleMapEmbed.tsx`).
- **Backend API:** Hono REST API (`src/server/app.ts`, `api/index.ts`, `src/server/dev.ts`) exposing `GET /api/health` and `POST /api/enquiries`, served on the same origin under `/api/*` via `vercel.json` in production and Vite's dev proxy (`vite.config.ts`) locally.
- **Database:** Drizzle ORM + `postgres` against Supabase PostgreSQL (`src/server/db/schema.ts`, `src/server/db/client.ts`, `src/server/repositories/enquiry.ts`, `src/server/db/migrations/`). Keep runtime `DATABASE_URL` (Transaction Pooler, port 6543, `prepare: false`) separate from `DATABASE_MIGRATION_URL` (Direct/Session Pooler, port 5432).
- **Email:** Resend notification service (`src/server/services/email.ts`) triggered after successful enquiry persistence; email delivery errors must never fail a persisted enquiry response.
- **Package manager & runtime:** `pnpm` (`pnpm@12.29.0`) and Node.js `24.x`.

## Non-Negotiable Constraints

- **Styles:** `src/site.css` is scoped under `.spm` (and imported by `src/styles.css`). Preserve all responsive breakpoints, bilingual EN/KN copy, SEO metadata/JSON-LD in `index.html`, and the Google Map pin in `src/features/landing/location.ts` unless explicitly asked to change them.
- **WhatsApp + Enquiry Flow:** Keep the WhatsApp handoff in `src/features/enquiry/useEnquiryForm.ts` synchronous on user submit without blocking on `/api/enquiries`, while persisting valid enquiries to `/api/enquiries`. Reject invalid payloads and honeypot submissions before any database write or email send.
- **Security:** Never prefix secrets (`DATABASE_URL`, `DATABASE_MIGRATION_URL`, `RESEND_API_KEY`, `EMAIL_FROM`, `OWNER_EMAIL`) with `VITE_`. Never import `src/server/` modules or server SDKs from client or shared code. Tests in `src/test/` may import server modules.
- **Database History:** Do not edit legacy `drizzle/` or `supabase/` artifacts, and never execute destructive migrations without an approved backup and maintenance plan.

## Verification Commands

- `pnpm lint` — ESLint across TS/TSX files
- `pnpm typecheck` — strict TypeScript check (`tsc --noEmit`)
- `pnpm test` — Vitest suite (API, DB integration, Resend email, UI/form tests)
- `pnpm db:check` — Drizzle migration consistency check
- `pnpm build` — production Vite SPA build into `dist/`
