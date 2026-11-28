# Employee Document Management and Profile Completion

## Implementation state

The employee document module is implemented in the existing Next.js and NestJS modular monolith. It persists document metadata and versions in PostgreSQL, while storing document bytes in a private local directory encrypted with AES-256-GCM. The additive database migration has **not** been applied to any database.

## Workflow

```mermaid
flowchart LR
  E[Employee / HR user] --> W[Next.js documents UI]
  W -->|JWT + tenant context| A[NestJS DocumentsModule]
  A -->|membership + permission + organization filters| DB[(PostgreSQL)]
  A -->|validated PDF/JPEG/PNG| FS[Private encrypted file storage]
  A -->|review / upload / file access| AL[Organization AuditLog]
  HR[HR manager / organization admin] --> W
```

## API inventory

All routes are under `/documents`, protected by the application’s global authentication, tenant, permission, and subscription guards; controller permissions and service-side active membership checks provide route-specific authorization.

| Method and route | Use |
|---|---|
| `GET /documents/me` | Current employee checklist and completion summary |
| `GET /documents/types` | Active organization document types |
| `POST /documents/me/types/:typeId` | Employee uploads a document version |
| `GET /documents/employees` | Tenant-scoped HR employee document listing |
| `GET /documents/employees/:employeeId` | Employee document profile for authorized HR |
| `POST /documents/employees/:employeeId/types/:typeId` | HR uploads on behalf of an employee |
| `GET /documents/history/:documentId` | Version and review history |
| `GET /documents/files/:versionId` | Authorized private file stream |
| `POST /documents/versions/:versionId/review` | Approve, reject, or request resubmission |
| `GET /documents/requirements` | Organization requirement rules |
| `GET /documents/types/manage` | HR/admin document catalogue management |
| `POST /documents/types` | Add an organization document type |
| `PATCH /documents/types/:id` | Update/deactivate an organization document type |
| `POST /documents/requirements` | Create/update a scoped required-document rule |
| `GET /documents/reports` | Completion summary and department/designation aggregates |

## Data model and migration

`apps/api/prisma/schema.prisma` adds `DocumentCategory`, `EmployeeDocumentStatus`, `DocumentType`, `DocumentRequirement`, `EmployeeDocument`, `DocumentVersion`, and `DocumentReview`, with organization-scoped relations, uniqueness, and query indexes. Migration `apps/api/prisma/migrations/20261116090000_employee_document_management/migration.sql` creates these structures additively, seeds optional default document types for existing organizations, and defines document permissions for existing employee, HR-manager, and organization-admin roles. It contains no `DROP`, `TRUNCATE`, or destructive rewrite statements. It was inspected but not applied.

## Security controls implemented

- Self identity is derived from the authenticated user and active membership; clients cannot select another tenant or employee for self-service.
- HR access resolves organization membership and role permissions from the database, then scopes document queries and mutations by that organization.
- Sensitive document access is restricted for HR users without `documents.sensitive.view`; an employee can access their own documents.
- Upload bytes are MIME/signature checked, size limited, encrypted before disk write, and stored under random opaque keys with restrictive local file permissions. Original names are sanitized and never used as storage paths.
- Versioned uploads and review status changes use serializable database transactions and audit entries. A failed upload transaction attempts to remove its encrypted file.
- Private streams use no-store, nosniff, and sandbox CSP headers. File reads are audited.
- Activation tokens/passwords are not part of this module. Malware scanning and managed object storage are not present in this repository and remain deployment/provider decisions.

## Frontend

Added employee self-service checklist and completion display, HR employee listing and detail/review screens, requirements/catalogue management, and completion reports. Routes live under `/documents`; sidebar visibility is permission-conditioned, while API authorization remains authoritative.

## Verification

- API TypeScript typecheck: pass.
- API production build: pass (see final command result for this work session).
- API Jest suite: 28 suites and 246 tests passed after making the existing attendance late-arrival test deterministic with a fixed clock. New tests cover private-storage encryption round-trip, rejection of MIME/content mismatch, fail-closed behavior without a key, missing-membership denial, and tenant-bound employee lookup.
- Web TypeScript typecheck: pass after correcting malformed expiry-input JSX and strict-null handling in the employee detail UI.
- Prisma schema validation: pass using a validation-only `DATABASE_URL`; validation does not connect to or prove compatibility with a running PostgreSQL database.
- Prisma client generation: blocked by Windows `EPERM` while renaming Prisma's query-engine DLL under the OneDrive workspace. No database was modified.
- Web production build: blocked before compilation by Next.js `spawn EPERM`. Enabling one worker thread did not resolve it and that experimental configuration was removed. Process inventory was denied by the current Windows environment, so concurrent external processes could not be ruled out.
- Database connectivity and migration application: not verified; migration intentionally remains unapplied.

## Configuration and deployment notes

Copy the new document settings in `.env.example` into the API environment:

```env
DOCUMENT_STORAGE_DIR=./private/documents
DOCUMENT_STORAGE_ENCRYPTION_KEY=<64 hex characters from a secure secret manager>
DOCUMENT_MAX_FILE_SIZE_MB=10
```

Use a persistent private filesystem outside the web root, back up the encryption key separately, and restrict access to the API runtime identity. Production startup validation requires a valid encryption key. Generate/review the migration, back up the database, then apply it through the deployment’s normal migration process; do not use `prisma db push` or reset commands. Configure monitoring and malware scanning before accepting sensitive production records.

## Known limitations

- Requirement matching supports department, designation, and employment type. The stored onboarding-stage field currently only treats a null stage or the literal `onboarding` as applicable because employee profiles do not yet have a lifecycle-stage field.
- Completion reports currently cap output at 2,000 employees and indicate truncation.
- Storage is local encrypted disk; multi-instance deployments need shared durable encrypted storage or a provider adapter before load balancing.
- No live PostgreSQL integration, malware scan, external email, or browser-to-running-app verification was possible in this session.

## Final consolidation and permission correction (2026-11-16)

- Sidebar navigation now has exactly one `Documents` entry for employee, HR manager, organization admin, and platform admin. The platform shell and tenant shell each route to the same `/documents` hub.
- Employee, HR, and organization-admin screens are role-specific sections inside that hub. Former `/documents/employees`, `/documents/requirements`, and `/documents/reports` entry routes redirect to the appropriate hub section. Employee detail pages remain nested module pages and remain organization scoped.
- The observed permission error came from the combined authorization contract: the shared sidebar previously hid the entry based on permission claims, the page initially called `/documents/me` even for users needing the HR view, the controller checked JWT permissions, and the service independently checked active membership/DB role permissions. The new hub selects an API flow by authenticated role, does not remove any backend guards, and reports missing grants clearly. Existing roles receive tenant grants through the additive document migration; HR requirement-management and the platform overview grant are added by `20261116120000_documents_role_consolidation`.
- Platform admin access is limited to `GET /platform/documents/overview`, guarded by the explicit `platform.documents.view` capability. The result contains only aggregate counts and explicitly does not expose employee records, tenant names, or files.
- Default upload limit is now 5 MB; configured values from 1–50 MB are returned with authorized profiles and enforced on the server. Both extension and MIME type must match, and content signatures are checked.
- Completion with no applicable mandatory rules displays `Setup needed`; it does not report a fabricated 100% score.
- Verification after consolidation: web typecheck pass; API typecheck pass; API production build pass; Prisma schema validation pass; document module unit tests: 7 tests pass; the final full API suite passes 29 suites and 255 tests. The platform overview authorization tests are included in that final count. The web production build still fails before compilation with Windows `spawn EPERM`; no database migration was applied. The new role-grant migration was inspected and is additive; it has not been applied to a database.
