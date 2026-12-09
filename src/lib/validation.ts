import { z } from "zod";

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

export const fieldSchema = z.object({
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
}).superRefine((field, context) => {
  if (["select", "radio", "checkbox"].includes(field.type) && field.options.length === 0) {
    context.addIssue({ code: "custom", path: ["options"], message: "Choice fields need at least one option." });
  }
  if (new Set(field.options).size !== field.options.length) {
    context.addIssue({ code: "custom", path: ["options"], message: "Choice options must be unique." });
  }
});
export const eventSchema = z.object({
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
  capacity: z.number().int().min(1).max(100000),
  registrationOpens: z.string().datetime().nullable().optional(),
  registrationCloses: z.string().datetime().nullable().optional(),
  bannerUrl: httpUrl.max(1000).or(z.literal("")).nullable().optional(),
  logoUrl: httpUrl.max(1000).or(z.literal("")).nullable().optional(),
  themeColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#b8fc68"),
  pageConfig: z.object({
    template: z.enum(["editorial", "poster", "minimal"]).default("editorial"),
    headline: z.string().max(140),
    highlights: z.array(z.string().max(160)).max(8),
    sections: z.array(z.string().max(60)).max(12),
    content: z.record(z.string().max(60), z.string().max(5000)).default({}),
  }),
  formConfig: z
    .array(fieldSchema)
    .min(2)
    .max(40)
    .refine((fields) => new Set(fields.map((field) => field.id)).size === fields.length, "Registration field IDs must be unique.")
    .refine((fields) => fields.some((field) => field.type === "text"), "Include a short-text field for the attendee name.")
    .refine(
      (fields) =>
        fields.some((field) => field.type === "email" && field.required),
      "Add a required email field.",
    ),
  tickets: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().trim().min(1).max(80),
        capacity: z.number().int().min(1).max(100000),
      }),
    )
    .min(1)
    .max(20),
});
