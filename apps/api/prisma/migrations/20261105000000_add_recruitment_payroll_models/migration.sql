-- Recruitment and payroll schema addition. Generated from the current Prisma schema and filtered to these modules.
-- No existing tables, constraints, or records are dropped or altered.
-- Payroll calculations query the Leave models created by the preceding Leave migration.

-- CreateEnum
CREATE TYPE "PayrollPeriodStatus" AS ENUM ('DRAFT', 'CALCULATED', 'REVIEWED', 'APPROVED', 'FINALIZED');

-- CreateEnum
CREATE TYPE "SalaryComponentType" AS ENUM ('EARNING', 'DEDUCTION');

-- CreateEnum
CREATE TYPE "SalaryComponentCalculation" AS ENUM ('FIXED', 'PERCENT_OF_BASE');

-- CreateTable
CREATE TABLE "JobOpening" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "location" TEXT,
    "departmentId" TEXT,
    "designationId" TEXT,
    "vacancyCount" INTEGER NOT NULL DEFAULT 1,
    "hireBy" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "slug" TEXT NOT NULL,

    CONSTRAINT "JobOpening_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Candidate" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "resumeUrl" TEXT,
    "resumeKey" TEXT,
    "resumeMimeType" TEXT,
    "resumeSizeBytes" INTEGER,
    "source" TEXT,
    "sourceReference" TEXT,
    "currentTitle" TEXT,
    "currentCompany" TEXT,
    "currentSalary" DECIMAL(10,2),
    "experienceYears" DOUBLE PRECISION,
    "noticePeriod" TEXT,
    "skills" TEXT[],
    "education" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Candidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobApplication" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "jobOpeningId" TEXT NOT NULL,
    "stage" TEXT NOT NULL DEFAULT 'APPLIED',
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "movedAt" TIMESTAMP(3) NOT NULL,
    "recruiterId" TEXT,
    "rejectionReason" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobApplicationStageHistory" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "fromStage" TEXT,
    "toStage" TEXT NOT NULL,
    "changedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobApplicationStageHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Interview" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "jobOpeningId" TEXT,
    "applicationId" TEXT,
    "candidateId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "round" INTEGER NOT NULL DEFAULT 1,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "mode" TEXT NOT NULL,
    "locationOrLink" TEXT NOT NULL,
    "interviewerIds" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Interview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewFeedback" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "raterId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "feedback" TEXT,
    "strengths" TEXT,
    "areasForImprovement" TEXT,
    "results" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobOffer" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "jobOpeningId" TEXT,
    "designation" TEXT NOT NULL,
    "salary" DECIMAL(12,2) NOT NULL,
    "joiningDate" TIMESTAMP(3) NOT NULL,
    "expiryDate" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "acceptedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "linkedEmployeeProfileId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryStructure" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "monthlyBaseSalary" DECIMAL(14,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryStructure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryComponent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "SalaryComponentType" NOT NULL,
    "calculation" "SalaryComponentCalculation" NOT NULL,
    "defaultAmount" DECIMAL(14,4) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryStructureComponent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "salaryStructureId" TEXT NOT NULL,
    "salaryComponentId" TEXT NOT NULL,
    "amount" DECIMAL(14,4) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryStructureComponent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeSalaryAssignment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "employeeProfileId" TEXT NOT NULL,
    "salaryStructureId" TEXT NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeSalaryAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollPeriod" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" "PayrollPeriodStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "finalizedById" TEXT,
    "finalizedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollPeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayrollRecord" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "payrollPeriodId" TEXT NOT NULL,
    "employeeProfileId" TEXT NOT NULL,
    "salaryStructureId" TEXT NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "monthlyBaseSalary" DECIMAL(14,2) NOT NULL,
    "basePay" DECIMAL(14,2) NOT NULL,
    "grossEarnings" DECIMAL(14,2) NOT NULL,
    "totalDeductions" DECIMAL(14,2) NOT NULL,
    "netPay" DECIMAL(14,2) NOT NULL,
    "unpaidDays" DECIMAL(6,2) NOT NULL,
    "calculationDetails" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "JobOpening_slug_key" ON "JobOpening"("slug");

-- CreateIndex
CREATE INDEX "JobOpening_organizationId_idx" ON "JobOpening"("organizationId");

-- CreateIndex
CREATE INDEX "JobOpening_status_idx" ON "JobOpening"("status");

-- CreateIndex
CREATE INDEX "JobOpening_isPublished_idx" ON "JobOpening"("isPublished");

-- CreateIndex
CREATE INDEX "JobOpening_isArchived_idx" ON "JobOpening"("isArchived");

-- CreateIndex
CREATE UNIQUE INDEX "JobOpening_organizationId_slug_key" ON "JobOpening"("organizationId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "JobOpening_id_organizationId_key" ON "JobOpening"("id", "organizationId");

-- CreateIndex
CREATE INDEX "Candidate_organizationId_idx" ON "Candidate"("organizationId");

-- CreateIndex
CREATE INDEX "Candidate_isActive_idx" ON "Candidate"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Candidate_organizationId_email_key" ON "Candidate"("organizationId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "Candidate_id_organizationId_key" ON "Candidate"("id", "organizationId");

-- CreateIndex
CREATE INDEX "JobApplication_candidateId_idx" ON "JobApplication"("candidateId");

-- CreateIndex
CREATE INDEX "JobApplication_jobOpeningId_idx" ON "JobApplication"("jobOpeningId");

-- CreateIndex
CREATE INDEX "JobApplication_stage_idx" ON "JobApplication"("stage");

-- CreateIndex
CREATE INDEX "JobApplication_organizationId_idx" ON "JobApplication"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "JobApplication_candidateId_jobOpeningId_key" ON "JobApplication"("candidateId", "jobOpeningId");

-- CreateIndex
CREATE UNIQUE INDEX "JobApplication_id_organizationId_key" ON "JobApplication"("id", "organizationId");

-- CreateIndex
CREATE INDEX "JobApplicationStageHistory_organizationId_applicationId_cre_idx" ON "JobApplicationStageHistory"("organizationId", "applicationId", "createdAt");

-- CreateIndex
CREATE INDEX "JobApplicationStageHistory_changedById_idx" ON "JobApplicationStageHistory"("changedById");

-- CreateIndex
CREATE INDEX "Interview_organizationId_idx" ON "Interview"("organizationId");

-- CreateIndex
CREATE INDEX "Interview_scheduledAt_idx" ON "Interview"("scheduledAt");

-- CreateIndex
CREATE INDEX "Interview_status_idx" ON "Interview"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Interview_id_organizationId_key" ON "Interview"("id", "organizationId");

-- CreateIndex
CREATE INDEX "InterviewFeedback_interviewId_idx" ON "InterviewFeedback"("interviewId");

-- CreateIndex
CREATE INDEX "InterviewFeedback_raterId_idx" ON "InterviewFeedback"("raterId");

-- CreateIndex
CREATE INDEX "JobOffer_candidateId_idx" ON "JobOffer"("candidateId");

-- CreateIndex
CREATE INDEX "JobOffer_jobOpeningId_idx" ON "JobOffer"("jobOpeningId");

-- CreateIndex
CREATE INDEX "JobOffer_status_idx" ON "JobOffer"("status");

-- CreateIndex
CREATE INDEX "JobOffer_organizationId_idx" ON "JobOffer"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "JobOffer_linkedEmployeeProfileId_organizationId_key" ON "JobOffer"("linkedEmployeeProfileId", "organizationId");

-- CreateIndex
CREATE INDEX "SalaryStructure_organizationId_isActive_idx" ON "SalaryStructure"("organizationId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryStructure_id_organizationId_key" ON "SalaryStructure"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryStructure_organizationId_name_key" ON "SalaryStructure"("organizationId", "name");

-- CreateIndex
CREATE INDEX "SalaryComponent_organizationId_isActive_idx" ON "SalaryComponent"("organizationId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryComponent_organizationId_code_key" ON "SalaryComponent"("organizationId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryComponent_id_organizationId_key" ON "SalaryComponent"("id", "organizationId");

-- CreateIndex
CREATE INDEX "SalaryStructureComponent_organizationId_idx" ON "SalaryStructureComponent"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryStructureComponent_salaryStructureId_salaryComponentI_key" ON "SalaryStructureComponent"("salaryStructureId", "salaryComponentId");

-- CreateIndex
CREATE INDEX "EmployeeSalaryAssignment_organizationId_employeeProfileId_e_idx" ON "EmployeeSalaryAssignment"("organizationId", "employeeProfileId", "effectiveTo");

-- CreateIndex
CREATE INDEX "EmployeeSalaryAssignment_salaryStructureId_organizationId_idx" ON "EmployeeSalaryAssignment"("salaryStructureId", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeSalaryAssignment_organizationId_employeeProfileId_e_key" ON "EmployeeSalaryAssignment"("organizationId", "employeeProfileId", "effectiveFrom");

-- CreateIndex
CREATE INDEX "PayrollPeriod_organizationId_status_startDate_idx" ON "PayrollPeriod"("organizationId", "status", "startDate");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollPeriod_organizationId_startDate_endDate_key" ON "PayrollPeriod"("organizationId", "startDate", "endDate");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollPeriod_id_organizationId_key" ON "PayrollPeriod"("id", "organizationId");

-- CreateIndex
CREATE INDEX "PayrollRecord_organizationId_employeeProfileId_idx" ON "PayrollRecord"("organizationId", "employeeProfileId");

-- CreateIndex
CREATE INDEX "PayrollRecord_organizationId_payrollPeriodId_idx" ON "PayrollRecord"("organizationId", "payrollPeriodId");

-- CreateIndex
CREATE UNIQUE INDEX "PayrollRecord_payrollPeriodId_employeeProfileId_key" ON "PayrollRecord"("payrollPeriodId", "employeeProfileId");

-- AddForeignKey
ALTER TABLE "JobOpening" ADD CONSTRAINT "JobOpening_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobOpening" ADD CONSTRAINT "JobOpening_departmentId_organizationId_fkey" FOREIGN KEY ("departmentId", "organizationId") REFERENCES "Department"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobOpening" ADD CONSTRAINT "JobOpening_designationId_organizationId_fkey" FOREIGN KEY ("designationId", "organizationId") REFERENCES "Designation"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Candidate" ADD CONSTRAINT "Candidate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_candidateId_organizationId_fkey" FOREIGN KEY ("candidateId", "organizationId") REFERENCES "Candidate"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_jobOpeningId_organizationId_fkey" FOREIGN KEY ("jobOpeningId", "organizationId") REFERENCES "JobOpening"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobApplication" ADD CONSTRAINT "JobApplication_recruiterId_fkey" FOREIGN KEY ("recruiterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobApplicationStageHistory" ADD CONSTRAINT "JobApplicationStageHistory_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobApplicationStageHistory" ADD CONSTRAINT "JobApplicationStageHistory_applicationId_organizationId_fkey" FOREIGN KEY ("applicationId", "organizationId") REFERENCES "JobApplication"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobApplicationStageHistory" ADD CONSTRAINT "JobApplicationStageHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interview" ADD CONSTRAINT "Interview_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interview" ADD CONSTRAINT "Interview_jobOpeningId_organizationId_fkey" FOREIGN KEY ("jobOpeningId", "organizationId") REFERENCES "JobOpening"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interview" ADD CONSTRAINT "Interview_applicationId_organizationId_fkey" FOREIGN KEY ("applicationId", "organizationId") REFERENCES "JobApplication"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interview" ADD CONSTRAINT "Interview_candidateId_organizationId_fkey" FOREIGN KEY ("candidateId", "organizationId") REFERENCES "Candidate"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewFeedback" ADD CONSTRAINT "InterviewFeedback_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewFeedback" ADD CONSTRAINT "InterviewFeedback_interviewId_organizationId_fkey" FOREIGN KEY ("interviewId", "organizationId") REFERENCES "Interview"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewFeedback" ADD CONSTRAINT "InterviewFeedback_raterId_fkey" FOREIGN KEY ("raterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobOffer" ADD CONSTRAINT "JobOffer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobOffer" ADD CONSTRAINT "JobOffer_candidateId_organizationId_fkey" FOREIGN KEY ("candidateId", "organizationId") REFERENCES "Candidate"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobOffer" ADD CONSTRAINT "JobOffer_jobOpeningId_organizationId_fkey" FOREIGN KEY ("jobOpeningId", "organizationId") REFERENCES "JobOpening"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobOffer" ADD CONSTRAINT "JobOffer_linkedEmployeeProfileId_organizationId_fkey" FOREIGN KEY ("linkedEmployeeProfileId", "organizationId") REFERENCES "EmployeeProfile"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryStructure" ADD CONSTRAINT "SalaryStructure_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryComponent" ADD CONSTRAINT "SalaryComponent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryStructureComponent" ADD CONSTRAINT "SalaryStructureComponent_salaryStructureId_organizationId_fkey" FOREIGN KEY ("salaryStructureId", "organizationId") REFERENCES "SalaryStructure"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryStructureComponent" ADD CONSTRAINT "SalaryStructureComponent_salaryComponentId_organizationId_fkey" FOREIGN KEY ("salaryComponentId", "organizationId") REFERENCES "SalaryComponent"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalaryAssignment" ADD CONSTRAINT "EmployeeSalaryAssignment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalaryAssignment" ADD CONSTRAINT "EmployeeSalaryAssignment_employeeProfileId_organizationId_fkey" FOREIGN KEY ("employeeProfileId", "organizationId") REFERENCES "EmployeeProfile"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeSalaryAssignment" ADD CONSTRAINT "EmployeeSalaryAssignment_salaryStructureId_organizationId_fkey" FOREIGN KEY ("salaryStructureId", "organizationId") REFERENCES "SalaryStructure"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollPeriod" ADD CONSTRAINT "PayrollPeriod_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollPeriod" ADD CONSTRAINT "PayrollPeriod_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollPeriod" ADD CONSTRAINT "PayrollPeriod_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollPeriod" ADD CONSTRAINT "PayrollPeriod_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollPeriod" ADD CONSTRAINT "PayrollPeriod_finalizedById_fkey" FOREIGN KEY ("finalizedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_payrollPeriodId_organizationId_fkey" FOREIGN KEY ("payrollPeriodId", "organizationId") REFERENCES "PayrollPeriod"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_employeeProfileId_organizationId_fkey" FOREIGN KEY ("employeeProfileId", "organizationId") REFERENCES "EmployeeProfile"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_salaryStructureId_organizationId_fkey" FOREIGN KEY ("salaryStructureId", "organizationId") REFERENCES "SalaryStructure"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Add module permission catalog entries idempotently.
WITH definitions("key", "name", "module", "action") AS (
  VALUES ('recruitment.view.dashboard','View recruitment dashboard','recruitment','view'),
('recruitment.view.job-openings','View job openings','recruitment','view'),
('recruitment.manage.job-openings','Manage job openings','recruitment','manage'),
('recruitment.view.candidates','View candidates','recruitment','view'),
('recruitment.manage.candidates','Manage candidates','recruitment','manage'),
('recruitment.view.applications','View applications','recruitment','view'),
('recruitment.manage.applications','Manage applications','recruitment','manage'),
('recruitment.view.interviews','View interviews','recruitment','view'),
('recruitment.manage.interviews','Manage interviews','recruitment','manage'),
('recruitment.view.offers','View job offers','recruitment','view'),
('recruitment.manage.offers','Manage job offers','recruitment','manage'),
('payroll.view','View payroll and payslips','payroll','view'),
('payroll.manage.salary','Manage salary structures','payroll','manage'),
('payroll.manage.periods','Manage payroll periods','payroll','manage'),
('payroll.calculate','Calculate payroll','payroll','calculate'),
('payroll.review','Review payroll','payroll','review'),
('payroll.approve','Approve payroll','payroll','approve'),
('payroll.finalize','Finalize payroll','payroll','finalize')
)
INSERT INTO "Permission" ("id", "key", "name", "description", "module", "action", "createdAt")
SELECT substr(md5("key"), 1, 8) || '-' || substr(md5("key"), 9, 4) || '-' || substr(md5("key"), 13, 4) || '-' || substr(md5("key"), 17, 4) || '-' || substr(md5("key"), 21, 12),
       "key", "name", NULL, "module", "action", CURRENT_TIMESTAMP
FROM definitions
ON CONFLICT ("key") DO NOTHING;

-- Organization Admins receive the complete feature permission set.
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r JOIN "Permission" p ON p."key" IN ('recruitment.view.dashboard', 'recruitment.view.job-openings', 'recruitment.manage.job-openings', 'recruitment.view.candidates', 'recruitment.manage.candidates', 'recruitment.view.applications', 'recruitment.manage.applications', 'recruitment.view.interviews', 'recruitment.manage.interviews', 'recruitment.view.offers', 'recruitment.manage.offers', 'payroll.view', 'payroll.manage.salary', 'payroll.manage.periods', 'payroll.calculate', 'payroll.review', 'payroll.approve', 'payroll.finalize')
WHERE r."scope" = 'ORGANIZATION' AND r."key" = 'org_admin'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- HR Managers administer recruitment and prepare/review payroll; approval and finalization remain separate.
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r JOIN "Permission" p ON p."key" IN ('recruitment.view.dashboard', 'recruitment.view.job-openings', 'recruitment.manage.job-openings', 'recruitment.view.candidates', 'recruitment.manage.candidates', 'recruitment.view.applications', 'recruitment.manage.applications', 'recruitment.view.interviews', 'recruitment.manage.interviews', 'recruitment.view.offers', 'recruitment.manage.offers', 'payroll.view', 'payroll.manage.salary', 'payroll.manage.periods', 'payroll.calculate', 'payroll.review')
WHERE r."scope" = 'ORGANIZATION' AND r."key" = 'hr_manager'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
