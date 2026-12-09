UPDATE "Event"
SET "publishedEventConfig" = json_set(
  "publishedEventConfig",
  '$.organizationName', (SELECT "Organization"."name" FROM "Organization" WHERE "Organization"."id" = "Event"."organizationId"),
  '$.organizationLogoUrl', (SELECT "Organization"."logoUrl" FROM "Organization" WHERE "Organization"."id" = "Event"."organizationId")
)
WHERE "publishedEventConfig" IS NOT NULL;
