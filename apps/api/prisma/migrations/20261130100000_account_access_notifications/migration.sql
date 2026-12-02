BEGIN;

CREATE TYPE "AccountAccessStatus" AS ENUM ('ACTIVE', 'BLOCKED');
CREATE TYPE "AccountAccessAction" AS ENUM ('BLOCK', 'UNBLOCK');

ALTER TABLE "OrganizationMembership"
  ADD COLUMN "accountAccessStatus" "AccountAccessStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "blockedAt" TIMESTAMP(3),
  ADD COLUMN "blockedById" TEXT,
  ADD COLUMN "blockingReason" TEXT;

CREATE INDEX "OrganizationMembership_organizationId_accountAccessStatus_idx"
  ON "OrganizationMembership"("organizationId", "accountAccessStatus");
ALTER TABLE "OrganizationMembership" ADD CONSTRAINT "OrganizationMembership_blockedById_fkey"
  FOREIGN KEY ("blockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "AccountAccessHistory" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "targetUserId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "action" "AccountAccessAction" NOT NULL,
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AccountAccessHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AccountAccessHistory_organizationId_targetUserId_createdAt_idx"
  ON "AccountAccessHistory"("organizationId", "targetUserId", "createdAt");
CREATE INDEX "AccountAccessHistory_actorUserId_createdAt_idx"
  ON "AccountAccessHistory"("actorUserId", "createdAt");
ALTER TABLE "AccountAccessHistory" ADD CONSTRAINT "AccountAccessHistory_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AccountAccessHistory" ADD CONSTRAINT "AccountAccessHistory_targetUserId_fkey"
  FOREIGN KEY ("targetUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AccountAccessHistory" ADD CONSTRAINT "AccountAccessHistory_actorUserId_fkey"
  FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "Notification" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "recipientUserId" TEXT NOT NULL,
  "eventKey" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "relatedEntityType" TEXT,
  "relatedEntityId" TEXT,
  "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Notification_organizationId_recipientUserId_eventKey_key"
  ON "Notification"("organizationId", "recipientUserId", "eventKey");
CREATE INDEX "Notification_organizationId_recipientUserId_createdAt_idx"
  ON "Notification"("organizationId", "recipientUserId", "createdAt");
CREATE INDEX "Notification_recipientUserId_readAt_createdAt_idx"
  ON "Notification"("recipientUserId", "readAt", "createdAt");
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_recipientUserId_fkey"
  FOREIGN KEY ("recipientUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
