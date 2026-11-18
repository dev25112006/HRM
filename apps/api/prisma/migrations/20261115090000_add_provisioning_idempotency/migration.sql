CREATE TYPE "ProvisioningStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'FAILED');

CREATE TABLE "ProvisioningRequest" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "status" "ProvisioningStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "organizationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProvisioningRequest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProvisioningRequest_idempotencyKey_key" ON "ProvisioningRequest"("idempotencyKey");
CREATE UNIQUE INDEX "ProvisioningRequest_orderId_key" ON "ProvisioningRequest"("orderId");
CREATE UNIQUE INDEX "ProvisioningRequest_organizationId_key" ON "ProvisioningRequest"("organizationId");
CREATE INDEX "ProvisioningRequest_status_updatedAt_idx" ON "ProvisioningRequest"("status", "updatedAt");
ALTER TABLE "ProvisioningRequest" ADD CONSTRAINT "ProvisioningRequest_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
