# Project Overview

## Purpose

Build a cloud-hosted, multi-tenant Human Resource Management System (HRM) that supports multiple companies/organizations, multiple countries and country-specific HR policies, employee management, attendance, leave, payroll, recruitment, onboarding, performance, expenses, assets, reporting, notifications, audit logs, and administration.

## Users (initial roles)

- Platform / Super Administrator
- Company Administrator / HR Administrator
- HR Manager
- Line Manager / Approver
- Employee (self-service)
- Payroll Officer
- Recruiter / Hiring Manager

Final role matrix is subject to client confirmation.

## Scope (initial)

This repository currently contains only the project foundation and an initial vertical slice used to verify infrastructure, tooling, and connectivity. No production business logic is implemented.

## Assumptions (proposals, not approved)

- Modular monolith backend initially; microservices only with documented justification.
- PostgreSQL as primary datastore for relational integrity and transactions.
- pnpm monorepo with Next.js frontend and NestJS backend.
- Local development via Docker Compose (PostgreSQL).
- Multi-tenancy strategy to be selected after requirements and compliance review.

## Critical design concerns

- Multi-tenancy and tenant isolation
- Cross-country payroll and localization
- Data residency and privacy
- Role-based access control (RBAC) and permissions
- Attendance integrations (biometric, mobile, web, third-party)
- Auditability and immutable audit logs
- Backups and disaster recovery
- Data isolation between tenants

## Non-goals for this task

- Production authentication
- Payroll calculations
- Attendance rules
- Employee CRUD
- Complex approval workflows
- Legal or payroll compliance claims
