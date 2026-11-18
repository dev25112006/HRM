ALTER TABLE "SubscriptionPlan"
ADD COLUMN "tierRank" INTEGER NOT NULL DEFAULT 0;

CREATE TYPE "SubscriptionSuspensionReason" AS ENUM ('PAYMENT_OVERDUE', 'ADMIN_PAUSE');

ALTER TABLE "TenantSubscription"
ADD COLUMN "suspensionReason" "SubscriptionSuspensionReason";

ALTER TABLE "CommerceOrder"
ADD COLUMN "organizationId" TEXT;

CREATE INDEX "CommerceOrder_organizationId_createdAt_idx"
ON "CommerceOrder"("organizationId", "createdAt");

CREATE UNIQUE INDEX "CommerceOrder_one_pending_subscription_per_org"
ON "CommerceOrder"("organizationId")
WHERE "organizationId" IS NOT NULL AND "status" = 'PENDING_PAYMENT';

ALTER TABLE "CommerceOrder"
ADD CONSTRAINT "CommerceOrder_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "TenantSubscriptionEvent" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "subscriptionId" TEXT,
  "actorId" TEXT,
  "action" TEXT NOT NULL,
  "oldValues" JSONB,
  "newValues" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantSubscriptionEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TenantSubscriptionEvent_organizationId_createdAt_idx"
ON "TenantSubscriptionEvent"("organizationId", "createdAt");
CREATE INDEX "TenantSubscriptionEvent_subscriptionId_createdAt_idx"
ON "TenantSubscriptionEvent"("subscriptionId", "createdAt");
CREATE INDEX "TenantSubscriptionEvent_actorId_idx"
ON "TenantSubscriptionEvent"("actorId");

ALTER TABLE "TenantSubscriptionEvent"
ADD CONSTRAINT "TenantSubscriptionEvent_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TenantSubscriptionEvent"
ADD CONSTRAINT "TenantSubscriptionEvent_subscriptionId_fkey"
FOREIGN KEY ("subscriptionId") REFERENCES "TenantSubscription"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TenantSubscriptionEvent"
ADD CONSTRAINT "TenantSubscriptionEvent_actorId_fkey"
FOREIGN KEY ("actorId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "key", "name", "description", "module", "action", "createdAt") VALUES
  ('8f6b9f6e-7997-4a51-8dc3-79ca214bce01', 'subscriptions.view', 'View subscription and billing', 'View the current organization subscription and payment history', 'subscriptions', 'view', CURRENT_TIMESTAMP),
  ('8f6b9f6e-7997-4a51-8dc3-79ca214bce02', 'subscriptions.billing.manage', 'Manage subscription billing', 'Purchase, renew, or upgrade the current organization subscription', 'subscriptions', 'manage', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('subscriptions.view', 'subscriptions.billing.manage')
WHERE r."scope" = 'ORGANIZATION' AND r."organizationId" IS NOT NULL AND r."key" = 'org_admin'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" = 'subscriptions.view'
WHERE r."scope" = 'ORGANIZATION' AND r."organizationId" IS NOT NULL AND r."key" = 'hr_manager'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

INSERT INTO "Product" ("id", "slug", "name", "description", "isActive", "createdAt", "updatedAt")
VALUES ('8f6b9f6e-7997-4a51-8dc3-79ca214bce10', 'hrm', 'MYR HRM', 'HRM subscription catalogue', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "SubscriptionPlan" ("id", "key", "name", "description", "isActive", "createdAt", "updatedAt", "productId", "entitlements", "tierRank")
SELECT seed."id", seed."key", seed."name", 'Configure entitlements and a versioned price before activation.', FALSE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, product."id", '{}'::JSONB, seed."tierRank"
FROM (VALUES
  ('8f6b9f6e-7997-4a51-8dc3-79ca214bce11', 'starter', 'Starter', 1),
  ('8f6b9f6e-7997-4a51-8dc3-79ca214bce12', 'growth', 'Growth', 2),
  ('8f6b9f6e-7997-4a51-8dc3-79ca214bce13', 'enterprise', 'Enterprise', 3)
) AS seed("id", "key", "name", "tierRank")
CROSS JOIN "Product" product
WHERE product."slug" = 'hrm'
ON CONFLICT ("key") DO NOTHING;
