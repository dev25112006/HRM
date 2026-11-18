-- Employee document management is additive. Existing employee and audit data is untouched.
CREATE TYPE "DocumentCategory" AS ENUM ('PERSONAL', 'PROFESSIONAL', 'EDUCATIONAL', 'EMPLOYMENT', 'BANKING_PAYROLL', 'OTHER');
CREATE TYPE "EmployeeDocumentStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'RESUBMISSION_REQUIRED', 'EXPIRED');

CREATE TABLE "DocumentType" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "category" "DocumentCategory" NOT NULL,
  "description" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "isSensitive" BOOLEAN NOT NULL DEFAULT FALSE,
  "employeeCanUpload" BOOLEAN NOT NULL DEFAULT TRUE,
  "requiresExpiry" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DocumentType_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DocumentRequirement" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "documentTypeId" TEXT NOT NULL,
  "scopeKey" TEXT NOT NULL,
  "departmentId" TEXT,
  "designationId" TEXT,
  "employmentType" "EmploymentType",
  "onboardingStage" TEXT,
  "isRequired" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DocumentRequirement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EmployeeDocument" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "employeeProfileId" TEXT NOT NULL,
  "documentTypeId" TEXT NOT NULL,
  "currentVersionNumber" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EmployeeDocument_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DocumentVersion" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "employeeDocumentId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "storageKey" TEXT NOT NULL,
  "originalFilename" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileSize" INTEGER NOT NULL,
  "status" "EmployeeDocumentStatus" NOT NULL DEFAULT 'SUBMITTED',
  "uploadedById" TEXT NOT NULL,
  "expiryDate" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DocumentVersion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DocumentReview" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "documentVersionId" TEXT NOT NULL,
  "reviewerId" TEXT NOT NULL,
  "status" "EmployeeDocumentStatus" NOT NULL,
  "remarks" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentReview_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DocumentType_organizationId_key_key" ON "DocumentType"("organizationId", "key");
CREATE UNIQUE INDEX "DocumentType_id_organizationId_key" ON "DocumentType"("id", "organizationId");
CREATE INDEX "DocumentType_organizationId_category_isActive_idx" ON "DocumentType"("organizationId", "category", "isActive");
CREATE UNIQUE INDEX "DocumentRequirement_organizationId_scopeKey_key" ON "DocumentRequirement"("organizationId", "scopeKey");
CREATE INDEX "DocumentRequirement_organizationId_isRequired_idx" ON "DocumentRequirement"("organizationId", "isRequired");
CREATE INDEX "DocumentRequirement_departmentId_organizationId_idx" ON "DocumentRequirement"("departmentId", "organizationId");
CREATE INDEX "DocumentRequirement_designationId_organizationId_idx" ON "DocumentRequirement"("designationId", "organizationId");
CREATE UNIQUE INDEX "EmployeeDocument_organizationId_employeeProfileId_documentTypeId_key" ON "EmployeeDocument"("organizationId", "employeeProfileId", "documentTypeId");
CREATE UNIQUE INDEX "EmployeeDocument_id_organizationId_key" ON "EmployeeDocument"("id", "organizationId");
CREATE INDEX "EmployeeDocument_organizationId_employeeProfileId_updatedAt_idx" ON "EmployeeDocument"("organizationId", "employeeProfileId", "updatedAt");
CREATE UNIQUE INDEX "DocumentVersion_storageKey_key" ON "DocumentVersion"("storageKey");
CREATE UNIQUE INDEX "DocumentVersion_employeeDocumentId_version_key" ON "DocumentVersion"("employeeDocumentId", "version");
CREATE UNIQUE INDEX "DocumentVersion_id_organizationId_key" ON "DocumentVersion"("id", "organizationId");
CREATE INDEX "DocumentVersion_organizationId_status_createdAt_idx" ON "DocumentVersion"("organizationId", "status", "createdAt");
CREATE INDEX "DocumentVersion_employeeDocumentId_version_idx" ON "DocumentVersion"("employeeDocumentId", "version");
CREATE INDEX "DocumentReview_organizationId_documentVersionId_createdAt_idx" ON "DocumentReview"("organizationId", "documentVersionId", "createdAt");
CREATE INDEX "DocumentReview_reviewerId_createdAt_idx" ON "DocumentReview"("reviewerId", "createdAt");

ALTER TABLE "DocumentType" ADD CONSTRAINT "DocumentType_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentRequirement" ADD CONSTRAINT "DocumentRequirement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentRequirement" ADD CONSTRAINT "DocumentRequirement_documentTypeId_organizationId_fkey" FOREIGN KEY ("documentTypeId", "organizationId") REFERENCES "DocumentType"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentRequirement" ADD CONSTRAINT "DocumentRequirement_departmentId_organizationId_fkey" FOREIGN KEY ("departmentId", "organizationId") REFERENCES "Department"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentRequirement" ADD CONSTRAINT "DocumentRequirement_designationId_organizationId_fkey" FOREIGN KEY ("designationId", "organizationId") REFERENCES "Designation"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeDocument" ADD CONSTRAINT "EmployeeDocument_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeDocument" ADD CONSTRAINT "EmployeeDocument_employeeProfileId_organizationId_fkey" FOREIGN KEY ("employeeProfileId", "organizationId") REFERENCES "EmployeeProfile"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeDocument" ADD CONSTRAINT "EmployeeDocument_documentTypeId_organizationId_fkey" FOREIGN KEY ("documentTypeId", "organizationId") REFERENCES "DocumentType"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentVersion" ADD CONSTRAINT "DocumentVersion_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentVersion" ADD CONSTRAINT "DocumentVersion_employeeDocumentId_organizationId_fkey" FOREIGN KEY ("employeeDocumentId", "organizationId") REFERENCES "EmployeeDocument"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentVersion" ADD CONSTRAINT "DocumentVersion_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentReview" ADD CONSTRAINT "DocumentReview_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentReview" ADD CONSTRAINT "DocumentReview_documentVersionId_organizationId_fkey" FOREIGN KEY ("documentVersionId", "organizationId") REFERENCES "DocumentVersion"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentReview" ADD CONSTRAINT "DocumentReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

WITH defaults("key", "name", "category", "sensitive", "employeeUpload", "requiresExpiry") AS (VALUES
  ('aadhaar', 'Aadhaar Card', 'PERSONAL', TRUE, TRUE, FALSE), ('pan', 'PAN Card', 'PERSONAL', TRUE, TRUE, FALSE),
  ('passport', 'Passport', 'PERSONAL', TRUE, TRUE, TRUE), ('voter-id', 'Voter ID', 'PERSONAL', TRUE, TRUE, FALSE),
  ('driving-licence', 'Driving Licence', 'PERSONAL', TRUE, TRUE, TRUE), ('passport-photo', 'Passport-size Photograph', 'PERSONAL', FALSE, TRUE, FALSE),
  ('address-proof', 'Address Proof', 'PERSONAL', TRUE, TRUE, FALSE), ('resume', 'Resume / CV', 'PROFESSIONAL', FALSE, TRUE, FALSE),
  ('experience-letter', 'Previous Employment Experience Letter', 'PROFESSIONAL', FALSE, TRUE, FALSE), ('relieving-letter', 'Relieving Letter', 'PROFESSIONAL', FALSE, TRUE, FALSE),
  ('previous-salary-slips', 'Previous Salary Slips', 'PROFESSIONAL', TRUE, TRUE, FALSE), ('previous-offer-letter', 'Offer Letter from Previous Employer', 'PROFESSIONAL', TRUE, TRUE, FALSE),
  ('experience-certificate', 'Experience Certificate', 'PROFESSIONAL', FALSE, TRUE, FALSE), ('class-10-certificate', '10th Marksheet / Certificate', 'EDUCATIONAL', FALSE, TRUE, FALSE),
  ('class-12-certificate', '12th Marksheet / Certificate', 'EDUCATIONAL', FALSE, TRUE, FALSE), ('graduation-degree', 'Graduation Marksheet / Degree', 'EDUCATIONAL', FALSE, TRUE, FALSE),
  ('post-graduation', 'Post-Graduation Certificate', 'EDUCATIONAL', FALSE, TRUE, FALSE), ('other-education', 'Other Educational Certificates', 'EDUCATIONAL', FALSE, TRUE, FALSE),
  ('company-offer', 'Current Company Offer Letter', 'EMPLOYMENT', FALSE, FALSE, FALSE), ('appointment-letter', 'Appointment Letter', 'EMPLOYMENT', FALSE, FALSE, FALSE),
  ('joining-letter', 'Joining Letter', 'EMPLOYMENT', FALSE, FALSE, FALSE), ('employment-agreement', 'Signed Employment Agreement', 'EMPLOYMENT', TRUE, FALSE, FALSE),
  ('nda', 'NDA / Confidentiality Agreement', 'EMPLOYMENT', TRUE, FALSE, FALSE), ('employee-declaration', 'Employee Declaration', 'EMPLOYMENT', FALSE, TRUE, FALSE),
  ('emergency-contact', 'Emergency Contact Details', 'EMPLOYMENT', TRUE, TRUE, FALSE), ('bank-cheque', 'Bank Passbook / Cancelled Cheque', 'BANKING_PAYROLL', TRUE, TRUE, FALSE),
  ('bank-proof', 'Bank Account Proof', 'BANKING_PAYROLL', TRUE, TRUE, FALSE), ('other-payroll', 'Other Payroll-related Documents', 'BANKING_PAYROLL', TRUE, TRUE, FALSE),
  ('medical-fitness', 'Medical Fitness Certificate', 'OTHER', TRUE, TRUE, TRUE), ('training-certificate', 'Training Certificate', 'OTHER', FALSE, TRUE, FALSE),
  ('professional-certification', 'Professional Certification', 'OTHER', FALSE, TRUE, TRUE), ('other-document', 'Other Documents', 'OTHER', FALSE, TRUE, FALSE)
)
INSERT INTO "DocumentType" ("id", "organizationId", "key", "name", "category", "isSensitive", "employeeCanUpload", "requiresExpiry", "updatedAt")
SELECT substr(md5(o."id" || d."key"), 1, 8) || '-' || substr(md5(o."id" || d."key"), 9, 4) || '-' || substr(md5(o."id" || d."key"), 13, 4) || '-' || substr(md5(o."id" || d."key"), 17, 4) || '-' || substr(md5(o."id" || d."key"), 21, 12),
       o."id", d."key", d."name", d."category"::"DocumentCategory", d."sensitive", d."employeeUpload", d."requiresExpiry", CURRENT_TIMESTAMP
FROM "Organization" o CROSS JOIN defaults d
ON CONFLICT ("organizationId", "key") DO NOTHING;

WITH definitions("key", "name", "description", "module", "action") AS (VALUES
  ('documents.self', 'Manage own documents', 'Submit and view own employee documents', 'documents', 'self'),
  ('documents.view', 'View employee documents', 'View documents within the assigned organization', 'documents', 'view'),
  ('documents.upload', 'Upload employee documents', 'Upload documents on behalf of employees', 'documents', 'upload'),
  ('documents.review', 'Review employee documents', 'Verify, reject, or request document resubmission', 'documents', 'review'),
  ('documents.requirements.manage', 'Manage document requirements', 'Configure document types and requirements', 'documents', 'requirements.manage'),
  ('documents.sensitive.view', 'View sensitive documents', 'View sensitive identity and payroll documents', 'documents', 'sensitive.view')
)
INSERT INTO "Permission" ("id", "key", "name", "description", "module", "action", "createdAt")
SELECT substr(md5("key"), 1, 8) || '-' || substr(md5("key"), 9, 4) || '-' || substr(md5("key"), 13, 4) || '-' || substr(md5("key"), 17, 4) || '-' || substr(md5("key"), 21, 12),
       "key", "name", "description", "module", "action", CURRENT_TIMESTAMP
FROM definitions ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP FROM "Role" r JOIN "Permission" p ON p."key" IN ('documents.self')
WHERE r."scope" = 'ORGANIZATION' AND r."organizationId" IS NOT NULL AND r."key" = 'employee'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP FROM "Role" r JOIN "Permission" p ON p."key" IN ('documents.self', 'documents.view', 'documents.upload', 'documents.review', 'documents.sensitive.view')
WHERE r."scope" = 'ORGANIZATION' AND r."organizationId" IS NOT NULL AND r."key" = 'hr_manager'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP FROM "Role" r JOIN "Permission" p ON p."key" LIKE 'documents.%'
WHERE r."scope" = 'ORGANIZATION' AND r."organizationId" IS NOT NULL AND r."key" = 'org_admin'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
