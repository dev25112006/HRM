BEGIN;

CREATE TYPE "JobPublicationStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED');
CREATE TYPE "PublicJobEventType" AS ENUM ('VIEW', 'APPLY_CLICK', 'APPLICATION_START', 'APPLICATION_SUBMISSION');

ALTER TABLE "JobOpening"
  ADD COLUMN "publicationStatus" "JobPublicationStatus" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN "publicVisible" BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN "publishedAt" TIMESTAMP(3),
  ADD COLUMN "expiresAt" TIMESTAMP(3),
  ADD COLUMN "responsibilities" TEXT,
  ADD COLUMN "requirements" TEXT,
  ADD COLUMN "qualifications" TEXT,
  ADD COLUMN "skills" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "employmentType" "EmploymentType",
  ADD COLUMN "salaryVisible" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN "salaryMinimum" DECIMAL(12,2),
  ADD COLUMN "salaryMaximum" DECIMAL(12,2),
  ADD COLUMN "salaryCurrency" TEXT DEFAULT 'USD';

UPDATE "JobOpening"
SET "publicationStatus" = CASE
  WHEN "isArchived" THEN 'ARCHIVED'::"JobPublicationStatus"
  WHEN "status" = 'CLOSED' THEN 'CLOSED'::"JobPublicationStatus"
  WHEN "isPublished" THEN 'PUBLISHED'::"JobPublicationStatus"
  ELSE 'DRAFT'::"JobPublicationStatus"
END,
"publishedAt" = CASE WHEN "isPublished" AND NOT "isArchived" AND "status" <> 'CLOSED' THEN "createdAt" ELSE NULL END;

CREATE INDEX "JobOpening_publicationStatus_publicVisible_expiresAt_idx"
  ON "JobOpening"("publicationStatus", "publicVisible", "expiresAt");

ALTER TABLE "Candidate"
  ADD COLUMN "currentLocation" TEXT,
  ADD COLUMN "currentEmploymentStatus" TEXT,
  ADD COLUMN "portfolioUrl" TEXT,
  ADD COLUMN "linkedInUrl" TEXT;

ALTER TABLE "JobApplication"
  ADD COLUMN "coverLetter" TEXT,
  ADD COLUMN "source" TEXT,
  ADD COLUMN "sourceReference" TEXT,
  ADD COLUMN "utmMedium" TEXT,
  ADD COLUMN "utmCampaign" TEXT,
  ADD COLUMN "consentAt" TIMESTAMP(3),
  ADD COLUMN "referenceNumber" TEXT,
  ADD COLUMN "resumeKey" TEXT,
  ADD COLUMN "resumeMimeType" TEXT,
  ADD COLUMN "resumeSizeBytes" INTEGER,
  ADD COLUMN "resumeFilename" TEXT;
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_organizationId_referenceNumber_key"
  UNIQUE ("organizationId", "referenceNumber");
ALTER TABLE "JobApplicationStageHistory" ALTER COLUMN "changedById" DROP NOT NULL;

CREATE TABLE "PublicJobEvent" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "jobOpeningId" TEXT NOT NULL,
  "eventType" "PublicJobEventType" NOT NULL,
  "source" TEXT,
  "medium" TEXT,
  "campaign" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PublicJobEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PublicJobEvent_organizationId_jobOpeningId_eventType_createdAt_idx"
  ON "PublicJobEvent"("organizationId", "jobOpeningId", "eventType", "createdAt");
CREATE INDEX "PublicJobEvent_organizationId_createdAt_idx"
  ON "PublicJobEvent"("organizationId", "createdAt");
ALTER TABLE "PublicJobEvent" ADD CONSTRAINT "PublicJobEvent_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PublicJobEvent" ADD CONSTRAINT "PublicJobEvent_jobOpeningId_organizationId_fkey"
  FOREIGN KEY ("jobOpeningId", "organizationId") REFERENCES "JobOpening"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
