# Public Demo Release Preflight

**Review date:** 2026-11-21  
**Project:** People Pilot HRM  
**Scope:** read-only repository and local path inspection. No sensitive file contents were read or reproduced. No Git, deployment, provider, or database mutation was performed. This report is the only file created for this request.

## Decision

# BLOCKED — OWNER SECURITY ACTION REQUIRED

The current `staging` branch is not safe to push or use for a public demo release. `.dev-account-2` is a tracked file in `HEAD`, is present in local branch history, and has a `.gitignore` rule that does not remove tracked content. Prior security audit findings identify credential-bearing fields in that file; its contents were not opened here. The local cached `origin/staging` ref equals the current `HEAD` (zero commits ahead/behind), so the sensitive commit may already be on the remote. No live remote check was made.

Before any public release or push, the credential owner must identify affected credentials without using the stored values, rotate/revoke any active or reused credentials, invalidate related sessions/tokens, and review authentication/access logs for misuse. The owner must approve coordinated Git history remediation for every affected reachable ref and any exposed clones/artifacts. Removing the file in a future commit or adding an ignore rule is insufficient. The current local `origin/staging` tracking ref and any remote copies must be coordinated before history rewriting.

## Git/worktree state

- Branch: `staging`; `HEAD`: `3e34316b6dd991e02eee89b8e03b6366457e7041`.
- Cached upstream: `origin/staging`; local refs show `0` ahead and `0` behind. No fetch or GitHub connection was made.
- Worktree at inspection start: **100 modified tracked paths and 92 untracked paths**; nothing staged. This report adds one more untracked path. The tree includes unrelated application work, numerous untracked reports/build artifacts, and the two files created in the preceding staging-preparation task. Do not use `git add -A` or include the full worktree in a release.
- `.dev-account-2` is tracked in the index/`HEAD` even though `.gitignore` contains `/.dev-account-2`. Local history has four commits containing that path. File content and blob contents were not inspected.
- `api-live.log` exists locally, is excluded by `.gitignore` rule `*.log`, is not tracked in the index, and has no matching path entry in local Git history. Prior audit findings flagged credential-shaped values in logs; treat this log as sensitive and never package it. Its contents were not inspected.
- A local filesystem scan found no SQLite/database file or upload directory in the workspace. Prisma migration SQL files are source, not local database contents.

## Files to exclude from public release artifacts

Never include local credentials, environment values, logs, real uploads, generated outputs, private reports, or backups in a public artifact. Path names below are reported without reading file contents.

| Path or group found | Current repository/local status | Required handling |
|---|---|---|
| `.dev-account-2` | Tracked in `HEAD` and local history; ignored by a later `.gitignore` rule | **Hard blocker.** Keep out of every release artifact and commit; rotate/revoke affected credentials and remediate history first. |
| `.dev-account` | Local file present; ignored | Exclude. |
| `DEMO_SUBSCRIPTION_CREDENTIALS.local.md` | Local file present; ignored | Exclude. |
| `.staging-demo-credentials.json` | Not present at the inspected path | Keep excluded if created later. |
| `.env` | Local root file present; ignored | Exclude. Never reuse its development values. |
| `apps/web/.env.local` | Local file present; ignored | Exclude. Next reported loading `.env.local` during a prior local build; never bundle local environment files. |
| `apps/api/.env.demo-accounts.local`, `apps/api/.env.demo-subscriptions.local`, `apps/api/.env.test-accounts.local` | Local files present; ignored by `.env.*.local` | Exclude. |
| `.env.example`, `.env.production.example` | Tracked; modified in worktree. Their contents were not inspected. | Public only after an owner verifies every value is a placeholder/non-secret. Exclude until that review is complete. |
| `.env.staging.example` | Untracked. Its contents were not inspected. | Exclude until sanitized and reviewed; do not treat an example suffix as proof of safety. |
| Root logs `api.log`, `api-err.log`, `api-detached.log`, `api-detached2.log`, `api-live.log`, `web.out.log`, `web.err.log`, `dd.log`, `qa_next_build.log`; other `*.log` files | Local or audit-output files; `*.log` is ignored by Git | Exclude all logs. Do not `git add -f`; prior audits flag credential-shaped log content. |
| `audit-report/**` | Internal audit/runbook reports; 11 report files are tracked, many more are untracked; output folders contain logs and test/build evidence | Exclude from public release commits and deployment artifacts unless a specific document is independently redacted and approved. Current `.vercelignore` excludes this tree. |
| Prisma/schema backups: root `schema_backup.prisma`; `apps/api/prisma/schema.backup.prisma`, `schema.before-drift-fix.prisma`, `schema.prisma.backup`, `schema.prisma.pre-relation-fix.bak`; `apps/api/prisma/migrations.backup/**` | Tracked in current Git; some match `*.backup`/`*.bak` ignore rules, which do not untrack them | Exclude from the public release manifest and deployment artifacts. Keep only the active schema and active migrations listed below. Do not rely on `.gitignore` for tracked files. |
| Generated outputs: root `.next/`, `apps/api/dist/`, `apps/api/dist-dev/`, `packages/shared/dist/`, and numerous `apps/web/.next-*` build/backup directories | Present locally; ignored by existing Git rules and not part of source manifest | Exclude all local generated/build/cache/backup output. Build from the selected clean source revision. |
| `node_modules/**`, coverage/test output, temporary logs, editor files | Ignored or local-only | Exclude. Install from the lockfile in the deployment build. |
| `apps/api/private/**`, document/attendance uploads and any future upload/storage directories | No `apps/api/private` or root `uploads` path was present in this scan; `.gitignore` contains private attendance/documents rules | Never put real employee documents or attendance images in Git or a public artifact. Use private runtime storage only. |
| `*.pem`, keys, database backups/dumps, credential exports | No tracked private key or local database file was found by the name/path scan; `*.pem` is ignored | Exclude all if present. Do not place database dumps or keys in a release. |

The current `.gitignore` covers `node_modules`, common build directories, `.env`/`.env.local`/`.env.*.local`, `*.log`, `*.pem`, local account files, private attendance/documents, Next output, and backup extensions. These rules prevent ordinary untracked files from being added; they do **not** remove already tracked files such as `.dev-account-2`, Prisma backups, root `schema_backup.prisma`, or tracked audit reports. The current `.vercelignore` excludes local credential paths, `.env` variants, logs, `audit-report/`, API private storage, and some build outputs. It does not remove tracked files from Git history or Render's repository checkout; it also does not currently enumerate every root/build/schema backup path above. A public deployment must use an allowlisted clean revision and a reviewed artifact ignore policy.

## Minimal application release manifest

These are the source/configuration paths needed for the monorepo build. Include only these plus required application assets after reviewing their diffs. Directory globs mean required source/assets for that package; do not add adjacent backups, reports, local configuration, or generated output.

| Required release path | Current status | Build role |
|---|---|---|
| `package.json` | Modified tracked | Workspace scripts, Node engine and pinned `pnpm@10.5.2` |
| `pnpm-lock.yaml` | Modified tracked | Reproducible dependency graph |
| `pnpm-workspace.yaml` | Existing tracked | Workspace package discovery |
| `tsconfig.base.json` | Existing tracked | Shared TypeScript defaults |
| `.node-version` | New untracked | Node runtime pin; review and include if used by release tooling |
| `apps/web/package.json` | Modified tracked | Next build scripts and dependencies |
| `apps/web/next.config.ts` | Modified tracked | Next output/build configuration |
| `apps/web/tsconfig.json`, `apps/web/.eslintrc.json`, `apps/web/postcss.config.js`, `apps/web/tailwind.config.js` | Existing/modified tracked as applicable | Web compile/style/lint configuration |
| `apps/web/src/**`, `apps/web/public/**` (if present) | Source contains modified tracked files | Next application source/assets required by routes and components |
| `apps/api/package.json` | Modified tracked | Nest build/start and Prisma scripts/dependencies |
| `apps/api/nest-cli.json`, `apps/api/tsconfig.json`, `apps/api/tsconfig.build.json` | Existing tracked | Nest/TypeScript production build configuration |
| `apps/api/src/**` | Modified tracked and new untracked files exist | API runtime source; include reviewed source required by the release |
| `apps/api/scripts/prisma.cjs`, `apps/api/scripts/prisma-platform.cjs` | First modified tracked; second new untracked | Prisma generation/platform guard used by API build |
| `apps/api/prisma/schema.prisma` | Existing tracked active schema | Prisma client generation/schema source |
| `apps/api/prisma/migrations/migration_lock.toml`, `apps/api/prisma/migrations/*/migration.sql` | Lock file and 18 migrations tracked; 2 newest migration files untracked | Active ordered database schema history; review and include both new required migrations |
| `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/**` | Existing tracked | Shared workspace package compiled before API and web |
| `.github/workflows/ci.yml` | New untracked | Optional CI workflow; include only after review, not required by runtime build |
| `.vercelignore` | New untracked | Vercel artifact exclusion; review and include after completing the path exclusions above |

**Explicitly outside this manifest:** `.dev-account-2`; local `.env*`; account/demo credential files; `*.log`; `audit-report/**`; `*.backup`/`*.bak` files and `migrations.backup/**`; `node_modules/**`; all `.next*`, `dist`, `dist-dev`, `out`, `build`, and coverage outputs; local upload/storage paths; local database files/dumps; unrelated worktree files. The two new active Prisma migrations are source and must be reviewed; the separate `migrations.backup` tree is not active migration input.

Build order from repository root is shared → Prisma client generation → API or web. The inspected scripts/configs are: shared `tsc -p tsconfig.json`; API `node scripts/prisma.cjs generate-if-needed && nest build`; web `next build`. Required monorepo inputs are the root package/lock/workspace/TS config, each package manifest/config/source, Next/Nest configs, and active Prisma schema/migrations. Do not deploy local build outputs as source.

## Owner actions before release

1. Security owner: identify affected credential owners from the file's origin without using its stored values; rotate/revoke active or reused credentials; invalidate affected sessions/tokens; review access/authentication logs; notify impacted owners as required by internal policy.
2. Repository owner: approve history remediation for `.dev-account-2` and any credential-bearing historical content. Coordinate a reviewed history rewrite across local and remote refs, forks/clones, and deployment caches. Do not push this branch before the remediation plan is approved and complete.
3. Release owner: review the 100 modified tracked and 92 untracked paths individually against the manifest; verify environment examples are sanitized; exclude internal audit reports, schema backups, logs, and ignored local files. Produce a clean, minimal release revision.
4. Deployment owner: validate the built artifact itself contains only the allowlist, has no secrets or private reports, and serves no generated/private file paths. Configure uploaded documents/images in private runtime storage.

## Inspection limits

Inspection was local and metadata-based. No remote fetch, GitHub login, provider connection, build, migration, or database connection was made. The current remote's live branch state, visibility, forks, and cached deployment artifacts were not verified. The owner must verify those exposure surfaces while rotating credentials and remediating history.
