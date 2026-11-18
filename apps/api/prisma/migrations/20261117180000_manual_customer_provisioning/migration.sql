ALTER TYPE "OrganizationStatus" ADD VALUE IF NOT EXISTS 'PENDING_PROVISIONING';
ALTER TYPE "ProvisioningStatus" ADD VALUE IF NOT EXISTS 'AWAITING_ACCOUNT_PROVISIONING';

ALTER TABLE "Organization"
  ADD COLUMN "email" TEXT;

ALTER TABLE "User"
  ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN "temporaryPasswordExpiresAt" TIMESTAMP(3);

ALTER TABLE "ProvisioningRequest"
  ADD COLUMN "primaryAdminUserId" TEXT;

CREATE INDEX "ProvisioningRequest_primaryAdminUserId_idx"
  ON "ProvisioningRequest"("primaryAdminUserId");

ALTER TABLE "ProvisioningRequest"
  ADD CONSTRAINT "ProvisioningRequest_primaryAdminUserId_fkey"
  FOREIGN KEY ("primaryAdminUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ProvisioningRequest"
  ADD CONSTRAINT "ProvisioningRequest_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "CommerceOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
