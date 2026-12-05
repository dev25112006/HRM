BEGIN;

CREATE TABLE "TrainingProgram" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "learningObjectives" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "provider" TEXT,
  "instructor" TEXT,
  "startsAt" TIMESTAMP(3),
  "endsAt" TIMESTAMP(3),
  "isPublished" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdById" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archivedAt" TIMESTAMP(3),
  CONSTRAINT "TrainingProgram_id_organizationId_key" UNIQUE ("id", "organizationId"),
  CONSTRAINT "TrainingProgram_dates_check" CHECK ("endsAt" IS NULL OR "startsAt" IS NULL OR "endsAt" >= "startsAt")
);
CREATE INDEX "TrainingProgram_org_published_archived_idx" ON "TrainingProgram"("organizationId", "isPublished", "archivedAt");

CREATE TABLE "TrainingEnrollment" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "programId" TEXT NOT NULL,
  "employeeProfileId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ASSIGNED' CHECK ("status" IN ('ASSIGNED','ENROLLED','IN_PROGRESS','COMPLETION_PENDING','COMPLETED','CANCELLED')),
  "assignedById" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TrainingEnrollment_program_org_fkey" FOREIGN KEY ("programId", "organizationId") REFERENCES "TrainingProgram"("id", "organizationId") ON DELETE CASCADE,
  CONSTRAINT "TrainingEnrollment_employee_org_fkey" FOREIGN KEY ("employeeProfileId", "organizationId") REFERENCES "EmployeeProfile"("id", "organizationId") ON DELETE CASCADE,
  CONSTRAINT "TrainingEnrollment_org_program_employee_key" UNIQUE ("organizationId", "programId", "employeeProfileId"),
  CONSTRAINT "TrainingEnrollment_id_organizationId_key" UNIQUE ("id", "organizationId")
);
CREATE INDEX "TrainingEnrollment_org_employee_status_idx" ON "TrainingEnrollment"("organizationId", "employeeProfileId", "status");

CREATE TABLE "SupportTicket" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "employeeProfileId" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "priority" TEXT NOT NULL DEFAULT 'NORMAL' CHECK ("priority" IN ('LOW','NORMAL','HIGH')),
  "status" TEXT NOT NULL DEFAULT 'OPEN' CHECK ("status" IN ('OPEN','IN_PROGRESS','WAITING_FOR_EMPLOYEE','RESOLVED','CLOSED')),
  "assigneeId" TEXT REFERENCES "User"("id") ON DELETE SET NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP(3),
  CONSTRAINT "SupportTicket_employee_org_fkey" FOREIGN KEY ("employeeProfileId", "organizationId") REFERENCES "EmployeeProfile"("id", "organizationId") ON DELETE CASCADE,
  CONSTRAINT "SupportTicket_id_organizationId_key" UNIQUE ("id", "organizationId")
);
CREATE INDEX "SupportTicket_org_employee_created_idx" ON "SupportTicket"("organizationId", "employeeProfileId", "createdAt");
CREATE INDEX "SupportTicket_org_status_priority_updated_idx" ON "SupportTicket"("organizationId", "status", "priority", "updatedAt");

CREATE TABLE "SupportTicketComment" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "ticketId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "body" TEXT NOT NULL,
  "isInternal" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupportTicketComment_ticket_org_fkey" FOREIGN KEY ("ticketId", "organizationId") REFERENCES "SupportTicket"("id", "organizationId") ON DELETE CASCADE
);
CREATE INDEX "SupportTicketComment_org_ticket_created_idx" ON "SupportTicketComment"("organizationId", "ticketId", "createdAt");

CREATE TABLE "SupportTicketAttachment" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "ticketId" TEXT NOT NULL,
  "storageKey" TEXT NOT NULL UNIQUE,
  "filename" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileSize" INTEGER NOT NULL,
  "uploadedById" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupportTicketAttachment_ticket_org_fkey" FOREIGN KEY ("ticketId", "organizationId") REFERENCES "SupportTicket"("id", "organizationId") ON DELETE CASCADE
);
CREATE INDEX "SupportTicketAttachment_org_ticket_idx" ON "SupportTicketAttachment"("organizationId", "ticketId");

CREATE TABLE "HrAsset" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "tagNumber" TEXT NOT NULL,
  "serialNumber" TEXT,
  "condition" TEXT NOT NULL DEFAULT 'GOOD' CHECK ("condition" IN ('NEW','GOOD','FAIR','DAMAGED')),
  "status" TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK ("status" IN ('AVAILABLE','ASSIGNED','MAINTENANCE','RETIRED')),
  "createdById" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HrAsset_org_tag_key" UNIQUE ("organizationId", "tagNumber"),
  CONSTRAINT "HrAsset_id_organizationId_key" UNIQUE ("id", "organizationId")
);
CREATE INDEX "HrAsset_org_status_category_idx" ON "HrAsset"("organizationId", "status", "category");

CREATE TABLE "HrAssetAssignment" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "assetId" TEXT NOT NULL,
  "employeeProfileId" TEXT NOT NULL,
  "assignedById" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "returnedAt" TIMESTAMP(3),
  "conditionAtAssignment" TEXT NOT NULL,
  "conditionAtReturn" TEXT,
  "status" TEXT NOT NULL DEFAULT 'ASSIGNED' CHECK ("status" IN ('ASSIGNED','RETURNED')),
  CONSTRAINT "HrAssetAssignment_asset_org_fkey" FOREIGN KEY ("assetId", "organizationId") REFERENCES "HrAsset"("id", "organizationId") ON DELETE CASCADE,
  CONSTRAINT "HrAssetAssignment_employee_org_fkey" FOREIGN KEY ("employeeProfileId", "organizationId") REFERENCES "EmployeeProfile"("id", "organizationId") ON DELETE CASCADE
);
CREATE INDEX "HrAssetAssignment_org_employee_status_idx" ON "HrAssetAssignment"("organizationId", "employeeProfileId", "status");
CREATE INDEX "HrAssetAssignment_org_asset_assigned_idx" ON "HrAssetAssignment"("organizationId", "assetId", "assignedAt");
CREATE UNIQUE INDEX "HrAssetAssignment_one_active_assignment_per_asset" ON "HrAssetAssignment"("assetId") WHERE "status" = 'ASSIGNED';

CREATE TABLE "AssetRequest" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE CASCADE,
  "assetId" TEXT NOT NULL,
  "employeeProfileId" TEXT NOT NULL,
  "requestType" TEXT NOT NULL CHECK ("requestType" IN ('ISSUE','RETURN')),
  "description" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN' CHECK ("status" IN ('OPEN','IN_PROGRESS','RESOLVED','REJECTED')),
  "resolvedById" TEXT REFERENCES "User"("id") ON DELETE SET NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AssetRequest_asset_org_fkey" FOREIGN KEY ("assetId", "organizationId") REFERENCES "HrAsset"("id", "organizationId") ON DELETE CASCADE,
  CONSTRAINT "AssetRequest_employee_org_fkey" FOREIGN KEY ("employeeProfileId", "organizationId") REFERENCES "EmployeeProfile"("id", "organizationId") ON DELETE CASCADE
);
CREATE INDEX "AssetRequest_org_employee_created_idx" ON "AssetRequest"("organizationId", "employeeProfileId", "createdAt");
CREATE INDEX "AssetRequest_org_status_created_idx" ON "AssetRequest"("organizationId", "status", "createdAt");

WITH defs("key", "name", "description", "module", "action") AS (
  VALUES
    ('training.self', 'View assigned training', 'View and start the authenticated employee training', 'training', 'self'),
    ('training.manage', 'Manage training', 'Manage training programs and enrollment in the assigned organization', 'training', 'manage'),
    ('helpdesk.self', 'Use employee helpdesk', 'Create and view own support tickets', 'helpdesk', 'self'),
    ('helpdesk.manage', 'Manage helpdesk tickets', 'Manage organization support tickets', 'helpdesk', 'manage'),
    ('helpdesk.internal', 'Add internal helpdesk notes', 'Add private internal notes to support tickets', 'helpdesk', 'internal'),
    ('assets.self', 'View assigned assets', 'View own assigned assets and submit requests', 'assets', 'self'),
    ('assets.manage', 'Manage assets', 'Manage asset inventory and assignment for the assigned organization', 'assets', 'manage'),
    ('ai.chat', 'Use Enterprise employee assistant', 'Use the Enterprise employee AI assistant', 'ai', 'chat')
)
INSERT INTO "Permission" ("id", "key", "name", "description", "module", "action", "createdAt")
SELECT substr(md5("key"),1,8)||'-'||substr(md5("key"),9,4)||'-'||substr(md5("key"),13,4)||'-'||substr(md5("key"),17,4)||'-'||substr(md5("key"),21,12), "key", "name", "description", "module", "action", CURRENT_TIMESTAMP
FROM defs ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r JOIN "Permission" p ON
  (r."key" = 'employee' AND p."key" IN ('training.self','helpdesk.self','assets.self','ai.chat')) OR
  (r."key" IN ('org_admin','hr_manager') AND p."key" IN ('training.self','training.manage','helpdesk.self','helpdesk.manage','helpdesk.internal','assets.self','assets.manage'))
WHERE r."scope" = 'ORGANIZATION' AND r."organizationId" IS NOT NULL
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

COMMIT;
