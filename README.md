# HRM Software

A cloud-hosted, multi-tenant Human Resource Management System (HRM) platform.

This repository is a pnpm monorepo using a modular monolith architecture.

## Apps

- `apps/web` - Next.js (TypeScript) frontend.
- `apps/api` - NestJS (TypeScript) backend.
- `packages/shared` - Shared TypeScript contracts and utilities.

## Prerequisites

- Node.js 20+ (tested with 24.x)
- pnpm 10+
- PostgreSQL 16+ (local installation or hosted database)

## Setup

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Copy environment variables:

   ```bash
   cp .env.example .env
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

   Edit `.env` and set your Supabase `DATABASE_URL`, a `JWT_SECRET` with at least
   32 characters, and a persistent `FILE_STORAGE_ENCRYPTION_KEY` with 64 hex
   characters.

3. Confirm that the Supabase database host resolves and is reachable from your
   machine. The database URL must include `sslmode=require`.

4. Generate Prisma client and apply pending development migrations:

   ```bash
   pnpm --filter @hrm/api prisma:generate
   pnpm db:migrate:dev
   ```

5. Start development servers:

   ```bash
   pnpm dev
   ```

For separate terminals, ensure PostgreSQL is running and `DATABASE_URL` points
to the development database, apply migrations with `pnpm db:migrate:dev`, then
run `pnpm --filter @hrm/api dev` and `pnpm --filter @hrm/web dev`.

   - Web: http://localhost:3000
   - API: http://localhost:4000
   - API health: http://localhost:4000/health
   - API readiness: http://localhost:4000/health/readiness (503 until PostgreSQL and required schema are ready)

## JWT secret

`JWT_SECRET` must contain at least 32 characters for the current HMAC-SHA256 implementation. Generate one locally without printing an existing secret:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Store the generated value in `.env`. To rotate a secret, replace `JWT_SECRET`, restart the API, and require users to sign in again. Existing access and refresh tokens become invalid after rotation.



- `pnpm dev` - Run web and api in development mode.
- `pnpm build` - Build all packages.
- `pnpm lint` - Lint all packages.
- `pnpm test` - Run tests.
- `pnpm typecheck` - Type check all packages.
- `pnpm db:migrate:dev` - Create/apply development migrations (interactive).
- `pnpm db:migrate:status` - Check migration history against the configured database.
- `pnpm db:migrate:deploy` - Apply committed migrations in deployment environments; run once as a deployment step before starting API instances.

Do not run migrations from API instance startup. Production releases must run `pnpm db:migrate:deploy` once before rolling out API instances. Build runs `prisma generate` before compiling the API, and `apps/api/prisma/migrations` must be present in deployment artifacts.

## Documentation

See `docs/` for project overview, requirements discovery, architecture, implementation plan, and decisions.

## Deploy as one Render web service

The repository includes `render.yaml` for a single Render web service. The Next.js server listens on Render's `PORT`; `/backend/*` and Socket.IO traffic are proxied to the Nest API on private loopback port `4000`. The build command uses Render's installed `pnpm` directly; it must not run `corepack enable`, which tries to replace Render's read-only `/usr/bin/pnpm`.

1. In Render, choose **New → Blueprint** and connect `dev25112006/HRM` on the `main` branch.
2. Set the prompted `DATABASE_URL`, `JWT_SECRET`, `FILE_STORAGE_ENCRYPTION_KEY`, `EMAIL_PROVIDER_API_KEY`, and `EMAIL_FROM` values in Render. Generate a 32-byte JWT secret with `openssl rand -hex 32` and a 32-byte file encryption key with `openssl rand -hex 32`. Create a Resend API key, verify your sender domain in Resend, and set `EMAIL_FROM` to that domain.
3. Create the Blueprint service. Render installs dependencies, builds the shared package/API/web app, applies committed Prisma migrations before deployment, and starts the combined web/API process.

The Blueprint currently uses `https://hrm-s9kf.onrender.com`, the deployed service URL. If Render assigns a different URL, update `CORS_ORIGIN`, `PUBLIC_APP_URL`, `NEXT_PUBLIC_URL`, and `NEXT_PUBLIC_API_BASE_URL` in the Blueprint and service settings, then redeploy. Keep `DATABASE_URL` on the existing Supabase database; the Blueprint does not create or replace the database.

## Status

Initial foundation only. No production authentication, payroll, attendance rules, employee CRUD, or complex workflows are implemented yet.
