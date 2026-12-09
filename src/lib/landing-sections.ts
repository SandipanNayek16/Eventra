import { z } from "zod";

export const sectionKinds = ["schedule", "speakers", "sponsors", "faqs", "highlights", "venue", "contact"] as const;
export type LandingSectionKind = (typeof sectionKinds)[number];
export type LandingSectionItem = {
  id: string;
  title?: string;
  name?: string;
  startTime?: string;
  endTime?: string;
  speaker?: string;
  description?: string;
  stage?: string;
  designation?: string;
  organization?: string;
  biography?: string;
  imageUrl?: string;
  socialUrl?: string;
  logoUrl?: string;
  website?: string;
  tier?: string;
  question?: string;
  answer?: string;
  address?: string;
  mapUrl?: string;
  instructions?: string;
  email?: string;
  phone?: string;
};

const optionalText = (maximum = 2000) => z.string().max(maximum).optional();
const url = z.string().url().max(1000).refine((value) => {
  try { return ["http:", "https:"].includes(new URL(value).protocol); }
  catch { return false; }
});
const safeUrl = url.optional().or(z.literal(""));
const optionalMedia = z.union([
  url,
  z.string().regex(/^\/api\/media\/[a-z0-9]{25}$/),
  z.string().regex(/^\/api\/uploads\/[a-z0-9]{20,32}\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/),
]).optional().or(z.literal(""));
const itemSchema = z.object({
  id: z.string().min(1).max(80),
  title: optionalText(160), name: optionalText(160),
  startTime: optionalText(40), endTime: optionalText(40),
  speaker: optionalText(160), description: optionalText(), stage: optionalText(160),
  designation: optionalText(160), organization: optionalText(160), biography: optionalText(),
  imageUrl: optionalMedia, socialUrl: safeUrl, logoUrl: optionalMedia,
  website: safeUrl, tier: optionalText(100), question: optionalText(240), answer: optionalText(),
  address: optionalText(500), mapUrl: safeUrl, instructions: optionalText(),
  email: z.string().email().max(320).optional().or(z.literal("")),
  phone: optionalText(32),
}).strict();

export const structuredSectionSchema = z.object({
  kind: z.enum(sectionKinds),
  items: z.array(itemSchema).max(30),
  alignment: z.enum(["left", "center", "right"]).default("left"),
  background: z.enum(["default", "dark", "light", "accent"]).default("default"),
  spacing: z.enum(["compact", "comfortable", "spacious"]).default("comfortable"),
  visible: z.boolean().default(true),
}).strict().superRefine((section, context) => {
  const ids = section.items.map((item) => item.id);
  if (new Set(ids).size !== ids.length)
    context.addIssue({ code: "custom", path: ["items"], message: "Structured item IDs must be unique." });
});

export type StructuredLandingSection = z.infer<typeof structuredSectionSchema>;
export const structuredSectionsSchema = z.record(z.string().max(60), structuredSectionSchema)
  .refine((sections) => Object.keys(sections).length <= 12, "Use no more than 12 structured sections.")
  .optional().default({});

export const sectionFields: Record<LandingSectionKind, Array<{ key: keyof LandingSectionItem; label: string; multiline?: boolean; media?: boolean }>> = {
  schedule: [
    { key: "title", label: "Session title" }, { key: "startTime", label: "Start time" },
    { key: "endTime", label: "End time" }, { key: "speaker", label: "Speaker" },
    { key: "description", label: "Description", multiline: true }, { key: "stage", label: "Stage or venue" },
  ],
  speakers: [
    { key: "name", label: "Name" }, { key: "designation", label: "Designation" },
    { key: "organization", label: "Organization" }, { key: "biography", label: "Biography", multiline: true },
    { key: "imageUrl", label: "Profile image", media: true }, { key: "socialUrl", label: "Social URL" },
  ],
  sponsors: [
    { key: "name", label: "Sponsor name" }, { key: "tier", label: "Sponsorship tier" },
    { key: "logoUrl", label: "Sponsor logo", media: true }, { key: "website", label: "Website" },
  ],
  faqs: [{ key: "question", label: "Question" }, { key: "answer", label: "Answer", multiline: true }],
  highlights: [
    { key: "title", label: "Highlight title" }, { key: "description", label: "Description", multiline: true },
    { key: "imageUrl", label: "Optional image", media: true },
  ],
  venue: [
    { key: "name", label: "Venue name" }, { key: "address", label: "Address", multiline: true },
    { key: "imageUrl", label: "Venue image", media: true }, { key: "mapUrl", label: "Map link" },
    { key: "instructions", label: "Arrival instructions", multiline: true },
  ],
  contact: [
    { key: "name", label: "Organizer name" }, { key: "email", label: "Email" },
    { key: "phone", label: "Phone" }, { key: "website", label: "Website" },
  ],
};

export function inferSectionKind(name: string): LandingSectionKind | null {
  const value = name.toLowerCase();
  if (value.includes("schedule") || value.includes("agenda")) return "schedule";
  if (value.includes("speaker") || value.includes("guest")) return "speakers";
  if (value.includes("sponsor")) return "sponsors";
  if (value.includes("faq") || value.includes("question")) return "faqs";
  if (value.includes("highlight")) return "highlights";
  if (value.includes("venue") || value.includes("location")) return "venue";
  if (value.includes("contact")) return "contact";
  return null;
}

export function landingPageMediaUrls(pageConfig: unknown) {
  if (!pageConfig || typeof pageConfig !== "object") return [];
  const root = pageConfig as Record<string, unknown>;
  const urls: string[] = [];
  if (Array.isArray(root.sectionMedia)) {
    for (const media of root.sectionMedia)
      if (media && typeof media === "object" && typeof (media as { url?: unknown }).url === "string")
        urls.push((media as { url: string }).url);
  }
  if (root.structuredSections && typeof root.structuredSections === "object") {
    for (const section of Object.values(root.structuredSections)) {
      if (!section || typeof section !== "object" || !Array.isArray((section as { items?: unknown }).items)) continue;
      for (const item of (section as { items: unknown[] }).items) {
        if (!item || typeof item !== "object") continue;
        for (const key of ["imageUrl", "logoUrl"] as const) {
          const value = (item as Record<string, unknown>)[key];
          if (typeof value === "string" && value) urls.push(value);
        }
      }
    }
  }
  return [...new Set(urls)];
}
