# Requirements Discovery

## Confirmed facts

- Project type: Human Resource Management System (HRM).
- Hosting: cloud-hosted.
- Tenancy: multi-tenant (multiple companies/organizations).
- Geography: may support multiple countries and country-specific HR policies.
- Feature areas in scope: employee management, org hierarchy, attendance (multiple methods), leave management and approvals, payroll and country-specific compensation, recruitment, onboarding, performance management, expenses, assets, reporting, notifications, audit logs, administration.
- Repository: pnpm monorepo, modular monolith.
- Initial stack: Next.js (TS), NestJS (TS), PostgreSQL, Prisma, Docker Compose.

## Unresolved questions (client confirmation required)

- Expected employee count (current and 3-5 year projection).
- Launch countries and rollout order.
- Payroll requirements: in-house vs. outsourced, tax/SS contributions, pay cycles, statutory reporting.
- Budget and timeline / deadline.
- Integration requirements: SSO/IdP, HRIS imports, accounting/ERP, time clocks, biometric devices, banking/payout.
- Data residency and privacy obligations per country.
- Supported languages and localization.
- Mobile requirements (native vs. responsive web/PWA).
- SLA, uptime, and support expectations.
- Existing data migration needs.
- Branding / white-labeling requirements.

## Business rules to clarify

- Tenant onboarding and provisioning flow.
- Company vs. organization vs. branch vs. department hierarchy.
- Employment types (full-time, contract, intern, etc.) and country-specific variants.
- Leave types, accrual rules, carry-over, encashment.
- Attendance capture methods and validation rules.
- Approval chains and escalation.
- Payroll calculation inputs and country-specific rules.
- Role/permission matrix and segregation of duties.
- Audit retention periods.
- Data deletion / right-to-be-forgotten handling.

## Client discovery checklist

- [ ] Confirm employee count and growth projection.
- [ ] Confirm launch countries and legal entities.
- [ ] Confirm payroll scope and statutory obligations per country.
- [ ] Confirm budget, deadline, and phasing.
- [ ] Confirm integration list and vendors.
- [ ] Confirm data residency / privacy constraints.
- [ ] Confirm authentication/SSO requirements.
- [ ] Confirm mobile strategy.
- [ ] Confirm reporting and analytics needs.
- [ ] Confirm audit/compliance retention requirements.
- [ ] Confirm support and SLA expectations.
- [ ] Confirm migration of existing HR data.
- [ ] Confirm localization/language requirements.
