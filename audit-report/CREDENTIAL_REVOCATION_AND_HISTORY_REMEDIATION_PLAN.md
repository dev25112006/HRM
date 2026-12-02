# People Pilot Credential Revocation and Git History Remediation Plan

**Prepared:** 2026-11-21

**Mode:** Planning only. No credential file was opened; no account login, database connection, external service contact, Git write, or history rewrite was performed. No secret values or object hashes are included.

## 1. Current security situation

- `.dev-account-2` is tracked in Git history and its content was not accessed. Code search found no application/script reference to this filename; the only source-tree references are exclusion rules.
- Git metadata shows the first recorded addition by **Anshika Srivastava**, dated **2026-11-03 19:59:14 +05:30**, message **“first commit.”** That addition is in local `main` and `staging`, and cached `origin/main` and `origin/staging` references. No local tags exist.
- Three separate later additions appear in local agent checkpoint references (November 4, 5, and 15). They are not in local branch or cached remote-tracking branch refs. The four recorded events are additions; no in-place modification event was found. Commit author metadata cannot prove who created the file or what system issued any credential.
- The repository currently has **100 modified tracked paths and 93 untracked paths; nothing is staged**. Preserve this worktree. Do not clean or rewrite it in place.
- The local cached remote refs are not proof of current GitHub state. No GitHub request was made. No credentials have been used, and account status/activity remain unknown.
- Source inspection suggests one possible origin: `apps/api/create-dev-user.js` can create/update a database-backed HRM user from environment settings, including a platform-admin role. It does not read or write `.dev-account-2`, so this is only a lead. The app uses local HRM password authentication, its own signed access/refresh tokens and PostgreSQL session records; no external OAuth/SSO identity provider was found. Email API keys, PayU merchant credentials, database credentials, and provisioning/bootstrap secrets are separate possible credential classes.
- `git-filter-repo`, Gitleaks, and TruffleHog are not currently found on `PATH`. Do not install or run them until the owners approve the plan and a trusted version/source is selected.

## 2. Part A — Credential revocation checklist

### A1. Identify the origin without seeing secret values

1. Contact the recorded author, **Anshika Srivastava**, and the repository owner/maintainer. Ask who created the file, why it was added, who last used it, and which system issued each credential type. Do not ask them to send the file or any value.
2. Ask the creator to identify only the *type and issuing system* (for example: HRM user password, database login, email service key, payment merchant key, or deployment token). They can do this from their recollection, change tickets, account inventory, or provider audit metadata without opening or quoting the value.
3. If it was an HRM user account, use the authorized HRM administrator/database owner to locate the account by a separately known account identifier. The development helper reads the root environment configuration and uses Prisma, so the actual database it affected cannot be inferred safely from source alone. Do not read local environment files or use the stored credential to identify it.
4. If the creator cannot identify the issuer, treat every plausible credential type as potentially exposed and have each relevant system owner check their admin audit records. Do not test the value by attempting a login.

### A2. Responsible administrator by credential type

| Possible credential | Responsible reviewer/revoker | Safe action in the official admin system |
|---|---|---|
| HRM user email/password or platform-admin account | HRM application owner and the administrator of the database that stores that account | Locate the account using an independently known identifier; disable it or reset its password; revoke all active sessions; inspect last-login and available audit records. The development helper can assign platform-admin privileges, so treat this possibility as high privilege until disproven. |
| PostgreSQL username/password or connection credential | Database owner/DBA or managed PostgreSQL administrator | Identify the affected role from provider metadata; rotate the role password or revoke the role; terminate its active sessions if supported; review connection/audit logs; update only the staging/demo secret store with a new isolated credential. |
| App signing secret (`JWT_SECRET`) | HRM application security/operations owner | If confirmed exposed, replace it in the API secret store and restart/redeploy the API. This can invalidate tokens for many users; plan a global sign-out and explicitly revoke the affected account’s stored sessions. Do not rotate it just because a credential file exists—first establish that this key type was involved. |
| Email service API key (`EMAIL_PROVIDER_API_KEY`) | Administrator for the actual email service | Revoke the old key, create a replacement limited to the required sending function, inspect delivery/API activity, then update the API secret store and restart the API. |
| PayU merchant key/salt or payment webhook secret | PayU merchant-account owner and HRM payments owner | Rotate/revoke through the official merchant console; inspect payment and verification activity; update the API’s protected PayU/payment settings. Keep demo payments disabled unless a sandbox is separately approved. |
| Provisioning or one-time admin bootstrap token/password | HRM platform/security administrator | Revoke the token or consume/replace the bootstrap secret; disable unused bootstrap settings; inspect provisioning records. Do not put one-time bootstrap values in a long-running service. |
| GitHub, Vercel, or Render access token | Administrator for the corresponding organization/service | Revoke the token in that service’s official security/access page, review audit events, and issue a least-privilege replacement only if still needed. Source search did not establish that `.dev-account-2` contains one of these. |

### A3. Rotate, revoke, expire sessions, and review activity

1. **Revoke first at the issuing system.** Changing a deployment variable alone does not invalidate a provider-side key or password.
2. For a confirmed HRM account, have an authorized HRM administrator reset the password or disable the account through the approved account process. The code’s password-reset flow revokes active session records for that user. If the account cannot safely use that flow, the application/database owner should revoke its session rows through the approved admin procedure. Do not run ad hoc SQL in this investigation.
3. For a confirmed JWT signing-secret exposure, replace the signing secret and plan for all affected users to sign in again. Also revoke the specific user’s stored sessions; token-key rotation and session-record revocation are separate controls.
4. Review the relevant time window in the issuing service’s official audit console: successful/failed sign-ins, IP/device/location changes, token creation/use, API calls, database connections, email sends, payment events, and account/role changes. In the HRM system, check the user’s last-login field and available audit/session records. If the system does not retain the event type, record that limitation rather than inferring “no suspicious activity.”
5. Record only provider/system name, account or key label (masked if needed), owner, action, timestamp, result, and sanitized incident notes. Never record the old or new secret.

### A4. Replace affected deployment settings

After revocation, update only the correct isolated demo/staging secret store: Render for backend secrets; Vercel only for public frontend settings. Do not put database passwords, JWT keys, email/payment keys, or bootstrap credentials in any `NEXT_PUBLIC_*` variable. Replace any confirmed exposed value in GitHub Actions secrets or other authorized deployment settings, restart/redeploy the service through a separately approved release, and verify the old value is rejected using provider status/audit controls—not by attempting to log in with it. Do not reuse `.env` or development credentials.

### A5. Evidence required to close credential review

- Creator/owner and issuing system identified, or written record that the issuer remains unknown and all plausible owners checked.
- Each affected credential classified as active, inactive, or not found by its issuing administrator; no credential value included.
- Revocation/rotation event IDs or sanitized confirmation, timestamps, responsible administrator, and service name.
- HRM account disabled/reset as appropriate and active sessions revoked; token/key rotation confirmed at the issuer.
- Activity review time range, sources reviewed, summary of findings, and any logging gaps or incident escalation.
- Deployment secret-store updates confirmed without recording values; old credentials confirmed unusable through admin status/revocation controls.
- Security owner signs off. Until this evidence exists, do not call the review complete.

## 3. Part B — Git history cleanup checklist

### B1. Scope established from local metadata

| Ref category | Metadata result | Planned treatment |
|---|---|---|
| Local branches | `main` and `staging` contain the initial addition | Rewrite only after approvals and a clean mirror has been validated. |
| Cached remote-tracking branches | `origin/main` and `origin/staging` contain it; `origin` is the cached symbolic default ref | Treat as potentially published; verify actual GitHub refs later. No live remote check has occurred. |
| Local tags | None currently exist; no tag contains the initial addition | Re-check actual remote tags later. Do not push tags blindly. |
| Agent checkpoint refs | Three independent later path additions exist only in local agent checkpoint refs | Include in a separately backed-up local-ref cleanup copy if the owner wants those local references sanitized. Never push checkpoint refs. Preserve the original workspace until the owner approves retiring it. |
| Path-changing commits | Four metadata events: one initial branch-history addition and three separate checkpoint additions | No commit hashes are printed here. The filter should remove only `.dev-account-2`; descendant commit IDs will necessarily change. |

This is **local metadata only**. GitHub may have additional branches, tags, pull-request refs, forks, clones, or cached objects. The current upstream pointer and old local refs cannot prove what is live remotely.

### B2. Verify GitHub later (not run now)

After credential rotation and explicit owner approval, sign in through the organization’s normal GitHub account and verify repository visibility, branch/tag lists, branch protection, open pull requests, Actions artifacts, releases, and fork/network status. If an authenticated CLI check is approved, these commands display ref names only (not commit IDs):

```powershell
git ls-remote --heads --tags origin | ForEach-Object { ($_ -split '\s+')[1] }
git ls-remote origin 'refs/pull/*' | ForEach-Object { ($_ -split '\s+')[1] }
```

These contact GitHub when run. **Do not run them until separately approved.** Compare the actual remote refs with the rewritten copy before any force push. Check for GitHub forks and cached pull-request/raw-file views through the owner’s GitHub UI/support process; `ls-remote` alone cannot enumerate forks or all internal caches.

### B3. Preserve all current work before rewriting

The current worktree is dirty (100 modified tracked, 93 untracked, zero staged). Do not run filtering in it. First, after separate approval, make a full copy—including `.git`, modified files, untracked files, and ignored local files—to a new, encrypted, offline drive with access limited to the repository/security owners. This backup contains sensitive material; do not place it in OneDrive, GitHub, or a deployment provider. Do not use `/MIR` or any option that deletes destination files. Confirm the backup operation completed before continuing.

Example for later approval only; replace the destination with a new folder on a verified encrypted offline volume. The guard refuses an existing destination or one inside the project:

```powershell
$Source = (Resolve-Path -LiteralPath 'C:\Users\akash\OneDrive\Desktop\HRM software').Path
$Backup = 'E:\EncryptedOffline\PeoplePilot-pre-remediation-20261121'
if (Test-Path -LiteralPath $Backup) { throw 'Choose a new, empty backup path.' }
$BackupFull = [IO.Path]::GetFullPath($Backup)
if ($BackupFull.StartsWith($Source + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
  throw 'Backup must be outside the project folder.'
}
robocopy $Source $Backup /E /COPY:DAT /DCOPY:DAT /R:1 /W:1 /XJ /NP /NFL /NDL
if ($LASTEXITCODE -ge 8) { throw 'Backup copy reported a failure; stop and verify it privately.' }
```

Also preserve a ref inventory and worktree status in the restricted incident record. Keep the current working folder untouched. A normal clone omits uncommitted changes; only later reapply individually reviewed, secret-free application changes to a sanitized clone. Keep reports, local accounts, environment files, logs, schema backups, build outputs, and unrelated changes in the protected backup, not in the release.

### B4. Rewrite only the sensitive path in an isolated mirror

After the backup, security-owner approval, and remote-scope review, create a fresh mirror outside the project and outside cloud-synced folders. A mirror preserves the source Git refs for review; it does not copy uncommitted worktree files. Do not use the original project folder for filtering.

```powershell
$Source = (Resolve-Path -LiteralPath 'C:\Users\akash\OneDrive\Desktop\HRM software').Path
$Rewrite = 'E:\EncryptedOffline\PeoplePilot-history-cleanup.git'
if (Test-Path -LiteralPath $Rewrite) { throw 'Choose a new mirror path.' }
git clone --mirror --no-local $Source $Rewrite
if ($LASTEXITCODE -ne 0) { throw 'Mirror clone failed; stop.' }
```

Before filtering, compare the mirror’s ref-name inventory with the source’s local `for-each-ref` inventory. A clone may omit refs hidden by local Git configuration; if any required branch or checkpoint ref is missing, stop and decide how to preserve/review it. Do not assume a successful clone captured every private tool ref.

Install a trusted, approved `git-filter-repo` version only after approval; it is not currently available on `PATH`. Confirm its version/help and ref behavior before filtering. In the isolated fresh mirror, the proposed path-only rewrite is:

```powershell
git -C $Rewrite filter-repo --path .dev-account-2 --invert-paths
if ($LASTEXITCODE -ne 0) { throw 'History filter failed; do not push.' }
```

This removes that path from rewritten history while retaining unrelated files and reports. It changes IDs of descendant commits. Do not add filters for internal reports, backups, or user source. If the tool refuses the fresh mirror, or the post-filter ref scope is unclear, stop; do not add a force flag to bypass its safety check.

### B5. Scan and verify the rewritten copy before any push

Run these checks only in the isolated rewrite copy after filtering. The path query prints names only and should return no result:

```powershell
$Remaining = @(git -C $Rewrite log --all --full-history --format= --name-only -- .dev-account-2 |
  Where-Object { $_ -eq '.dev-account-2' })
if ($Remaining.Count -ne 0) { throw 'Sensitive path remains reachable; do not push.' }
git -C $Rewrite for-each-ref --format='%(refname)'
```

Review the ref list privately and confirm it contains only intended branch/tag refs plus local checkpoint refs that the owner explicitly chose to retain in the sanitized copy. Do not push any `refs/agents/*`, `refs/cline/*`, or other internal refs.

The current worktree scan found tracked account/config and schema/report paths beyond `.dev-account-2`; it did not inspect their contents. Before release, review tracked filenames and run an approved, version-pinned secret scanner with redaction against both the pre-filter backup (privately) and sanitized full history. Gitleaks/TruffleHog are not installed currently. Example once an approved Gitleaks version is installed and its flags confirmed:

```powershell
$Report = 'E:\EncryptedOffline\PeoplePilot-gitleaks-redacted.json'
gitleaks git --redact --log-opts='--all' --report-format json --report-path $Report
if ($LASTEXITCODE -ne 0) { Write-Output 'Scanner findings or error: inspect the redacted report privately; do not publish it.' }
```

Keep the report private; never display or share an unredacted scanner report. Review `.env*`, logs, credential-named files, keys/certificates, local databases/dumps, uploads, Prisma backups, generated outputs, and internal audit reports by path and approved secret scanning. If any other credential is confirmed, stop and obtain a separate scope/approval before expanding the history filter. Do not remove unrelated reports or user work merely to make history cleaner.

### B6. Coordinate the remote rewrite after approval

Only after the credential owners complete revocation, the repository owner approves the exact refs, the clean mirror passes checks, and collaborators are notified:

1. Freeze pushes and merges. Confirm actual remote branches/tags again immediately before push. Coordinate branch protection with the GitHub organization owner; do not disable protections without that approval.
2. Push only refs confirmed to contain the exposed path. Do not use `git push --mirror`, `--all`, or `--tags` blindly. The current local candidate is `main` and `staging`; live GitHub scope may differ.
3. Prefer `--force-with-lease` with the expected current remote tips, captured privately from the just-completed remote check. If any remote tip changed since the check, stop and re-review; never overwrite concurrent work.
4. Coordinate affected collaborators: pause pushes; archive old clones privately; have each person make a fresh clone of the rewritten repository; reapply only reviewed work. Do not merge or push old branches, because that can reintroduce the path.
5. Review forks, pull requests, Actions logs/artifacts, releases, caches, and raw-file links. Ask fork owners and GitHub support to remove affected copies/caches where possible. History rewriting does not erase downloaded clones or guarantee immediate cache removal.
6. Keep the original dirty workspace and encrypted backup until the sanitized clone and recovered user changes are verified. Do not delete the original or local checkpoint refs without a separate explicit approval.

Example push form for later approval only. This keeps expected remote commit IDs in variables and captures Git output instead of displaying it. Obtain the remote URL from the owner’s GitHub UI; do not embed a personal access token in the URL or command:

```powershell
$RemoteUrl = 'https://github.com/<OWNER>/<REPOSITORY>.git'
$RemoteLines = @(git ls-remote --heads $RemoteUrl)
$MainLine = $RemoteLines | Where-Object { $_ -match '\srefs/heads/main$' } | Select-Object -First 1
$ExpectedMain = ($MainLine -split '\s+')[0]
$MainPushOutput = & git -C $Rewrite push --force-with-lease="refs/heads/main:$ExpectedMain" $RemoteUrl 'refs/heads/main:refs/heads/main' 2>&1
$MainPushExit = $LASTEXITCODE
if ($MainPushExit -ne 0) { throw 'main push failed; keep output private and stop.' }
```

Repeat for `staging` only after independently capturing its current remote tip and confirming it is still unchanged. Handle any affected tags one at a time with their owner; this local repository has no tags. The example contacts GitHub and rewrites a remote branch when run; it was **not run**.

### B7. Post-cleanup verification

On the rewritten mirror, then again after the approved push in a fresh clone:

```powershell
$Remaining = @(git -C $Rewrite log --all --full-history --format= --name-only -- .dev-account-2 |
  Where-Object { $_ -eq '.dev-account-2' })
if ($Remaining.Count -ne 0) { throw 'Path still exists in reachable refs.' }
git -C $Rewrite status --short --branch
git -C $Rewrite for-each-ref --format='%(refname)'
```

Also verify the approved redacted secret scan has no unresolved findings, the intended branches/tags exist, no internal checkpoint ref is pushed, application work was recovered only from the allowlist, and a clean checkout still excludes local secrets. If any path or finding remains, stop; do not push/deploy.

## 4. Risks and recovery

- **Credential still active:** history cleanup alone does not revoke it. Rotate/revoke first; history cleanup is not a substitute.
- **Dirty worktree loss:** filtering the original could endanger the 193 existing worktree entries. Use the encrypted full backup and disposable mirror; never filter/reset/clean the original.
- **Old history reintroduced:** a collaborator merge or old-clone push can restore the path. Require fresh clones and reject old branches.
- **Incomplete scope:** GitHub may have refs/forks/caches absent from local metadata. Verify actual scope later and ask owners/support to handle copies.
- **Force-push overwrites new work:** use captured expected tips with `--force-with-lease`; stop if refs moved. Coordinate a maintenance window.
- **Unrelated content:** the proposed filter targets only `.dev-account-2`. Tracked internal audit reports and Prisma backups remain in history; this plan does not rewrite them. Keep the source repository private unless a separate review approves its full contents for public visibility.
- **Recovery:** if a filter/check fails, do not push. Preserve the rewrite mirror for diagnosis and create a new mirror from the untouched source/remote after review. If a push fails due lease/protection, stop and re-inventory; do not retry with plain `--force`. If a bad rewrite is pushed, freeze writes and have the repo owner prepare a corrected sanitized rewrite—do not restore old history in a way that republishes the credential.

## 5. Required approvals

- Credential issuer administrators approve and execute credential/session revocation, activity review, and replacement of deployment secrets.
- HRM application/database owner confirms whether the possible platform-admin development account exists and handles its status/session records.
- Security incident owner approves the redacted evidence record and any incident escalation.
- Repository owner approves the exact refs to rewrite, backup location, maintenance window, and force-with-lease push.
- GitHub organization administrator approves branch-protection handling, collaborator/fork coordination, and any support requests.
- Project owner approves any later reapplication of the 100 modified and 93 untracked worktree paths. No bulk staging or blanket release is planned.

## 6. Execution decision

**NO-GO — planning only; remediation is not approved or ready to execute.** The issuer/account is unknown, credentials have not been revoked, live GitHub scope has not been checked, the worktree is heavily modified, and the required filter/scanner tools are not installed. The safe next gate is credential-owner identification and revocation, followed by explicit repository-owner approval of an encrypted backup and isolated history rewrite. No remediation command in this report has been executed.
