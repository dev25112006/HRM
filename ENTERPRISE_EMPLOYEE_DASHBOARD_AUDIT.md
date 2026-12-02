# Enterprise Employee Dashboard Audit

Audit date: 2026-11-30

## Scope and method

Reviewed the existing Next.js employee routes/navigation, NestJS modules/controllers/services, Prisma models, entitlement registry/guard, and existing document storage and UI. The Enterprise Demo 2 employee login was not repeated in a browser in this audit; the previous browser automation session was stopped by the safety check when it could not determine the active URL. The employee API authentication was directly verified in the preceding auth work: employee role and `enterprise-demo-2` organization context were returned, and `/platform/me` denied the tenant user.

## Existing employee experience

The actual employee dashboard is implemented at `apps/web/src/app/employee/dashboard/page.tsx`. It reads the employee's own `/auth/me`, attendance, leave/payroll personal reports, profile, and document completion. Attendance, leave, payslips, profile, settings, reports, and documents pages already exist. The common sidebar's employee navigation includes dashboard, profile, attendance, leave, payslips, documents, and reports; the older employee navbar contains fewer entries. The dashboard shows no fake training/helpdesk/asset records.

## Module findings

| Module | Frontend | Backend / data | Finding |
| --- | --- | --- | --- |
| Attendance | Existing employee route and dashboard chart | Attendance APIs and `AttendanceRecord` | Present; API uses authenticated employee context. |
| Leave | Existing request/balance UI | Leave APIs, balances, approvals and attachments | Present. |
| Payslips | Existing payroll UI | Payroll APIs and `PayrollRecord` | Present. |
| Documents | `/documents` and `MyDocuments` | Full `DocumentType`, `EmployeeDocument`, `DocumentVersion`, `DocumentReview` tables, controller/service, private file endpoint | Present; not absent. Existing storage validates extension/MIME/signature, enforces a configured size cap, encrypts with AES-256-GCM, stores outside public assets, and serves files via authenticated no-store responses. Service scopes rows to the authenticated tenant and employee. Employee-facing document types are organization-configurable and are not restricted to exactly Resume + Aadhaar on Professional plans yet. |
| Training | No employee page or nav entry | No training/course/enrollment model, API module, or route | Missing end to end. Plan key `training-development` exists as catalog metadata only. |
| Helpdesk | No employee page or nav entry | No support-ticket model, API module, or route | Missing end to end. Plan key `employee-helpdesk` exists as catalog metadata only. |
| Asset management | No employee page or nav entry | No asset/assignment model, API module, or route | Missing end to end. Plan key `asset-management` exists as catalog metadata only. |
| AI chatbot | No employee chat component or API integration | Search found no AI provider client/configuration or chat service. `AiInsights` consumes static mock insights and is not a working provider integration. | Missing. No provider/key/model configuration is available; responses must not be fabricated. |

## Authorization and entitlement findings

`SubscriptionAccessGuard` enforces subscription lifecycle and module-list entitlements only for module routes in `PLAN_MODULES`. The three enterprise feature entries are present in the catalog but currently have no backend routes, so no service-level entitlement gate can protect them. Existing employee role checks are largely in API permissions and employee-specific queries; any new features need separate employee-self and management permission checks plus organization scoping.

Professional document storage already has `maxDocumentsPerEmployee` support, but that is a generic arbitrary-file count. It does not enforce one record per named category or restrict the Professional employee view/upload API to the two required document categories. Existing Aadhaar document type is marked sensitive, but identity numbers are not an existing stored field and no OCR/verification integration exists. No Aadhaar OCR will be introduced.

## Configuration and operational blockers

- No AI provider configuration was found. An employee chat UI can be implemented safely, but actual AI answers require a server-side provider/model/key and rate-limit configuration.
- Private document uploads require `DOCUMENT_STORAGE_ENCRYPTION_KEY` (64 hexadecimal characters) and private storage configuration. The key must remain server-side.
- The earlier local API restart attempt in the auth task was blocked by a Prisma client/engine mismatch and restricted engine download. New database-backed features will require generated Prisma types and migration application against an approved non-production database before their live API behavior can be verified.

## Audit conclusion

The existing employee shell should be extended in place. Training, Helpdesk, and Asset Management require new backend and data-layer work. Enterprise chatbot requires an approved AI integration configuration. Documents should reuse the current encrypted document pipeline and add Professional category/count policy enforcement without duplicating document tables.
