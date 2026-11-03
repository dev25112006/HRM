-- CreateEnum (reuse existing InvitationStatus if already present)
-- No new enum is required; PlatformInvitation uses the existing InvitationStatus enum.

-- CreateTable
CREATE TABLE "PlatformInvitation" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "platformRoleId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "redeemedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "invitedById" TEXT,
    "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlatformInvitation_tokenHash_key" ON "PlatformInvitation"("tokenHash");

-- CreateIndex
CREATE INDEX "PlatformInvitation_email_idx" ON "PlatformInvitation"("email");

-- CreateIndex
CREATE INDEX "PlatformInvitation_status_idx" ON "PlatformInvitation"("status");

-- CreateIndex
CREATE INDEX "PlatformInvitation_expiresAt_idx" ON "PlatformInvitation"("expiresAt");

-- CreateIndex
CREATE INDEX "PlatformInvitation_platformRoleId_idx" ON "PlatformInvitation"("platformRoleId");

-- AddForeignKey
ALTER TABLE "PlatformInvitation" ADD CONSTRAINT "PlatformInvitation_platformRoleId_fkey" FOREIGN KEY ("platformRoleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatformInvitation" ADD CONSTRAINT "PlatformInvitation_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Partial unique index to allow only one pending invitation per email.
CREATE UNIQUE INDEX IF NOT EXISTS "platform_invitation_pending_email_unique"
ON "PlatformInvitation" ("email") WHERE "status" = 'PENDING';
