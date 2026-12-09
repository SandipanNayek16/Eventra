ALTER TABLE "Registration" ADD COLUMN "emailNextRetryAt" DATETIME;
ALTER TABLE "Registration" ADD COLUMN "emailLeaseExpiresAt" DATETIME;
UPDATE "Registration" SET "emailStatus" = 'accepted' WHERE "emailStatus" = 'sent';
CREATE INDEX "Registration_emailStatus_emailNextRetryAt_idx"
ON "Registration"("emailStatus", "emailNextRetryAt");
