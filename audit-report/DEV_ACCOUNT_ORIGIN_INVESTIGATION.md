# `.dev-account-2` Origin Investigation

**Prepared:** 2026-11-21

**Method:** Git metadata and safe source/document references only. The file itself was not opened, searched, copied, or displayed. No credentials were used; no login, database connection, external service contact, or Git change was made.

## Finding

**The file’s actual purpose, credential issuer, account owner, and current credential status remain unknown.** Git and application code provide a lead, not proof of origin. Treat any credentials represented by the file as potentially exposed until the issuer’s administrator confirms their status.

## Confirmed facts

### Git metadata

- The first recorded addition of `.dev-account-2` is in the commit with subject **“first commit”**, authored and committed by **Anshika Srivastava** on **2026-11-03 at 19:59:14 +05:30**.
- That introducing history is present in local `main` and `staging`, and in cached `origin/main` and `origin/staging` references. There are no local tags.
- Git metadata shows three separate, later checkpoint additions in local agent checkpoint references. They are not in the local branch or cached remote-tracking branch references. All four recorded path events are additions; no in-place modification event was found.
- A Git author is the name recorded on a commit. It does not prove who created the file, supplied its contents, owns the credentials, or ran an account-creation script.

### Application and documentation clues

- A source search for the exact filename, excluding the file and local/secret-bearing paths, found only `.gitignore` and `.vercelignore` in application/configuration files. No application code or script directly references `.dev-account-2`.
- The tracked helper `apps/api/create-dev-user.js` is a possible lead. Its code reads development account fields from environment variables, uses Prisma to create/update an HRM user, hashes the password into the database, and assigns a platform-admin role. It does **not** read, create, or name `.dev-account-2`.
- Git metadata records Anshika Srivastava as an author of commits touching `apps/api/create-dev-user.js` as well as the initial `.dev-account-2` commit. This makes her the strongest first person to ask about provenance, but it does not establish she created or used the file.
- Internal audit/readiness documents mention the file and treat it as a security/release blocker. They document the risk and the fact that origin is unknown; they do not independently identify an issuer or account owner.
- The application has its own database-backed username/password login and session records. It also references separate PostgreSQL, email-service, PayU, JWT-signing, provisioning, and deployment-service settings. These are possible credential classes in the project generally; no code reference ties any of them to this file.
- No `CODEOWNERS`, `OWNERS`, `CONTRIBUTING.md`, or `MAINTAINERS` file was found in the repository to identify a formal security or repository owner.

## Assumptions — not confirmed

- **Possible HRM account:** the filename and development-user helper make a development HRM account a plausible explanation. If the helper was used, the account could have been a platform administrator in whichever database `DATABASE_URL` targeted at that time. Neither execution nor target database can be established from the safe references inspected.
- **Possible service credential:** the file could instead have contained a database login, email API key, payment credential, JWT/application secret, or deployment token. There is no evidence in application code that selects one of these.
- **Active status:** unknown. No issuer was identified, no account was queried, and no provider audit console was accessed.
- **Creator and owner:** unknown. Commit authorship is not proof of creation or account ownership.

## Who to contact, in order

1. **Anshika Srivastava — first provenance contact.** The commit metadata connects her to the first introduction and to the development-user helper. Ask for the issuer and context, not for the file or its secret values.
2. **Repository owner/maintainer and security incident owner.** No formal owner file is present. Ask the organization/repository administrator to identify the current repository owner and incident lead, confirm whether the affected history was published, and coordinate any later remediation. Do not infer ownership from the Git author field.
3. **Administrator of the issuer identified by the first two contacts.** Route the review to the HRM application/database administrator or the relevant provider administrator below. Do not ask anyone to send credentials through chat, email, or the report.

## Exact questions to ask

### Ask Anshika (and the developer who last handled the file)

- Did you create, receive, or commit `.dev-account-2`, or do you know who did?
- What was its purpose, and which system issued the account or credential? Please name only the service/system and credential type.
- Was it an HRM application user, and if so, was it created by `apps/api/create-dev-user.js`? Which environment and database did the script target? Do not provide a connection string or password.
- Was the account a platform administrator, organization administrator, or another role? Is it still needed?
- Was any related password/key reused, shared, copied into another environment, or used by a deployment?
- Has the credential already been rotated or revoked? Which administrator performed it, and when?
- Which audit window and provider/account activity should the security owner review?

Do not request the file, its contents, a screenshot, a password, a token, a connection string, or a secret hash. Safe answers are service name, account label/role, environment, dates, and action status only.

### Ask the repository/security owner

- Who owns this repository and the relevant production/development accounts?
- Is the repository public or private, and which branches, forks, pull requests, releases, or build artifacts could contain this history?
- Who can authorize a credential incident response and a coordinated history rewrite?
- Which collaborators and GitHub administrator must coordinate any future remote branch update?

### Questions for the responsible issuer administrator

- Does an account/key with the creator-provided non-secret identifier exist, and is it active, disabled, expired, or unknown?
- What roles/scopes did it have, when was it last used/rotated, and are there active sessions or tokens?
- Are there sign-ins, API calls, database connections, email sends, payment activity, role changes, or other events needing investigation in the exposure window?
- Has the old credential been revoked, have sessions/tokens been invalidated, and have replacements been installed only in approved secret stores?
- Can you provide a sanitized completion record with system, account label, administrator, timestamp, status, activity-review result, and any logging gaps—without the secret value?

## Revocation routing by possible credential type

| If the creator identifies… | Contact… | Required administrative response |
|---|---|---|
| HRM application password/account | HRM application/platform administrator; involve the database owner for account lookup if needed | Find the user through a separately known non-secret identifier; confirm role and active state; disable or reset the account; revoke all its sessions; review last-login and available audit records. The source helper can grant a platform-admin role, so treat this as high privilege until disproven. The application’s password-reset path revokes active session records. |
| PostgreSQL user/password | Managed PostgreSQL owner/DBA | Rotate or revoke the database role, terminate its active connections if supported, inspect provider connection/audit history, and replace only the approved staging/demo `DATABASE_URL` secret. Do not use the development database credentials. |
| Email API key | Administrator of the email provider named by the creator | Revoke the old key, inspect message/API activity, create a scoped replacement if needed, and update the protected API setting `EMAIL_PROVIDER_API_KEY`. |
| PayU merchant key/salt or webhook secret | PayU merchant-account owner and HRM payments owner | Revoke/rotate in the merchant console, inspect payment and webhook activity, and update the corresponding protected `PAYU_*`/payment settings. Keep demo payments disabled unless a sandbox is separately approved. |
| JWT/application signing secret | HRM application security/operations owner | If confirmed exposed, rotate `JWT_SECRET`, plan for a broad sign-out because signed sessions/tokens may become invalid, revoke the affected account’s database sessions, and review authentication activity. Do not rotate unrelated application secrets without evidence. |
| GitHub, Vercel, Render, or another service token | Administrator of that exact service/organization | Revoke the token in its official admin/security settings, review service audit events, and replace it only where still needed. No source reference ties `.dev-account-2` to one of these services. |

## Completion evidence

Close the security review only after the issuer is identified (or each plausible issuer has been checked), an authorized administrator confirms the account/key status, any active or reused credential is revoked/rotated, applicable sessions are invalidated, and the relevant activity window is reviewed. Record sanitized timestamps and outcomes only. Repository-owner approval for history remediation remains a separate release gate; this report does not grant that approval.

## Current limits and next contact

No credential status or activity can be verified from Git metadata or application source. No external system was contacted, and no file or Git history was changed. **Contact Anshika Srivastava first, then the repository/security owner, using the questions above.** The issuer administrator can only be selected once the file’s origin is identified.
