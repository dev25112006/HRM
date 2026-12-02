# Deployment and operations audit

## Observed configuration

- Monorepo uses pnpm workspaces: `apps/web`, `apps/api`, `packages/shared`; root requires Node 20+ and pnpm 9+, package manager pins pnpm 10.5.2.
- Frontend package runs Next.js 15 build/start on port 3000. API package build generates Prisma client and compiles NestJS; start runs `node dist/main`.
- `apps/web/next.config.ts` enables React strict mode, disables powered-by header, and sets a workspace tracing root. API startup loads root `.env`, validates environment, configures credentialed CORS and global validation.
- Environment validation requires database URL/JWT secret and production document encryption key. Payment mode defaults to sandbox. API health and readiness routes exist; readiness is documented as DB/schema-aware.
- `DEPLOYMENT_GUIDE.md` instructs a one-time migration deployment step before API rollout and requires durable private document storage. Its present working-tree modification predates this audit and is left untouched.
- No `vercel.json`, `render.yaml`, Dockerfile, or CI workflow was found. Actual Vercel project settings, Render start/build commands, environment values, volume attachment and health check settings therefore remain unknown.

## Risks

- Production build has not been demonstrated here (API Prisma engine fetch blocked; web process spawn denied). Deployment should not promote until builds pass in CI/deployment environment.
- API build relies on Prisma engine availability and migration files being included in artifacts. Confirm build cache/network strategy without checking in generated secrets or bypassing Prisma validation.
- Production `DATABASE_URL`, CORS origin(s), `PUBLIC_APP_URL`, email relay, document path/key, payment configuration and API URL are required/important. Values are deliberately not reproduced.
- `apps/api/src/main.ts` sets process listening host/port; ensure Render health checks target the configured port and readiness (not just liveness) gates traffic.
- Document storage must be private and durable. Ephemeral Render filesystem can lose uploaded files on restart/deploy unless a persistent disk/object store is configured and backups/restores include the files and encryption key.
- No repo evidence for log aggregation, error monitoring, metrics, alerting, deployment rollback, restore drill, RPO/RTO or incident ownership. Deployment guide gives backup instructions, but actual backup state was not inspected.
- Vercel/Render dashboard environment and production database state were not accessed. No deployment was triggered.

## Recommended release controls

1. Make deploy pipeline explicit: install lockfile, Prisma generate, build, static/unit checks, migration review, one migration job, readiness gate, canary/gradual rollout.
2. Keep migration out of API startup. Test all 21 migrations and recovery/forward-fix steps on isolated staging data.
3. Verify private durable document storage, encryption key backup, and restore test as a linked data set.
4. Configure liveness and readiness separately; add alerts for readiness failure, API error rate, outbox age, payment webhook failures and email delivery.
5. Document rollback and database compatibility policy, including expand/contract migrations and backups before irreversible changes.
6. Perform an actual restore drill to a non-production database and document RPO/RTO before customer launch.

## Configuration safety

Only environment variable names and code paths were reviewed; no secret values are present here. Production access and deployment settings remain unverified.
