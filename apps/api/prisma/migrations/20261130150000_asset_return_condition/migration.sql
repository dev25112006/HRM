BEGIN;

ALTER TABLE "AssetRequest" ADD COLUMN "returnCondition" TEXT;
ALTER TABLE "AssetRequest" ADD CONSTRAINT "AssetRequest_return_condition_check" CHECK ("returnCondition" IS NULL OR "returnCondition" IN ('NEW','GOOD','FAIR','DAMAGED'));

COMMIT;
