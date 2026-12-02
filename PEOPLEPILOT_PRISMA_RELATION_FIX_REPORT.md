# PeoplePilot Prisma Relation Fix Report

Date: 2026-11-30

## Result

The current Prisma schema is relation-valid. The original 16 P1012 errors are resolved by pairing the employee-experience actor relations with inverse collections on `User`, while the organization ownership relations remain the existing unnamed `Organization` relations.

No migration was applied and no database tables or migration history were modified.

## Exact relation fields

The employee-experience models use these explicit named relations to `User`:

```prisma
TrainingProgram.createdBy          @relation("TrainingProgramCreatedBy")
TrainingEnrollment.assignedBy      @relation("TrainingEnrollmentAssignedBy")
SupportTicket.assignee             @relation("SupportTicketAssignee")
SupportTicketComment.author        @relation("SupportTicketCommentAuthor")
SupportTicketAttachment.uploadedBy @relation("SupportTicketAttachmentUploader")
HrAsset.createdBy                  @relation("HrAssetCreatedBy")
HrAssetAssignment.assignedBy       @relation("HrAssetAssignmentAssignedBy")
AssetRequest.resolvedBy            @relation("AssetRequestResolvedBy")
```

The matching inverse fields now present on `User` are:

```prisma
trainingProgramsCreated          TrainingProgram[]         @relation("TrainingProgramCreatedBy")
trainingEnrollmentsAssigned      TrainingEnrollment[]      @relation("TrainingEnrollmentAssignedBy")
supportTicketsAssigned           SupportTicket[]           @relation("SupportTicketAssignee")
supportTicketCommentsAuthored    SupportTicketComment[]    @relation("SupportTicketCommentAuthor")
supportTicketAttachmentsUploaded SupportTicketAttachment[] @relation("SupportTicketAttachmentUploader")
hrAssetsCreated                  HrAsset[]                 @relation("HrAssetCreatedBy")
hrAssetAssignmentsMade           HrAssetAssignment[]       @relation("HrAssetAssignmentAssignedBy")
assetRequestsResolved            AssetRequest[]            @relation("AssetRequestResolvedBy")
```

`Organization` already has the correct ownership-side inverse collections:

```prisma
trainingPrograms         TrainingProgram[]
trainingEnrollments      TrainingEnrollment[]
supportTickets           SupportTicket[]
supportTicketComments    SupportTicketComment[]
supportTicketAttachments SupportTicketAttachment[]
hrAssets                 HrAsset[]
hrAssetAssignments       HrAssetAssignment[]
assetRequests            AssetRequest[]
```

These must remain unnamed because they correspond to each model’s separate `organization` relation. Adding the `User` actor relation names to `Organization` would create duplicate/ambiguous relation definitions rather than fix the schema.

## Cardinality and referential behavior

- Required actor foreign keys remain required: `createdBy`, `assignedBy`, `author`, `uploadedBy`.
- Optional actor foreign keys remain optional: `assignee`, `resolvedBy`.
- Existing `fields` and `references` are unchanged.
- Existing `onDelete` and `onUpdate` behavior is unchanged, including `Restrict`, `SetNull`, `Cascade`, and `NoAction` actions.
- Existing organization and composite tenant-scoped foreign keys remain unchanged.
- No models, scalar fields, permissions, or business logic were removed or weakened.

## Files inspected

- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/20261130110000_public_recruitment/migration.sql`
- `apps/api/prisma/migrations/20261130130000_employee_experience_modules/migration.sql`
- `apps/api/prisma/migrations/20261130150000_asset_return_condition/migration.sql`

The employee-experience migration confirms the organization-scoped tables and composite foreign keys represented by the schema. The asset return-condition migration depends on `AssetRequest` and remains pending.

## Validation results

The package-level Prisma binary attempted a blocked engine download, so the project wrapper was used for the schema-only operations.

Commands and results:

```text
node scripts/prisma.cjs format     PASS
node scripts/prisma.cjs validate   PASS — The schema at prisma\schema.prisma is valid
pnpm --filter @hrm/api typecheck   PASS
```

Relevant tests:

```text
pnpm --filter @hrm/api exec jest src/employee-experience/employee-experience.service.spec.ts src/ai/employee-ai.controller.spec.ts --runInBand

PASS — 2 suites, 6 tests
```

## Prisma Client generation

Command:

```text
node scripts/prisma.cjs generate
```

Result: **blocked**. Prisma reached the existing generated-client directory but failed to rename the Windows query-engine file:

```text
EPERM: operation not permitted, rename ...query_engine-windows.dll.node.tmp... -> ...query_engine-windows.dll.node
```

The API dev watcher’s automatic generation failed for the same underlying environment issue. This is not a schema validation error.

## API startup

Startup was attempted only after verifying the demo environment URL was pinned in memory to:

```text
127.0.0.1:15432/hrm_demo_subscriptions
```

Command:

```text
pnpm --filter @hrm/api dev
```

Result: **not started**. The watcher stopped during Prisma engine download/generation with `ECONNREFUSED 127.0.0.1:9`, before NestJS API startup. A direct generation retry then encountered the Windows `EPERM` rename error above.

Therefore API startup and browser behavior are not claimed as successful.

## Database and migration safety

- No migration was applied.
- No `migrate reset`, `db push`, table drop, truncate, volume deletion, or manual migration-history change was run.
- The three pending migrations were preserved:
  - `20261130110000_public_recruitment`
  - `20261130130000_employee_experience_modules`
  - `20261130150000_asset_return_condition`
- No `hrm_dev` or production database was modified.

## Remaining blockers and next step

1. Resolve the Windows Prisma query-engine file lock/permission issue and allow the required Prisma engine download in the environment.
2. Re-run `node scripts/prisma.cjs generate`.
3. Re-run `pnpm --filter @hrm/api dev` with the same positively verified demo database target.
4. Apply the three migrations only under separate authorization and only after the required backup/readiness review; this task did not apply them.
