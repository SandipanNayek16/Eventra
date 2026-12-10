ALTER TABLE "Registration" ADD COLUMN "confirmationToken" TEXT;

CREATE UNIQUE INDEX "Registration_confirmationToken_key"
  ON "Registration"("confirmationToken");
