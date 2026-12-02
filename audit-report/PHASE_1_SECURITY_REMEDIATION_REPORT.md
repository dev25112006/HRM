# People Pilot — Phase 1 Security Remediation Review

Review date: 2026-11-20
Scope: tracked credential file, ignored API log, authentication/session/reset code, and logging/security-relevant configuration in the current worktree.
Restrictions observed: no database access, credential use/rotation, secrets printed, app code changed, migration, seed, bootstrap, demo provisioning, or Git history rewrite.

## 1. Confirmed Findings

### Tracked local account file

- `.dev-account-2` is tracked by Git (`git ls-files --error-unmatch` succeeds) and appears in repository history back to the first listed commit, `e4a65a2` dated 2026-11-03. The file has two fields: `email` and `password`. Values were not displayed or copied.
- Its email is marked as local/test in the value classification previously established during the pre-release audit; the password value does not match the placeholder patterns checked. This does **not** prove the account is live, but its presence in Git history makes it a credential exposure candidate requiring owner verification.
- Repository source, scripts, tests, workflows, and Git configuration did not reference `.dev-account-2` before this review, except the audit reports. No automated test or development workflow appears to consume it.
- `.gitignore` already ignored `.dev-account` but not `.dev-account-2`. Added the narrow root rule `/.dev-account-2` at [.gitignore](/C:/Users/akash/OneDrive/Desktop/HRM%20software/.gitignore:56). This does not remove or untrack the existing file because ignore rules do not apply to already tracked paths. The file remains untouched.

### Ignored API log

- `api-live.log` is ignored by the existing `.gitignore` rule `*.log` and is not tracked. Metadata shows a last write on 2026-11-06; the log is stale relative to this review.
- A value-suppressed scan found 32 lines containing both password- and token-shaped assignments. The values were all the same six-character string for each field and repeated across the log; no value or hash is included here. No common redaction marker was present. This repeated short-value pattern is consistent with test/sample diagnostics, but cannot establish where the values originated or whether they match any real credential. Treat the log as potentially sensitive until its owner verifies the source.
- Pattern checks did not find authorization-header, cookie, access-token, refresh-token, JWT, or PayU merchant-key/salt assignments. This scan is heuristic; absence of a matching text pattern does not prove those classes are absent from every representation.
- No application source, script, or workflow was found that names or directly writes `api-live.log`. The application configures no HTTP request-body/header logger in the inspected `apps/api/src` source. The only main startup console message reports the listening port ([main.ts](/C:/Users/akash/OneDrive/Desktop/HRM%20software/apps/api/src/main.ts:66)). The log's creation process is therefore **not identified** from repository code; a shell redirection, terminal capture, editor/task runner, or external process remains possible. Existing audit notes describe it as historical build/watch output, but that is not proof of its precise origin.

## 2. Potential Findings Requiring Owner Verification

1. **`.dev-account-2` account status:** confirm through the authorized identity/account owner whether the account still exists and whether the stored password was ever used elsewhere. Do not test the password. Because it is tracked in history, rotate/revoke if the account remains valid or reuse is possible.
2. **`api-live.log` values:** ask the operator who created the log whether the repeated short values are test fixtures, diagnostics, or copied account data. Do not paste the log into tickets, chat, or another report. If either value matches a live password/token, rotate the affected password and revoke related sessions/tokens. The current evidence does not justify claiming a confirmed live-secret leak.
3. **External log collection:** repository code did not reveal the writer, but Render/proxy/terminal/CI logging was not part of this local source inspection. Confirm those systems do not record request bodies, `Authorization`, cookies, password-reset URLs, or payment payloads.

## 3. Affected Files and Line References

- `.dev-account-2:1-2` — tracked `email` and plaintext `password` fields; values withheld.
- `.gitignore:56` — new narrow `/.dev-account-2` rule. The file is still tracked.
- `api-live.log:89, 94, 348, 353, 607, 612, 866, 871, 1125, 1130, 1384, 1389, 1643, 1648, 1902, 1907, 2151, 2156, 2376, 2381, 2601, 2606, 2810, 2815, 3019, 3024, 3208, 3213, 3382, 3387, 3660, 3665` — repeated short `password`/`token` assignment patterns. Values omitted.
- `apps/api/src/auth/crypto.ts:3-28` — scrypt hashing, constant-time comparisons, and compatibility verification for legacy SHA-256 hashes.
- `apps/api/src/auth/auth.service.ts:102-128` — credential verification, timing-equalizing dummy hash, and upgrade of a successfully verified legacy hash to scrypt.
- `apps/api/src/auth/auth.service.ts:23-24, 145-192, 313-380, 386-410` — access/refresh lifetimes, hashed refresh-session storage, refresh rotation, and revocation behavior.
- `apps/api/src/auth/auth.service.ts:42-93` — password-reset token generation, one-hour expiry, hashed storage, atomic single-use consumption, password update, and session revocation.
- `apps/api/src/auth/auth.controller.ts:67-93` — in-process login/reset rate-limit helper and selected attempt call sites.
- `apps/api/src/auth/auth.controller.ts:96-115, 198-219` — HTTP-only cookies, production secure flag, configured SameSite, scoped refresh cookie, and logout clearing.
- `apps/api/src/auth/guards/jwt-auth.guard.ts:24-99, 102-110` — token extraction, session/user/membership checks, and bearer-header fallback.
- `apps/api/src/common/origin.guard.ts:4-42` — mutation origin checks and missing-origin rejection for cookie-authenticated requests.
- `apps/api/src/main.ts:28-66` — production CORS allowlist and startup logging; no request-body/header logger found.
- `apps/api/src/prisma/prisma.service.ts:15-30` — database diagnostics log fixed messages and error codes, not connection strings.

## 4. Credential Rotation and Revocation Instructions

An authorized account owner should:

1. Determine the account identity from `.dev-account-2` locally without copying the value into chat, tickets, or this report. Verify its status through the approved account administration process, not by attempting login with the file's password.
2. If active or reused, change the account password using the supported password reset or administrator flow, revoke all active sessions, and rotate any other credential that reused the same password. Invalidate API tokens only if the account/service has them.
3. For any value in `api-live.log` that is confirmed to be a live token/password, revoke or rotate it through its issuing system and invalidate related sessions. Do not assume that a six-character value is safe solely because it is short.
4. Record completion as credential category, system, date, and owner only; do not record the old or new secret.

No credential was tested or rotated during this review.

## 5. Recommended Code Changes

No application code was changed, as requested. Recommended follow-up changes:

- Keep request logging disabled for passwords, bodies, cookies, authorization headers, reset/activation URLs, payment callback fields, and provider secrets. If request logging is introduced, use a structured logger with explicit field allowlists and redaction before serialization; add tests that prove secret fields never appear.
- Identify the command or process that generated `api-live.log`. Keep diagnostic output free of account values; prevent terminal/CI log uploads from retaining sensitive fixtures. Rotate any confirmed live credentials before log cleanup.
- Consider replacing the controller's in-memory login/reset rate-limit map with a shared store or edge rate limiter before running multiple API replicas. Current limits are per process and reset on restart. See `apps/api/src/auth/auth.controller.ts:67-93`.
- Retain the present SHA-256 compatibility path only as a migration bridge. It upgrades to salted scrypt after successful authentication (`auth.service.ts:123-126`); define a sunset period and remove the legacy verifier after legacy accounts have migrated or reset passwords.
- Preserve the current short access-token lifetime, hashed/rotating refresh tokens, database session checks, cookie protections, and origin validation. Avoid adding token logging or weakening origin checks to support clients.
- Confirm the hosting provider's proxy and access-log settings before release. Ensure IP-based throttling uses a correctly configured trusted proxy chain and does not trust arbitrary forwarded headers.

## 6. Git History Cleanup Considerations

The new ignore rule prevents accidental addition only after the tracked file is removed from the index. To stop including it in future commits while retaining the local file, the owner may later run:

```powershell
git rm --cached -- .dev-account-2
```

That command stages removal from the repository and leaves the worktree copy in place; it does **not** erase the credential from prior commits. This review did not run it because removing/staging the file would alter the user's existing work.

History rewriting is a separate, coordinated operation and is not automatically recommended. First rotate/revoke the credential. Then assess whether the file contains a real secret and whether policy requires purging history. Rewriting published history changes commit IDs, invalidates signatures, disrupts branches/PRs, and requires every clone/fork to resynchronize; old clones and caches can still retain the value. Coordinate with repository owners and collaborators, use an approved history-cleanup procedure, and verify the result without reprinting the secret. Do not rewrite history as a substitute for rotation.

## 7. Prioritized Remediation Checklist

1. **High — account owner:** verify `.dev-account-2`'s account status without using the stored password; rotate/revoke if valid or reused.
2. **High — log owner:** verify the origin and meaning of the repeated six-character log fields using a secured local process. Revoke only if the owner confirms a live credential/token; review any downstream log copies.
3. **Medium — repository owner:** decide whether to stage `git rm --cached -- .dev-account-2` in a separate reviewed change. The narrow ignore rule is already present; do not assume it removes the currently tracked file.
4. **Medium — repository/security owner:** decide whether history cleanup is required after credential rotation; coordinate all clones and preserve auditability.
5. **Medium — API owner:** add tests and safe structured logging policy before enabling request logs; implement shared rate limiting before scaling beyond one API instance.
6. **Release gate — platform owner:** verify proxy, API, and email-provider logs do not retain bearer credentials, cookies, password-reset URLs, or payment secrets.

## 8. Scope Confirmation

- No actual password, token, API key, or other secret value was printed, copied into this report, or included in tool output by the review scanner.
- No secret-bearing environment file was modified; no credential was tested or rotated.
- No database was accessed; no migrations, seeds, bootstrap, or provisioning ran.
- No application source code was modified. `.gitignore` received only the narrow ignore rule described above; the tracked `.dev-account-2` file and `api-live.log` were not altered or deleted.
- Git history was not rewritten; nothing was committed, pushed, deployed, reset, restored, stashed, cleaned, checked out, or rebased.
- The existing tracked and untracked work was preserved.
