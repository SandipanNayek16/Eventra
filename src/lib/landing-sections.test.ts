import { describe, expect, it } from "vitest";
import { parseVideoUrl, structuredSectionSchema, structuredSectionsSchema } from "./landing-sections";

describe("structured landing sections", () => {
  it.each([
    ["schedule", { title: "Opening keynote", startTime: "09:30", stage: "Hall A" }],
    ["speakers", { name: "Avery North", designation: "Designer", biography: "A profile." }],
    ["sponsors", { name: "Northstar", tier: "Partner" }],
    ["faqs", { question: "Is it accessible?", answer: "Yes." }],
    ["highlights", { title: "A day together", description: "Conversations." }],
    ["venue", { name: "North Hall", address: "1 Main Street" }],
    ["contact", { name: "North Studio", email: "hello@example.test" }],
    ["gallery", { imageUrl: "/api/uploads/c123456789012345678901234/00000000-0000-4000-8000-000000000000.webp", altText: "A room filled with people", caption: "Opening evening." }],
    ["video", { videoUrl: "https://youtu.be/dQw4w9WgXcQ", caption: "A look inside the gathering." }],
  ] as const)("accepts valid %s content", (kind, item) => {
    expect(structuredSectionSchema.safeParse({ kind, items: [{ id: "item-1", ...item }] }).success).toBe(true);
  });

  it("rejects duplicate item IDs, unsafe URL protocols, and unknown fields", () => {
    const duplicate = structuredSectionSchema.safeParse({ kind: "schedule", items: [{ id: "same" }, { id: "same" }] });
    const unsafe = structuredSectionSchema.safeParse({ kind: "speakers", items: [{ id: "speaker", socialUrl: "javascript:alert(1)" }] });
    const unknown = structuredSectionSchema.safeParse({ kind: "faqs", items: [{ id: "faq", answer: "safe", html: "<script>" }] });
    expect(duplicate.success).toBe(false);
    expect(unsafe.success).toBe(false);
    expect(unknown.success).toBe(false);
  });

  it("keeps legacy configuration alongside structured content", () => {
    const sections = structuredSectionsSchema.parse({ Schedule: { kind: "schedule", items: [] } });
    expect(sections.Schedule.kind).toBe("schedule");
  });

  it("allows only recognized secure YouTube and Vimeo URLs and produces fixed embed origins", () => {
    expect(parseVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toMatchObject({
      provider: "youtube",
      embedUrl: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0",
    });
    expect(parseVideoUrl("https://vimeo.com/76979871")).toMatchObject({
      provider: "vimeo",
      embedUrl: "https://player.vimeo.com/video/76979871?dnt=1",
    });
    expect(parseVideoUrl("http://youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseVideoUrl("https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseVideoUrl("https://www.youtube.com/watch?v=bad")).toBeNull();
    expect(parseVideoUrl("https://player.vimeo.com/video/123%3E%3Cscript%3E")).toBeNull();
    expect(structuredSectionSchema.safeParse({ kind: "video", items: [{ id: "one" }, { id: "two" }] }).success).toBe(false);
  });
});
