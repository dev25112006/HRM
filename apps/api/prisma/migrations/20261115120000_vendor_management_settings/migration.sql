-- Additive tenant-scoped vendor storage and persisted platform setting values.
CREATE TYPE "VendorStatus" AS ENUM ('ACTIVE', 'PENDING', 'ON_HOLD', 'INACTIVE');

CREATE TABLE "Vendor" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "vendorName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "contactPerson" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "description" TEXT,
    "status" "VendorStatus" NOT NULL DEFAULT 'PENDING',
    "rating" DECIMAL(2,1),
    "notes" TEXT,
    "archivedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Vendor_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlatformSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedBy" TEXT,
    CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("key")
);

CREATE UNIQUE INDEX "Vendor_organizationId_email_key" ON "Vendor"("organizationId", "email");
-- Case-insensitive duplicate protection; archived vendors do not block recreation.
CREATE UNIQUE INDEX "Vendor_org_name_category_active_key" ON "Vendor"("organizationId", lower("vendorName"), lower("category")) WHERE "archivedAt" IS NULL;
CREATE INDEX "Vendor_organizationId_status_createdAt_idx" ON "Vendor"("organizationId", "status", "createdAt");
CREATE INDEX "Vendor_organizationId_category_idx" ON "Vendor"("organizationId", "category");
CREATE INDEX "Vendor_organizationId_vendorName_idx" ON "Vendor"("organizationId", "vendorName");
CREATE INDEX "Vendor_createdById_idx" ON "Vendor"("createdById");
CREATE INDEX "Vendor_updatedById_idx" ON "Vendor"("updatedById");

ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

WITH definitions("key", "name", "description", "module", "action") AS (
  VALUES
    ('vendors.view', 'View vendors', 'View vendors for assigned organization', 'vendors', 'view'),
    ('vendors.manage', 'Manage vendors', 'Create and manage vendors for assigned organization', 'vendors', 'manage'),
    ('roles.manage', 'Manage organization roles', 'Assign non-platform permissions to organization roles', 'settings', 'manage'),
    ('settings.organization.view', 'View organization settings', 'View organization settings permitted to the assigned HR role', 'settings', 'view'),
    ('settings.attendance.manage', 'Manage attendance settings', 'Manage organization attendance configuration', 'settings', 'manage'),
    ('settings.leave.manage', 'Manage leave settings', 'Manage organization leave configuration', 'settings', 'manage'),
    ('settings.payroll.manage', 'Manage payroll settings', 'Manage organization payroll configuration', 'settings', 'manage'),
    ('settings.hr.manage', 'Manage HR settings', 'Manage assigned HR configuration', 'settings', 'manage')
)
INSERT INTO "Permission" ("id", "key", "name", "description", "module", "action", "createdAt")
SELECT substr(md5("key"), 1, 8) || '-' || substr(md5("key"), 9, 4) || '-' || substr(md5("key"), 13, 4) || '-' || substr(md5("key"), 17, 4) || '-' || substr(md5("key"), 21, 12),
       "key", "name", "description", "module", "action", CURRENT_TIMESTAMP
FROM definitions
ON CONFLICT ("key") DO NOTHING;
