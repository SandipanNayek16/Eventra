ALTER TABLE "Event" ADD COLUMN "publishedFormVersion" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Event" ADD COLUMN "publishedMediaRefs" JSONB;
ALTER TABLE "Registration" ADD COLUMN "presentationSnapshot" JSONB;
