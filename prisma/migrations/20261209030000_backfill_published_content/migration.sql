UPDATE "Event"
SET "publishedPageConfig" = "pageConfig",
    "publishedFormConfig" = "formConfig"
WHERE "isPublished" = 1
  AND ("publishedPageConfig" IS NULL OR "publishedFormConfig" IS NULL);
