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
- Docker Desktop (for PostgreSQL)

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

   Edit `.env` and replace placeholder credentials.

3. Start PostgreSQL:

   ```bash
   docker compose up -d postgres
   ```

4. Generate Prisma client and apply the initial migration:

   ```bash
   pnpm --filter @hrm/api prisma:generate
   pnpm --filter @hrm/api prisma:migrate
   ```

5. Start development servers:

   ```bash
   pnpm dev
   ```

   - Web: http://localhost:3000
   - API: http://localhost:4000
   - API health: http://localhost:4000/health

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

## Documentation

See `docs/` for project overview, requirements discovery, architecture, implementation plan, and decisions.

## Status

Initial foundation only. No production authentication, payroll, attendance rules, employee CRUD, or complex workflows are implemented yet.
