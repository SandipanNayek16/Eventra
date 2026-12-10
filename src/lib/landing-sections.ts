import { z } from "zod";

export const sectionKinds = ["schedule", "speakers", "sponsors", "faqs", "highlights", "venue", "contact", "gallery", "video"] as const;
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
  altText?: string;
  caption?: string;
  videoUrl?: string;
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
export type SafeVideoSource = { provider: "youtube" | "vimeo"; id: string; embedUrl: string };

export function parseVideoUrl(value: string): SafeVideoSource | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const host = url.hostname.toLowerCase();
    let youtubeId: string | null = null;
    let vimeoId: string | null = null;
    if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) {
      const parts = url.pathname.split("/").filter(Boolean);
      if (url.pathname === "/watch") youtubeId = url.searchParams.get("v");
      else if (["embed", "shorts", "live"].includes(parts[0] ?? "")) youtubeId = parts[1] ?? null;
    } else if (host === "youtu.be" || host === "www.youtu.be") {
      youtubeId = url.pathname.split("/").filter(Boolean)[0] ?? null;
    } else if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(host)) {
      const parts = url.pathname.split("/").filter(Boolean);
      vimeoId = host === "player.vimeo.com" && parts[0] === "video" ? parts[1] ?? null : parts[0] ?? null;
    }
    if (youtubeId && /^[A-Za-z0-9_-]{11}$/.test(youtubeId))
      return { provider: "youtube", id: youtubeId, embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0` };
    if (vimeoId && /^\d{6,12}$/.test(vimeoId))
      return { provider: "vimeo", id: vimeoId, embedUrl: `https://player.vimeo.com/video/${vimeoId}?dnt=1` };
    return null;
  } catch {
    return null;
  }
}

const safeVideoUrl = z.string().max(1000).refine((value) => parseVideoUrl(value) !== null, "Use a valid YouTube or Vimeo URL.").optional().or(z.literal(""));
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
  imageUrl: optionalMedia, altText: optionalText(240), caption: optionalText(500), videoUrl: safeVideoUrl,
  socialUrl: safeUrl, logoUrl: optionalMedia,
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
  galleryLayout: z.enum(["masonry", "grid", "filmstrip"]).default("masonry"),
  visible: z.boolean().default(true),
}).strict().superRefine((section, context) => {
  const ids = section.items.map((item) => item.id);
  if (new Set(ids).size !== ids.length)
    context.addIssue({ code: "custom", path: ["items"], message: "Structured item IDs must be unique." });
  if (section.kind === "video" && section.items.length > 1)
    context.addIssue({ code: "custom", path: ["items"], message: "A promotional video section supports one video." });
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
  gallery: [
    { key: "imageUrl", label: "Gallery image", media: true },
    { key: "altText", label: "Alternative text" },
    { key: "caption", label: "Caption", multiline: true },
  ],
  video: [
    { key: "videoUrl", label: "YouTube or Vimeo URL" },
    { key: "imageUrl", label: "Thumbnail image", media: true },
    { key: "caption", label: "Video caption", multiline: true },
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
  if (value.includes("gallery") || value.includes("photos") || value.includes("photography")) return "gallery";
  if (value.includes("video") || value.includes("film")) return "video";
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
