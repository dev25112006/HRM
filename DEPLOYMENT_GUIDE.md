# HRM Software - Deployment Guide

## Target Deployment Platforms

- **Frontend**: Next.js → Vercel
- **Backend**: NestJS → Render
- **Database**: PostgreSQL → Render PostgreSQL

## Environment Configuration

### 1. Environment Variables

Copy `.env.production.example` to `.env` and fill in real values:

```bash
cp .env.production.example .env
```

Required production settings include:
- `DATABASE_URL` - PostgreSQL connection string from the database provider
- `JWT_SECRET` - Generate with `openssl rand -hex 32`
- `DOCUMENT_STORAGE_ENCRYPTION_KEY` - Generate a unique 32-byte hex key, for example with `openssl rand -hex 32`
- `CORS_ORIGIN` - Exact frontend origin(s), comma-separated
- `NEXT_PUBLIC_API_BASE_URL` and `PUBLIC_APP_URL` - Public API and frontend origins
- `DOCUMENT_STORAGE_DIR` - Durable private storage mounted for the API

The API currently supports an optional provider-independent email relay via
`EMAIL_PROVIDER_URL` and `EMAIL_PROVIDER_API_KEY`. Configure a reachable relay
before relying on password reset or invitation email delivery.

### Demo accounts

Demo login is disabled by default. To enable it in a non-production environment, set
`DEMO_MODE_ENABLED=true` and configure the four server-side demo account email
variables: `DEMO_PLATFORM_ADMIN_EMAIL`, `DEMO_ORG_ADMIN_EMAIL`,
`DEMO_HR_MANAGER_EMAIL`, and `DEMO_EMPLOYEE_EMAIL`. Keep all four identities
dedicated to the demo; tenant accounts must belong only to the `hrm-demo`
organization.

Production demo login remains disabled unless both `DEMO_MODE_ENABLED=true` and
`DEMO_MODE_ALLOW_PRODUCTION=true` are explicitly set. Only enable it for an
isolated demo environment with no customer data. Demo passwords are used only by
the local provisioning command and are not needed by the running API.

Provisioning is intentionally restricted to `NODE_ENV=development` and the
local PostgreSQL database named `hrm_dev`. Set four distinct emails and
strong, unique passwords (at least 12 characters) in
`apps/api/.env.demo-accounts.local`, then run this from PowerShell:

```powershell
$env:NODE_ENV='development'; pnpm --filter @hrm/api demo:seed
```

The script is repeatable and creates only missing demo records. It refuses to
overwrite accounts, roles, or the reserved demo organization when their state
does not match the expected mapping. It does not run migrations or modify
customer records.

### 2. PostgreSQL Configuration

The project uses Docker Compose for development:

```bash
docker compose up -d postgres
```

For production Render PostgreSQL:
- Create a PostgreSQL database on Render
- Update `DATABASE_URL` in `.env` to point to the Render PostgreSQL endpoint
- Run Prisma migrations (see below)

### 3. Prisma Migration Deployment

#### Development (Docker):
```bash
pnpm db:up
pnpm --filter @hrm/api prisma:generate
pnpm db:migrate:dev
```

#### Production (Render):
```bash
# 1. Set the DATABASE_URL environment variable to your Render PostgreSQL connection string
# 2. Run migrations via Render's CLI or Docker
pnpm db:migrate:deploy
pnpm --filter @hrm/api build
```

Run the deployment migration command once per release, before starting or replacing API instances. API instances do not run migrations at startup. The build generates Prisma Client, and deployment artifacts must include `apps/api/prisma/migrations`. Use `GET /health` for process liveness and `GET /health/readiness` for database connectivity plus required commerce schema readiness; readiness returns 503 until both checks pass.

### 4. Frontend (Vercel)

The Next.js app is configured for Vercel:

```bash
# Install dependencies
pnpm install

# Build for production
pnpm build

# Deploy to Vercel
vercel
vercel --prod
```

Vercel will automatically use the `NEXT_PUBLIC_*` environment variables from the dashboard.

### 5. Backend (Render)

The NestJS app is configured for Render:

```bash
# Install dependencies
pnpm install

# Build the production bundle
pnpm build

# Start the server
node dist/main
```

Render will use the environment variables from the dashboard.

### 6. CORS Configuration

The CORS origin is configured in the `.env` file:
- `CORS_ORIGIN=http://localhost:3000` (development)
- `CORS_ORIGIN=https://your-domain.com` (production)

Update the `API_HOST` and `CORS_ORIGIN` variables based on your deployment setup.

### 7. Email Provider

Email delivery uses the configured provider-independent HTTP relay. Set
`EMAIL_PROVIDER_URL` and `EMAIL_PROVIDER_API_KEY`, then verify delivery from a
non-production environment. Without these settings, password reset delivery
and other email-dependent workflows are not production-ready.

### 8. Payment Gateway

The implemented checkout flow is sandbox-only and uses the application webhook
secret; it is not a PayU or other live payment integration. Do not enable real
charges or claim production payment readiness. A provider adapter, provider
signature/hash verification, reconciliation, and successful test transactions
must be implemented and verified before accepting payments.

### 9. Database Backups

For Render PostgreSQL:
- Enable automatic backups in the Render dashboard
- Or set up manual pgBackups: `pg_dump $DATABASE_URL > backup.sql`
- Restore: `psql $DATABASE_URL < backup.sql`

### 10. Monitoring and Error Logging

The project uses:
- `LOG_LEVEL` environment variable to control verbosity
- Error handling middleware in NestJS
- Sentry or similar error tracking (to be configured)

Add Sentry DSN to `.env`:
```
SENTRY_DSN=https://key@sentry.io/123
```

### 10. CI/CD

#### GitHub Actions (example)

```yaml
name: CI/CD

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm Actions@v3
      - run: pnpm install --frozen-lockfile
      - run: pnpm test

  build:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: pnpm Actions@v3
      - run: pnpm install --frozen-lockfile
      - run: pnpm build

  deploy:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: vercel --prod --token $VERCEL_TOKEN
```

### 11. Domain Configuration

Update the following after domain setup:
- `NEXT_PUBLIC_URL` - Your frontend domain
- `API_BASE_URL` - Your API domain
- DNS records pointing to Vercel/Render

### 12. Production Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Generate secure `JWT_SECRET`
- [ ] Configure `POSTGRES_PASSWORD`
- [ ] Set up `CORS_ORIGIN` for production domain
- [ ] Configure and verify email relay delivery
- [ ] Implement and verify a real payment provider adapter (sandbox mode only today)
- [ ] Configure durable private document storage and encryption key
- [ ] Run `pnpm prisma migrate deploy`
- [ ] Test registration flow
- [ ] Test onboarding wizard
- [ ] Test lead management
- [ ] Verify tenant isolation
- [ ] Set up monitoring/alerting
- [ ] Configure domain names
- [ ] Enable HTTPS/SSL
