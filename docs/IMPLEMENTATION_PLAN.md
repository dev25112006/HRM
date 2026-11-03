# Implementation Plan

## Phase 0 - Foundation (current task)

- Inspect workspace.
- Create documentation.
- Initialize pnpm monorepo, apps, shared package.
- Docker Compose for PostgreSQL.
- Configure TypeScript, linting, formatting, env validation.
- Prisma configured (schema not finalized).
- Initial vertical slice: app shell, placeholder dashboard, health endpoint, connectivity check, tests.

Acceptance criteria:
- `pnpm install` succeeds.
- `pnpm typecheck` passes.
- `pnpm lint` passes.
- `pnpm test` passes.
- `pnpm build` succeeds.
- Web renders shell and dashboard.
- API health endpoint responds.
- Frontend successfully calls API health endpoint.

## Phase 1 - Requirements and security design

- Client discovery sessions.
- Finalize tenancy, auth, RBAC, audit strategy.
- Security review and threat model.

## Phase 2 - Identity and tenancy

- Authentication, authorization, tenant provisioning, user management.

## Phase 3 - Core HR

- Organization hierarchy, employees, positions, departments.

## Phase 4 - Attendance and leave

- Attendance capture methods, leave types, approvals.

## Phase 5 - Payroll

- Country-specific payroll engines, payslips, statutory reporting.

## Phase 6 - Talent and operations

- Recruitment, onboarding, performance, expenses, assets.

## Phase 7 - Reporting, notifications, audit

- Dashboards, reports, notifications, audit logs.

## Phase 8 - Hardening and launch

- Performance, security, backups, DR, monitoring, go-live.

Dependencies: each phase depends on prior phases' data models and security foundations.
