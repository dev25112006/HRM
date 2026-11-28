# Decisions

Entries distinguish proposals from approved decisions. Items marked "Proposed" are recommendations pending client/stakeholder approval. Items marked "Approved" are confirmed.

## D-001 Modular monolith (Proposed)

Use a modular monolith initially. Microservices only with documented justification.

## D-002 Stack (Proposed)

Next.js + TypeScript (frontend), NestJS + TypeScript (backend), PostgreSQL, Prisma, pnpm, Docker Compose.

## D-003 PostgreSQL as primary DB (Proposed)

Relational integrity and transactions benefit HR records, employment relationships, approvals, payroll.

## D-004 Multi-tenancy strategy (Unresolved)

Options documented in ARCHITECTURE.md. Not yet selected.

## D-005 Authentication mechanism (Unresolved)

Secure session or token-based architecture to be selected after security analysis.

## D-006 Redis introduction (Proposed, deferred)

Introduce Redis for cache/background jobs only when justified.

## D-007 Object storage (Proposed, deferred)

S3-compatible storage configured later.

## D-008 No full schema yet (Approved for this task)

Prisma configured but complete HRM schema not finalized pending requirements.

## D-009 No production auth/payroll/attendance/CRUD in initial slice (Approved)

Initial vertical slice only verifies foundation.
