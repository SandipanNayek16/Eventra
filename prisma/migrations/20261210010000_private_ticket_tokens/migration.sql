ALTER TABLE "Registration" ADD COLUMN "verificationToken" TEXT;
ALTER TABLE "Registration" ADD COLUMN "ticketDownloadToken" TEXT;

CREATE UNIQUE INDEX "Registration_verificationToken_key"
  ON "Registration"("verificationToken");
CREATE UNIQUE INDEX "Registration_ticketDownloadToken_key"
  ON "Registration"("ticketDownloadToken");
