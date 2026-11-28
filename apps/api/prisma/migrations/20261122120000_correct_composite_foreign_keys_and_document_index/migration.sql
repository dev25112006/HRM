ALTER TABLE "OrganizationMembership" DROP CONSTRAINT IF EXISTS "OrganizationMembership_roleId_organizationId_fkey";
ALTER TABLE "OrganizationMembership" ADD CONSTRAINT "OrganizationMembership_roleId_organizationId_fkey" FOREIGN KEY ("roleId", "organizationId") REFERENCES "Role"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Department" DROP CONSTRAINT IF EXISTS "Department_branchId_organizationId_fkey";
ALTER TABLE "Department" ADD CONSTRAINT "Department_branchId_organizationId_fkey" FOREIGN KEY ("branchId", "organizationId") REFERENCES "Branch"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Department" DROP CONSTRAINT IF EXISTS "Department_headId_organizationId_fkey";
ALTER TABLE "Department" ADD CONSTRAINT "Department_headId_organizationId_fkey" FOREIGN KEY ("headId", "organizationId") REFERENCES "EmployeeProfile"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Department" DROP CONSTRAINT IF EXISTS "Department_parentId_organizationId_fkey";
ALTER TABLE "Department" ADD CONSTRAINT "Department_parentId_organizationId_fkey" FOREIGN KEY ("parentId", "organizationId") REFERENCES "Department"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Designation" DROP CONSTRAINT IF EXISTS "Designation_departmentId_organizationId_fkey";
ALTER TABLE "Designation" ADD CONSTRAINT "Designation_departmentId_organizationId_fkey" FOREIGN KEY ("departmentId", "organizationId") REFERENCES "Department"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EmployeeProfile" DROP CONSTRAINT IF EXISTS "EmployeeProfile_branchId_organizationId_fkey";
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_branchId_organizationId_fkey" FOREIGN KEY ("branchId", "organizationId") REFERENCES "Branch"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeProfile" DROP CONSTRAINT IF EXISTS "EmployeeProfile_departmentId_organizationId_fkey";
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_departmentId_organizationId_fkey" FOREIGN KEY ("departmentId", "organizationId") REFERENCES "Department"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeProfile" DROP CONSTRAINT IF EXISTS "EmployeeProfile_designationId_organizationId_fkey";
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_designationId_organizationId_fkey" FOREIGN KEY ("designationId", "organizationId") REFERENCES "Designation"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeProfile" DROP CONSTRAINT IF EXISTS "EmployeeProfile_managerId_organizationId_fkey";
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_managerId_organizationId_fkey" FOREIGN KEY ("managerId", "organizationId") REFERENCES "EmployeeProfile"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EmploymentRecord" DROP CONSTRAINT IF EXISTS "EmploymentRecord_departmentId_organizationId_fkey";
ALTER TABLE "EmploymentRecord" ADD CONSTRAINT "EmploymentRecord_departmentId_organizationId_fkey" FOREIGN KEY ("departmentId", "organizationId") REFERENCES "Department"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmploymentRecord" DROP CONSTRAINT IF EXISTS "EmploymentRecord_branchId_organizationId_fkey";
ALTER TABLE "EmploymentRecord" ADD CONSTRAINT "EmploymentRecord_branchId_organizationId_fkey" FOREIGN KEY ("branchId", "organizationId") REFERENCES "Branch"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmploymentRecord" DROP CONSTRAINT IF EXISTS "EmploymentRecord_designationId_organizationId_fkey";
ALTER TABLE "EmploymentRecord" ADD CONSTRAINT "EmploymentRecord_designationId_organizationId_fkey" FOREIGN KEY ("designationId", "organizationId") REFERENCES "Designation"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

DO $$
DECLARE
  old_index_exists BOOLEAN := to_regclass('"EmployeeDocument_organizationId_employeeProfileId_documentTypeI"') IS NOT NULL;
  expected_index_exists BOOLEAN := to_regclass('"EmployeeDocument_organizationId_employeeProfileId_documentT_key"') IS NOT NULL;
BEGIN
  IF old_index_exists AND expected_index_exists THEN
    RAISE EXCEPTION 'Both old and expected EmployeeDocument unique indexes exist';
  ELSIF old_index_exists THEN
    ALTER INDEX "EmployeeDocument_organizationId_employeeProfileId_documentTypeI"
      RENAME TO "EmployeeDocument_organizationId_employeeProfileId_documentT_key";
  ELSIF NOT expected_index_exists THEN
    RAISE EXCEPTION 'EmployeeDocument unique index is missing under both old and expected names';
  END IF;
END
$$;
