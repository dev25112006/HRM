# Enterprise Demo Organization 2 Execution Report

## Provisioning result

Provisioning completed in the isolated local database `localhost:15432/hrm_demo_subscriptions`. The seed scripts require `NODE_ENV=development`, the explicit local authorization flag, and this exact loopback database target. No database reset was performed, and `hrm_dev` and production were not accessed.

- Organization: `Enterprise Demo Organization 2` (`enterprise-demo-2`), status `ACTIVE`.
- Accounts created and login-verified: `enterprise2-admin@peoplepilot.local` (Organization Admin), `enterprise2-hr@peoplepilot.local` (HR Manager), and `enterprise2-employee@peoplepilot.local` (Employee).
- Dev Super Admin: `enterprise-demo-superadmin@peoplepilot.local`; it has only `platform.tenants.manage` and `platform.plans.manage` among platform permissions. Bootstrap rerun verified the existing account and its permissions without creating a duplicate.
- Generated passwords are stored only in the ignored, current-user-restricted local file `apps/api/ENTERPRISE_DEMO_2_LOCAL_CREDENTIALS.md`. No password is included in tracked source or this report.

## Enterprise catalog and subscription

The isolated database initially lacked the approved active Enterprise price configuration and its Enterprise plan was inactive/incomplete. The existing Enterprise plan was aligned through `PlatformService.updatePlan`, and active price records were added with `CommerceService.createPrice` versioning. Existing historical payment records were not altered.

| Billing interval | Configured amount | Display amount | Active price version |
| --- | ---: | ---: | ---: |
| Monthly | 599900 INR minor units | ₹5,999/month | 1 |
| Yearly | 6599900 INR minor units | ₹65,999/year | 1 |

The plan has 60 employee seats, 60 registered-user seats, a ₹59 per-registered-user monthly fee (5900 minor units), the approved Enterprise module entitlements, and `attendanceLocationRequired=true`. Unrelated plans were not changed. No previous active monthly/yearly price rows were present in this target, so there was no prior active amount to report. The assigned organization subscription is `TRIAL`, uses the monthly Enterprise price, expires 365 days after assignment, and has no associated payment transaction. It was not marked paid and no PayU transaction was created.

## Demo data and access verification

Seeded organization-scoped data: 3 registered users, 1 employee profile, 1 department, 1 designation, 1 attendance record (explicitly imported sample data, not a live punch), 1 leave application, 1 job opening, 1 candidate, 1 application, 1 payroll record, 1 vendor, 1 employee document, and 0 payments. The three accounts have tenant memberships only; no tenant account has platform access.

The verifier logged in all four accounts, checked tenant and role claims, the Super Admin's two-permission boundary, the HR role's expected HR permissions, and the Employee's exact self-service permission allowlist. It confirmed Enterprise module access including employee, attendance, leave, payroll, recruitment, vendor, document, AI assistant, reports, and settings routes. It also checked organization settings, employee self-profile scope, and rejection of a JWT with a tampered organization claim.

Cross-organization profile access could not be exercised because this isolated target contains no other active organization/profile. The existing demo organizations are in a different database; they were not inspected or modified. Same-organization employee profile access was tested. Actual camera/GPS attendance punch flow and browser UI navigation were not exercised by this backend provisioning verification.

## Files changed for this provisioning task

- `apps/api/src/dev/bootstrap-enterprise-demo-super-admin.ts`: guarded, repeat-safe local bootstrap with minimal permissions and restricted credential output.
- `apps/api/src/dev/seed-subscription-demos.ts`: isolated Enterprise Demo 2 configuration, catalog alignment through existing services, tenant data, and trial assignment.
- `apps/api/src/dev/verify-enterprise-demo-2.ts`: local login, entitlement, role, settings, sample-data, no-payment, and tenant-scope verification.
- `apps/api/package.json`: bootstrap, seed, and verification commands.
- `.gitignore`: ignores the local credential report.
- `ENTERPRISE_DEMO_2_EXECUTION_REPORT.md`: this execution report.
- Local ignored files: `apps/api/.env.demo-subscriptions.local` and `apps/api/ENTERPRISE_DEMO_2_LOCAL_CREDENTIALS.md` hold local seed configuration/credentials; neither is to be committed.

## Commands and results

- `pnpm --filter @hrm/api demo:bootstrap:enterprise-2-admin`: passed; repeat run reported `already-existed` and verified exact local target/limited permissions.
- `pnpm --filter @hrm/api demo:seed:enterprise-2`: passed; organization and three requested accounts created. A subsequent repeat was idempotent: existing matching trial, organization, and accounts retained.
- `pnpm --filter @hrm/api demo:verify:enterprise-2`: passed; logins, role/plan access, tenant claims, sample counts, settings, and no-payment invariant verified. Cross-organization request test reports not exercised due to no second organization in the isolated target.
- `pnpm --filter @hrm/api typecheck`: passed.
- `pnpm --filter @hrm/api build`: passed.
- Relevant Jest tests: passed, 5 suites / 105 tests (`auth.service`, `platform.service`, `subscriptions.service`, `plan-entitlement.service`, `employees.service`).

The installed Node.js is `24.22.0`; the workspace package engine requests `>=24.22.1 <25`, so pnpm emitted an engine warning during the successful commands. No resulting typecheck, build, or test failure was observed.

## Remaining verification limits

- A real foreign-organization data-access attempt requires another tenant/profile in this isolated target. Testing against `hrm_dev` was intentionally excluded by the requested safety boundary.
- Attendance location enforcement was confirmed in plan configuration and guarded module access, but no live device location/camera check-in was attempted.
