# Architecture

## Style

Modular monolith. Backend organized into clearly separated domain modules. Microservices are not introduced without a documented reason.

## High-level components

- `apps/web` - Next.js frontend (React, TypeScript, Tailwind CSS).
- `apps/api` - NestJS backend (TypeScript), exposes REST API.
- `packages/shared` - Shared TypeScript contracts and utilities only where appropriate.
- PostgreSQL - primary relational datastore.
- Redis - cache and background jobs, introduced when justified.
- S3-compatible object storage - files/documents, configured later.

## Proposed backend modules (initial boundaries)

- `common` / `config` - configuration and validation.
- `health` - health/readiness endpoints.
- `tenancy` - tenant resolution and isolation (to be designed).
- `identity` / `auth` - authentication and authorization (to be designed).
- `employees`, `organization`, `attendance`, `leave`, `payroll`, `recruitment`, `onboarding`, `performance`, `expenses`, `assets`, `reporting`, `notifications`, `audit` - domain modules (to be implemented in later phases).

## Tenancy strategy options

1. Shared database, shared schema, tenant column (row-level) with strict query filtering.
2. Shared database, schema per tenant.
3. Database per tenant.

Selection depends on isolation, compliance, data residency, and operational cost requirements. Not yet approved.

## Security boundaries

- Tenant isolation enforced at data access layer; never trust client-supplied tenant identifiers without server-side resolution.
- Role-based access control (RBAC) with least privilege.
- Input validation at API boundary (class-validator / zod).
- Secrets via environment variables; never committed.
- CORS restricted to known origins; no permissive defaults.
- No sensitive employee data in logs.
- Audit logs for sensitive actions.

## Technology rationale

- NestJS: structured, modular, testable, TypeScript-first.
- Next.js: SSR/SSG, routing, performance, TypeScript.
- PostgreSQL: relational integrity, transactions, mature ecosystem.
- Prisma: type-safe ORM, migrations.
- pnpm: efficient monorepo dependency management.
- Docker Compose: reproducible local infrastructure.

## Data and compliance

Legal and payroll compliance is not claimed until requirements are validated per country. Data residency, retention, and deletion policies are to be defined.
