ALTER TABLE "AttendanceRecord"
  ADD COLUMN "checkInImageRef" TEXT,
  ADD COLUMN "checkInLatitude" DOUBLE PRECISION,
  ADD COLUMN "checkInLongitude" DOUBLE PRECISION,
  ADD COLUMN "checkInAccuracy" DOUBLE PRECISION,
  ADD COLUMN "checkInDevice" TEXT,
  ADD COLUMN "checkOutImageRef" TEXT,
  ADD COLUMN "checkOutLatitude" DOUBLE PRECISION,
  ADD COLUMN "checkOutLongitude" DOUBLE PRECISION,
  ADD COLUMN "checkOutAccuracy" DOUBLE PRECISION,
  ADD COLUMN "checkOutDevice" TEXT;
