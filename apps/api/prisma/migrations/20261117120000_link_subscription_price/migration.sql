ALTER TABLE "TenantSubscription"
ADD COLUMN "priceId" TEXT;

CREATE INDEX "TenantSubscription_priceId_idx"
ON "TenantSubscription"("priceId");

ALTER TABLE "TenantSubscription"
ADD CONSTRAINT "TenantSubscription_priceId_fkey"
FOREIGN KEY ("priceId") REFERENCES "PlanPrice"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
