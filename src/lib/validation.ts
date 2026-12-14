import { z } from "zod";
import { structuredSectionsSchema } from "@/lib/landing-sections";

export const httpUrl = z
  .string()
  .url()
  .refine((value) => {
    try {
      return ["http:", "https:"].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  });

export const mediaUrl = z.union([
  httpUrl.max(1000),
  z.string().regex(/^\/api\/media\/[a-z0-9]{25}$/),
  z
    .string()
    .regex(
      /^\/api\/uploads\/[a-z0-9]{20,32}\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/,
    ),
]);

export function mediaBelongsToOrganization(
  value: string | null | undefined,
  organizationId: string,
) {
  if (!value) return true;
  if (value.startsWith("/api/uploads/"))
    return value.startsWith(`/api/uploads/${organizationId}/`);
  if (value.startsWith("/api/media/")) return false;
  return false;
}

const fieldBaseSchema = z.object({
    id: z.string().min(1).max(80),
    label: z.string().trim().min(1).max(80),
    type: z.enum([
      "text",
      "textarea",
      "email",
      "phone",
      "number",
      "select",
      "radio",
      "checkbox",
      "date",
    ]),
    required: z.boolean().default(false),
    options: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
    minLength: z.number().int().min(0).max(5000).optional(),
    maxLength: z.number().int().min(1).max(5000).optional(),
    minValue: z.number().finite().min(-1_000_000_000).max(1_000_000_000).optional(),
    maxValue: z.number().finite().min(-1_000_000_000).max(1_000_000_000).optional(),
    minDate: z.string().date().optional(),
    maxDate: z.string().date().optional(),
    minSelections: z.number().int().min(0).max(30).optional(),
    maxSelections: z.number().int().min(1).max(30).optional(),
  });

export const fieldSchema = fieldBaseSchema
  .extend({
    identityRole: z.enum(["name", "email", "phone", "none"]).default("none"),
  })
  .superRefine((field, context) => {
    const addRuleIssue = (path: string, message: string) =>
      context.addIssue({ code: "custom", path: [path], message });
    if (
      (field.minLength !== undefined || field.maxLength !== undefined) &&
      !["text", "textarea"].includes(field.type)
    )
      addRuleIssue("minLength", "Text length rules only apply to text fields.");
    if (
      (field.minValue !== undefined || field.maxValue !== undefined) &&
      field.type !== "number"
    )
      addRuleIssue("minValue", "Number range rules only apply to number fields.");
    if (
      (field.minDate !== undefined || field.maxDate !== undefined) &&
      field.type !== "date"
    )
      addRuleIssue("minDate", "Date range rules only apply to date fields.");
    if (
      (field.minSelections !== undefined || field.maxSelections !== undefined) &&
      field.type !== "checkbox"
    )
      addRuleIssue("minSelections", "Selection count rules only apply to multiple choice fields.");
    if (
      field.minLength !== undefined &&
      field.maxLength !== undefined &&
      field.minLength > field.maxLength
    )
      addRuleIssue("minLength", "Minimum text length cannot exceed the maximum.");
    if (
      field.minValue !== undefined &&
      field.maxValue !== undefined &&
      field.minValue > field.maxValue
    )
      addRuleIssue("minValue", "Minimum number cannot exceed the maximum.");
    if (
      field.minDate !== undefined &&
      field.maxDate !== undefined &&
      field.minDate > field.maxDate
    )
      addRuleIssue("minDate", "Earliest date cannot be after the latest date.");
    if (
      field.minSelections !== undefined &&
      field.maxSelections !== undefined &&
      field.minSelections > field.maxSelections
    )
      addRuleIssue("minSelections", "Minimum selections cannot exceed the maximum.");
    if (
      field.maxSelections !== undefined &&
      field.maxSelections > field.options.length
    )
      addRuleIssue("maxSelections", "Maximum selections cannot exceed the available choices.");
    if (
      ["select", "radio", "checkbox"].includes(field.type) &&
      field.options.length === 0
    ) {
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: "Choice fields need at least one option.",
      });
    }
    if (new Set(field.options).size !== field.options.length) {
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: "Choice options must be unique.",
      });
    }
    if (
      field.identityRole === "name" &&
      !["text", "textarea"].includes(field.type)
    ) {
      context.addIssue({
        code: "custom",
        path: ["identityRole"],
        message: "Attendee name must use a text field.",
      });
    }
    if (field.identityRole === "email" && field.type !== "email") {
      context.addIssue({
        code: "custom",
        path: ["identityRole"],
        message: "Attendee email must use an email field.",
      });
    }
    if (field.identityRole === "phone" && field.type !== "phone") {
      context.addIssue({
        code: "custom",
        path: ["identityRole"],
        message: "Attendee phone must use a phone field.",
      });
    }
  });

const legacyFieldSchema = fieldBaseSchema.extend({
  identityRole: z.enum(["name", "email", "phone", "none"]).optional(),
});

/** Assign identity roles only while loading pre-role forms already in storage. */
export function migrateLegacyFormConfig(value: unknown) {
  const legacy = z.array(legacyFieldSchema).safeParse(value);
  if (!legacy.success) return value;
  const fields = legacy.data;
  const hasName = fields.some((field) => field.identityRole === "name");
  const hasEmail = fields.some((field) => field.identityRole === "email");
  const legacyName =
    fields.find(
      (field) =>
        field.id.toLowerCase() === "full-name" ||
        field.label.toLowerCase() === "full name",
    ) ?? fields.find((field) => field.type === "text");
  const legacyEmail = fields.find((field) => field.type === "email");

  const migrated = fields.map((field) => {
    const inferredRole =
      !hasName && field.id === legacyName?.id
        ? "name"
        : !hasEmail && field.id === legacyEmail?.id
          ? "email"
          : field.identityRole ?? "none";
    return {
      ...field,
      identityRole: inferredRole as "name" | "email" | "phone" | "none",
      required:
        inferredRole === "name" || inferredRole === "email"
          ? true
          : field.required,
    };
  });
  return z.array(fieldSchema).safeParse(migrated).success ? migrated : value;
}

export const registrationFormSchema = z
  .array(fieldSchema)
  .min(2)
  .max(40)
  .superRefine((fields, context) => {
    if (new Set(fields.map((field) => field.id)).size !== fields.length)
      context.addIssue({
        code: "custom",
        path: [],
        message: "Registration field IDs must be unique.",
      });
    for (const role of ["name", "email", "phone"] as const) {
      const matches = fields.filter((field) => field.identityRole === role);
      if (matches.length > 1)
        context.addIssue({
          code: "custom",
          path: [],
          message: `Only one field can be assigned as attendee ${role}.`,
        });
      if (role !== "phone" && matches.length !== 1)
        context.addIssue({
          code: "custom",
          path: [],
          message:
            role === "name"
              ? "Assign one required text field as the attendee name."
              : "Assign one required email field as the attendee email.",
        });
      if (role !== "phone" && matches[0] && !matches[0].required)
        context.addIssue({
          code: "custom",
          path: [fields.indexOf(matches[0]), "required"],
          message: `Attendee ${role} must be required.`,
        });
    }
  });

export const eventSchema = z
  .object({
    expectedRevision: z.number().int().min(1).optional(),
    name: z.string().trim().min(3).max(120),
    description: z.string().max(5000).default(""),
    category: z.string().max(60).default("Community"),
    venue: z.string().max(240).default(""),
    mode: z.enum(["In person", "Online", "Hybrid"]).default("In person"),
    organizerName: z.string().max(120).default(""),
    organizerEmail: z.string().email().or(z.literal("")).default(""),
    organizerPhone: z.string().max(24).default(""),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    timeZone: z
      .string()
      .min(1)
      .max(80)
      .default("UTC")
      .refine((value) => {
        try {
          new Intl.DateTimeFormat("en", { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }, "Choose a valid time zone."),
    capacity: z.number().int().min(1).max(100000),
    registrationOpens: z.string().datetime().nullable().optional(),
    registrationCloses: z.string().datetime().nullable().optional(),
    bannerUrl: mediaUrl.or(z.literal("")).nullable().optional(),
    logoUrl: mediaUrl.or(z.literal("")).nullable().optional(),
    themeColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .default("#b8fc68"),
    pageConfig: z.object({
      template: z.enum(["editorial", "poster", "minimal", "obsidian", "pulse"]).default("editorial"),
      headline: z.string().max(140),
      highlights: z.array(z.string().max(160)).max(8),
      sections: z.array(z.string().max(60)).max(12),
      content: z.record(z.string().max(60), z.string().max(5000)).default({}),
      structuredSections: structuredSectionsSchema,
      headingFont: z.enum(["Space Grotesk Variable", "Manrope Variable", "DM Sans Variable", "Plus Jakarta Sans Variable", "Playfair Display"]).default("Playfair Display"),
      bodyFont: z.enum(["Space Grotesk Variable", "Manrope Variable", "DM Sans Variable", "Plus Jakarta Sans Variable", "Playfair Display"]).default("Manrope Variable"),
      headingWeight: z.enum(["400", "500", "600", "700"]).default("500"),
      bodyWeight: z.enum(["400", "500", "600"]).default("400"),
    }),
    formConfig: registrationFormSchema,
    tickets: z
      .array(
        z.object({
          id: z.string().min(1).max(80).optional(),
          name: z.string().trim().min(1).max(80),
          capacity: z.number().int().min(1).max(100000),
        }),
      )
      .min(1)
      .max(20),
  })
  .superRefine((event, context) => {
    const ids = event.tickets.flatMap((ticket) => (ticket.id ? [ticket.id] : []));
    if (new Set(ids).size !== ids.length)
      context.addIssue({
        code: "custom",
        path: ["tickets"],
        message: "Ticket IDs must be unique.",
      });
    if (new TextEncoder().encode(JSON.stringify(event)).byteLength > 128 * 1024)
      context.addIssue({
        code: "custom",
        path: [],
        message: "Event configuration must be smaller than 128 KB.",
      });
    if (new Date(event.endsAt) <= new Date(event.startsAt))
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "End time must be after the start time.",
      });
    if (
      event.registrationOpens &&
      new Date(event.registrationOpens) >= new Date(event.startsAt)
    )
      context.addIssue({
        code: "custom",
        path: ["registrationOpens"],
        message: "Registration must open before the event starts.",
      });
    if (
      event.registrationCloses &&
      new Date(event.registrationCloses) > new Date(event.startsAt)
    )
      context.addIssue({
        code: "custom",
        path: ["registrationCloses"],
        message: "Registration must close by the event start time.",
      });
    if (
      event.registrationOpens &&
      event.registrationCloses &&
      new Date(event.registrationOpens) >= new Date(event.registrationCloses)
    )
      context.addIssue({
        code: "custom",
        path: ["registrationCloses"],
        message: "Registration must close after it opens.",
      });
  });
