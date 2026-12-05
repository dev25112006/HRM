# Security and performance audit

Audit date: 2026-12-05

## Changes made

- Added a root `predev` step that builds `@hrm/shared` before the web and API development servers start. This avoids missing workspace output on a clean checkout.
- Bounded the Supabase Prisma pool in the local database URL to avoid exhausting the project's small connection pool.
- Pinned transitive `ws` to `8.23.1` to resolve the high-severity WebSocket denial-of-service advisory affecting the previously locked version.
- Removed the AI action-signing fallback secret. Signing now requires the configured JWT secret with at least 32 characters.
- Added a restrictive browser Content Security Policy for the web app. It restricts sources by default, blocks plugins and framing, limits form submissions, and allows the app's inline Next scripts/styles and required HTTPS connections.
- Replaced local placeholder payment secrets with random local-only values. The ignored `.env` is mode `600`; no values are recorded here.
- Fixed development startup/test issues discovered during the audit: type-only Express imports and staging certificate fixture selection.
- Changed the web lint command to work with the installed Next/ESLint versions and avoid generated output.

## Verification

- API Jest: 58 suites, 555 tests passed.
- Focused auth and staging tests: 2 suites, 33 tests passed.
- API and web TypeScript checks passed.
- Optimized Next production build passed: compile 9.4 seconds, total 26.18 seconds on Node 24.16.0; 70 static pages generated. The build reports 22 lint warnings (unused imports/variables, image optimization suggestions, and hook dependencies).
- Production dependency audit reported no known vulnerabilities after the `ws` update. A later repeat was blocked by registry DNS (`ENOTFOUND`); the successful audit ran after the lockfile update.
- Source scan found no common provider/private-key credential patterns. The only live environment file is ignored by Git and has restrictive permissions.

## Remaining findings and limits

- **Toolchain mismatch:** the repository requires Node `>=24.22.1 <25`, but this machine has Node `24.16.0`. Builds/tests pass here, but use the declared Node version for supported/reproducible performance.
- **Rate limiting is process-local:** auth, AI, and public recruitment limits use in-memory maps. Limits reset on restart and are not shared among replicas. Production deployments with multiple instances should use a shared limiter/store and enforce edge-level request limits.
- **Git history could not be audited:** this checkout's repository has no commits. The scan covered current workspace files only; it cannot verify prior versions or external remotes.
- **CSP requires deployment validation:** HTTPS and WebSocket connections are permitted to support the app's configured API and notifications. Validate actual third-party asset/API origins and browser reports in staging before tightening further.
- **Frontend lint debt remains:** 22 warnings remain; these did not fail typecheck or production build. The API lint also reports warnings (no errors in the earlier run).
- **Full dependency audit may be incomplete offline:** registry access failed on the final repeat. Re-run `pnpm audit` in a network-enabled environment before release.
- **Database posture:** application uses Prisma tagged SQL and TLS-required Supabase configuration with a bounded connection pool. Review Supabase role grants, backups/PITR, network access, and rotation from the Supabase dashboard; those hosted controls are outside this local code audit.

## Follow-up performance pass

- Consolidated successful protected-request account, session, and active membership/permission checks into one Prisma user lookup. Failed requests still receive specific inactive account/session/blocked membership checks. This removes two serial DB round trips from the common auth path.
- Removed the extra membership/permission lookup from report services. They now use the current role and grants already revalidated by the global auth guard for the same request.
- Added 15-second in-memory session discovery reuse and concurrent request sharing for `fetchMe()`. It is cleared on login/logout and temporary-password changes; API authorization remains current on every request.
- Coalesced identical concurrent GETs in the browser for the duration of the request, cloning responses so each caller can read its own body.
- Removed a duplicate `/subscriptions/current` fetch and polling loop from the subscription banner; subscription and usage now load together.
- Final web production build passed in 24.44 seconds, with 6.9 seconds reported for optimized compilation. API TypeScript checks passed and all 555 API tests passed (58 suites).

## Build and hardening pass (2026-12-05)

- Switched Nest's production transpilation from the TypeScript compiler to its SWC builder. The latest build compiled 237 API files in 0.42 seconds; the separate `pnpm --filter @hrm/api typecheck` remains required and passes.
- Enabled Turbopack for Next development and added an opt-in `build:turbo` script. Production remains on the stable Next webpack build because Next 15.5 documents production Turbopack as beta.
- Disabled duplicate Next build lint/type passes. CI explicitly runs API and web lint/type checks after builds, so these checks still gate CI.
- Enabled Next package import optimization for `lucide-react`, production compression, and AVIF/WebP image output. The shared package declares `sideEffects: false` because it only exports constants/types.
- Configured API response compression and explicit 100 KB JSON/form body limits while keeping Nest raw-body capture enabled for payment webhook signatures. Production web builds now require exact HTTPS app/API origins; the production CSP adds local websocket sources only during development.
- Added persistent ESLint caches, ignored env variants with example-file exceptions, and kept incremental TypeScript build metadata out of Git.
- Added strict DTO validation for the previously inline sandbox payment completion body.
- Verified API build (SWC), API typecheck, and web typecheck. The Next production build passed: 8.7 seconds optimized compilation, 19.63 seconds end to end, including static generation and trace collection for 70 routes. Thus this full app does not meet a 2-second production build target; the API transpilation does. The previous measured warm Next compile was about 6.9 seconds.
- A fresh dependency audit was attempted but npm registry DNS was unavailable (`ENOTFOUND`); run `pnpm audit --prod --audit-level=high` with registry access before release. Lockfile is present and was updated with the SWC/compression dependencies.

### Limits

- Turbopack's filesystem cache option is not present in the installed Next 15.5 config types. Keep the framework version stable rather than silently upgrading the app to enable a newer experimental option.
- This pass does not claim all controller request shapes have class-validator DTOs or that a distributed, all-route rate limiter exists. Sensitive flows already have process-local limits; production multi-instance rate limiting should be enforced in a trusted edge/shared store with proxy-aware client IP handling.
- `compress: true` and the Express compression middleware add application-level gzip. Brotli and CDN image transformation should be configured at the production CDN/hosting edge.
- No full frontend lazy-route rewrite was attempted because the dashboard uses a shared route shell and broad component splitting could change feature behavior. Use browser bundle profiling to pick high-cost client boundaries.

## Deployment checklist

1. Install the declared Node version and run `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm --filter @hrm/api exec jest --runInBand`, and `pnpm --filter @hrm/web build`.
2. Run `pnpm audit` with registry access.
3. Configure a shared rate-limit store/edge policy before scaling API replicas.
4. Confirm production secrets, HTTPS origins, cookie policy, Supabase backups/access, and CSP browser reports in staging.
5. Add the project to a Git repository with protected history scanning; this current checkout has no commit history to inspect.

## Local benchmark and header checks

```sh
node --version
/usr/bin/time -p pnpm --filter @hrm/api build
/usr/bin/time -p pnpm --filter @hrm/api typecheck
/usr/bin/time -p pnpm --filter @hrm/web typecheck
/usr/bin/time -p env NEXT_PUBLIC_API_BASE_URL=https://api.example.com NEXT_PUBLIC_URL=https://app.example.com pnpm --filter @hrm/web build
```

After starting the production API/web processes with production environment settings, verify headers with:

```sh
curl -sSI https://app.example.com/ | grep -Ei '^(HTTP/|content-security-policy:|strict-transport-security:|x-content-type-options:|x-frame-options:|referrer-policy:|permissions-policy:)'
curl -sSI https://api.example.com/health | grep -Ei '^(HTTP/|content-security-policy:|strict-transport-security:|x-content-type-options:|x-frame-options:|referrer-policy:|permissions-policy:)'
```

Use the deployed HTTPS origins above; HSTS is intentionally added only for production. The API health path may return 404 if health checks use another route, while still returning the configured headers.
