# Phase 1 Security Remediation — Execution Report

Review date: 2026-11-20
Project: `C:\Users\akash\OneDrive\Desktop\HRM software`

## Summary

Investigation and authentication verification are complete. The tracked credential exposure is **not resolved**: `.dev-account-2` remains tracked and was not removed because the account owner has not verified the account or approved removal. The existing narrow `.gitignore` rule is present. `api-live.log` contains repeated short credential-shaped fields, but this review cannot establish that they are genuine credentials or identify the process that wrote the log. No confirmed live credential was identified for rotation.

No application logging defect that logs authentication or payment secrets was found in the inspected runtime paths. Because the origin of `api-live.log` is unknown and the application does not reference or write that file, changing application logging or adding generic redaction middleware would be speculative. No application code was changed.

## 1. Tracked Credential Investigation

- `git ls-files --error-unmatch .dev-account-2` confirms the file remains tracked.
- It contains an email field and a plaintext password field. Values were not read into command output or included here. The email is marked local/test; the password did not match the placeholder patterns checked. Activity/reuse is unknown.
- Searches across application source, scripts, tests, workflows and Git configuration found no consumer/reference to this filename other than the audit documentation and ignore rule. No test or development workflow depends on it.
- `.gitignore:56` contains `/.dev-account-2`. The rule is narrow and confirmed by `git check-ignore --no-index`. Ignore rules do not affect already tracked files, so this is protection for the local copy only after it is untracked.
- No file removal or history rewrite was performed.

### Safe owner-led untracking plan

First, have the account owner verify whether the account still exists and rotate its password through the supported password-reset or administrator process if active or reused. Revoke all sessions for that account through the supported session controls. Do not try the stored password. After owner approval, a separate reviewed change can run:

```powershell
git rm --cached -- .dev-account-2
```

This stages removal from Git's index and leaves the local file in place; the ignore rule then prevents accidental re-addition. It does not remove the credential from previous commits or remote clones. Do not rewrite history without a separate repository-owner decision after rotation; rewriting changes commit IDs, invalidates signatures, disrupts branches/PRs and requires coordinated clone resynchronization. Old clones and caches can retain the file.

## 2. `api-live.log` Investigation

- `api-live.log` is ignored by `.gitignore:24` (`*.log`) and is not tracked. Its filesystem metadata records a last write on 2026-11-06.
- A value-suppressed scan found 32 lines with password-shaped and token-shaped assignments. Each field repeats one six-character value; both fields use the same repeated value. No values or hashes are reproduced. The repetition and short length are consistent with sample/test diagnostics, but are not proof. Do not treat the fields as active credentials without owner evidence, and do not treat them as safe until the creator is identified.
- The matching lines are `api-live.log:89, 94, 348, 353, 607, 612, 866, 871, 1125, 1130, 1384, 1389, 1643, 1648, 1902, 1907, 2151, 2156, 2376, 2381, 2601, 2606, 2810, 2815, 3019, 3024, 3208, 3213, 3382, 3387, 3660, 3665`. Only line numbers and field categories are included.
- The scan did not find matching `Authorization`, cookie, access-token, refresh-token, JWT, or PayU merchant key/salt assignments. It was a static text scan and cannot rule out alternate encodings or secrets in another format.
- No repository source, script or workflow names or directly writes `api-live.log`. Repository searches found no request-logging middleware or logger configured to serialize HTTP bodies/headers. Prior local audit reports describe the log as old build/watch output, but the exact originating command/process remains **unknown**. CI workflow command capture writes under `ci-logs/` on hosted runners; there is no mapping from that workflow to this root file.
- The application source contains no evidence that the repeated values were emitted by a live authentication/payment request. No genuine credential requiring rotation is confirmed by this log. If the log owner confirms a value matched a live password or token, that owner must rotate/revoke it and invalidate related sessions. Check any copied terminal, editor, task-runner, CI, or support-ticket logs as well.

## 3. Logging Review and Remediation

### Application logging paths inspected

- `apps/api/src/main.ts:66` logs only the API listening port. There is no request logger, body/header serializer, or global exception filter that dumps request data in the inspected API setup.
- `apps/api/src/auth/auth.service.ts:49,72` emits fixed password-reset delivery warnings. It does not log the reset token, reset URL, password, provider key, or email body.
- `apps/api/src/prisma/prisma.service.ts:15,25,29` logs fixed database diagnostics and Prisma error codes, not the connection URL or query values.
- `apps/api/src/commerce/commerce.service.ts:677,704,714,752` logs outbox state, internal job ID, fixed event/reason values, allowlisted uppercase error codes, and email kind. Provider response bodies and payment callback payloads are not logged there. PayU verification catches network/response failures and returns fixed exceptions without logging provider bodies.
- Development seed scripts contain console output. Reviewed account scripts state that credentials are not printed; some error paths include exception messages, so retain them as local-only tools and avoid publishing their terminal output. No evidence tied those scripts to `api-live.log`.
- Authentication controllers read passwords/tokens from request DTOs and cookies, but those values are passed to auth services and are not logged. CORS/OriginGuard and validation errors are generic. External proxy/provider logs were not accessible or assessed.

### Redaction change decision

No logging source for `api-live.log` was identified, and no runtime logger was found serializing secret-bearing requests. A redaction patch or test without an actual logger/source would not protect the unknown writer and could create a false assurance. Therefore no logging code or redaction test was added. First identify the process/command that created the log. If a request logger is later introduced, use an explicit field allowlist and redact password, authorization, cookie, token, reset URL, merchant credentials, hashes and payment callback secrets before serialization; test every redaction at the logger boundary.

## 4. Authentication Security Verification

- **Password hashing:** `apps/api/src/auth/crypto.ts:3-28` uses random per-password salt and scrypt for new hashes. Comparison uses `timingSafeEqual`. `apps/api/src/auth/auth.service.ts:117-125` retains legacy SHA-256 verification and upgrades a successfully verified legacy hash to scrypt. Missing/invalid accounts use a dummy hash path to reduce timing-based email enumeration (`auth.service.ts:35,113-121`). No hash downgrade path was observed.
- **Access and refresh tokens:** `auth.service.ts:23-24` sets a 15-minute access lifetime and seven-day refresh lifetime. Refresh tokens are random, stored as hashes, and rotated with a conditional update (`auth.service.ts:313-380`). The JWT guard checks the current user, session revocation/expiry, and active organization membership and resolves current grants (`apps/api/src/auth/guards/jwt-auth.guard.ts:24-99`). Bearer Authorization headers are accepted as a client authentication mechanism (`:102-110`); source code does not log them.
- **Session invalidation:** logout revokes a session using the verified access-token session ID and/or refresh-token hash (`auth.service.ts:386-410`). Password reset revokes all live sessions (`:83-93`). First-login password change revokes other sessions (`:484-492`).
- **Password reset:** tokens are random and stored hashed, expire after one hour, prior outstanding tokens are invalidated, and reset consumes the token atomically only while unused and unexpired (`auth.service.ts:42-59,77-93`). Reset clears other outstanding tokens and revokes sessions. The emailed URL keeps the token in the fragment so it is not sent in the HTTP request or Referer (`:61-69`).
- **Cookies:** `apps/api/src/auth/auth.controller.ts:96-115` sets `HttpOnly`, production `Secure`, configured `SameSite`, and path-scoped refresh cookies. Logout clears the same cookies (`:211-219`). Production env validation requires explicit SameSite configuration.
- **CORS/CSRF:** `apps/api/src/main.ts:28-53` allows exact configured origins with credentials and restricts production origins through environment validation. `apps/api/src/common/origin.guard.ts:4-42` checks Origin/Referer for mutations and rejects missing origin on cookie-authenticated mutations. No weakening was made.
- **Rate limiting:** `apps/api/src/auth/auth.controller.ts:67-93,120-147` limits login, reset request and reset completion attempts in a process-local map. This provides a single-instance limit but is not shared across multiple API instances and resets on process restart. Use shared/edge rate limiting before scaling.
- **Authorization:** `apps/api/src/app.module.ts:47-51` registers Origin, JWT, tenant, permission and subscription guards globally. The JWT guard reloads active session/membership and permissions. This was verified statically and with focused unit suites, not against a database or deployed environment.

No confirmed authentication defect requiring a code change was found in the reviewed paths. Multi-instance rate limiting and external proxy/provider logging remain operational risks to verify.

## 5. Completed Tasks and Pending Owner Actions

Completed:

- Re-confirmed tracking and file fields without displaying values.
- Confirmed the ignore rule and searched for code/test/workflow dependencies.
- Scanned `api-live.log` in memory with output limited to categories, counts, line numbers and length/repetition metadata.
- Inspected application auth, payment, exception and request logging paths.
- Reviewed the password, token, session, reset, cookie, CORS/CSRF, rate-limit and authorization paths.
- Ran six focused test suites (75 tests) and `git diff --check`.

Owner actions still required:

1. Verify `.dev-account-2`'s account status without trying its password; rotate the password and revoke sessions if active or reused.
2. Identify who/process created `api-live.log`; confirm whether repeated fields are mock data. Rotate/revoke only if the owner confirms they correspond to a genuine live credential.
3. Approve a separate change to untrack `.dev-account-2` after account verification. Decide separately whether history purging is necessary after rotation.
4. Verify production proxy, provider, CI and support logging does not retain authorization headers, cookies, reset links, passwords, or payment secrets.
5. Provide shared/edge login and reset throttling before operating more than one API instance.

## 6. Files Changed and Verification

Files changed in this execution:

- `audit-report/PHASE_1_SECURITY_REMEDIATION_EXECUTION_REPORT.md` — this report.

The `.gitignore` rule at line 56 was already present from the prior review; it was verified, not changed again here. `.dev-account-2`, `api-live.log`, environment files and application source were not modified.

Focused test command:

```powershell
pnpm --filter @hrm/api test -- --runInBand src/auth/auth.service.spec.ts src/auth/auth.controller.spec.ts src/auth/password-reset.service.spec.ts src/auth/guards/jwt-auth.guard.spec.ts src/common/origin.guard.spec.ts src/commerce/payu.service.spec.ts
```

Result: **6 suites passed, 75 tests passed**. These suites use mocked Prisma/service dependencies; no database connection or external payment/email request was made.

`git diff --check`: **passed**. A whitespace check on the new untracked report also passed.

## 7. Explicit Safety Confirmation

- No credential values were printed, copied into this report, tested, generated, rotated, or otherwise modified.
- No database was accessed. No migrations, seeds, bootstrap, or provisioning scripts ran.
- No deployment, commit, push, or Git history rewrite occurred.
- `.dev-account-2` was not removed or untracked; `api-live.log` was not modified or deleted.
- No application code was changed. Existing user work was preserved.

**Credential exposure status: NOT RESOLVED.** Owner verification and any necessary credential rotation/revocation must happen before marking the tracked credential exposure resolved.
