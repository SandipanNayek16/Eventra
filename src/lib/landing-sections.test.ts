import { describe, expect, it } from "vitest";
import { structuredSectionSchema, structuredSectionsSchema } from "./landing-sections";

describe("structured landing sections", () => {
  it.each([
    ["schedule", { title: "Opening keynote", startTime: "09:30", stage: "Hall A" }],
    ["speakers", { name: "Avery North", designation: "Designer", biography: "A profile." }],
    ["sponsors", { name: "Northstar", tier: "Partner" }],
    ["faqs", { question: "Is it accessible?", answer: "Yes." }],
    ["highlights", { title: "A day together", description: "Conversations." }],
    ["venue", { name: "North Hall", address: "1 Main Street" }],
    ["contact", { name: "North Studio", email: "hello@example.test" }],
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
});
