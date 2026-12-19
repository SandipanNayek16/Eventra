import { describe, expect, it } from "vitest";
import { createTemplatePageConfig, eventTemplateIds, eventTemplatePresets } from "./event-template-presets";
import { structuredSectionSchema } from "./landing-sections";

describe("event template presets", () => {
  it("provides distinct event audiences and sample pages", () => {
    expect(new Set(eventTemplateIds.map((id) => eventTemplatePresets[id].sampleName)).size).toBe(eventTemplateIds.length);
    expect(new Set(eventTemplateIds.map((id) => eventTemplatePresets[id].category)).size).toBe(eventTemplateIds.length);
  });

  it("creates editable plans with valid sample sections and no placeholder copy in new events", () => {
    for (const id of eventTemplateIds) {
      const draft = createTemplatePageConfig(id);
      const sample = createTemplatePageConfig(id, true);
      expect(draft.template).toBe(id);
      expect(draft.sections.length).toBeLessThanOrEqual(12);
      expect(Object.values(draft.content).every((value) => value === "")).toBe(true);
      for (const [name, section] of Object.entries(sample.structuredSections)) {
        expect(draft.sections).toContain(name);
        expect(structuredSectionSchema.safeParse(section).success).toBe(true);
        expect(draft.structuredSections[name].items).toHaveLength(0);
      }
    }
  });
});
