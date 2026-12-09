ALTER TABLE "Event" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Event" ADD COLUMN "publishedRevision" INTEGER;
ALTER TABLE "Event" ADD COLUMN "publishedEventConfig" JSONB;
UPDATE "Event"
SET "publishedEventConfig" = json_object(
  'name', "name",
  'description', "description",
  'category', "category",
  'venue', "venue",
  'mode', "mode",
  'organizerName', "organizerName",
  'organizerEmail', "organizerEmail",
  'organizerPhone', "organizerPhone",
  'startsAt', "startsAt",
  'endsAt', "endsAt",
  'timeZone', "timeZone",
  'registrationOpens', "registrationOpens",
  'registrationCloses', "registrationCloses",
  'bannerUrl', "bannerUrl",
  'logoUrl', "logoUrl",
  'themeColor', "themeColor",
  'pageConfig', json("publishedPageConfig"),
  'formConfig', json("publishedFormConfig"),
  'tickets', json((SELECT json_group_array(json_object('id', "TicketCategory"."id", 'name', "TicketCategory"."name")) FROM "TicketCategory" WHERE "TicketCategory"."eventId" = "Event"."id"))
)
WHERE "isPublished" = 1 AND "publishedPageConfig" IS NOT NULL AND "publishedFormConfig" IS NOT NULL;
UPDATE "Event" SET "publishedRevision" = "revision" WHERE "isPublished" = 1;
