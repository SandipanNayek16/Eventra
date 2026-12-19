import type { LandingSectionKind, LandingSectionItem, StructuredLandingSection } from "./landing-sections";

export const eventTemplateIds = ["obsidian", "pulse", "editorial", "poster", "minimal"] as const;
export type EventTemplateId = typeof eventTemplateIds[number];

type SectionPreset = {
  title: string;
  kind?: LandingSectionKind;
  prompt: string;
  examples?: Omit<LandingSectionItem, "id">[];
};

type EventTemplatePreset = {
  name: string;
  audience: string;
  description: string;
  category: string;
  color: string;
  sampleName: string;
  sampleDescription: string;
  headline: string;
  banner: string | null;
  headingFont: string;
  editionLabel: string;
  introduction: string;
  sections: SectionPreset[];
};

const venue: SectionPreset = {
  title: "Venue details", kind: "venue",
  prompt: "Add the venue address, entrance and arrival instructions.",
  examples: [{ name: "Main venue", address: "Your venue address", instructions: "Share arrival and accessibility information here." }],
};
const faqs: SectionPreset = {
  title: "FAQs", kind: "faqs", prompt: "Answer common questions about tickets, access and the event.",
  examples: [{ question: "How do I check in?", answer: "Bring your registration confirmation to the welcome desk." }],
};
const about: SectionPreset = {
  title: "About the event", prompt: "Describe the event, who it is for and what attendees can expect.",
};

export const eventTemplatePresets: Record<EventTemplateId, EventTemplatePreset> = {
  obsidian: {
    name: "Obsidian", audience: "Conferences & summits", editionLabel: "Summit programme", introduction: "About the summit",
    description: "A dark, structured conference stage with a clear agenda and speaker sections.",
    category: "Conference", color: "#c4ff70", sampleName: "Future Systems Summit",
    sampleDescription: "A conference for builders and leaders exploring the next generation of technology.",
    headline: "Ideas shaping what comes next.", banner: "/art/conference.webp", headingFont: "Space Grotesk Variable",
    sections: [about, {
      title: "Conference schedule", kind: "schedule", prompt: "Add keynote sessions, panels and breaks.",
      examples: [{ title: "Opening keynote", startTime: "10:00", endTime: "10:45", stage: "Main stage" },
        { title: "Industry panel", startTime: "11:00", endTime: "11:45", stage: "Main stage" }],
    }, {
      title: "Speakers & guests", kind: "speakers", prompt: "Introduce your confirmed speakers and their expertise.",
      examples: [{ name: "Keynote speaker", designation: "Conference guest" }],
    }, venue, faqs],
  },
  pulse: {
    name: "Pulse", audience: "Concerts & live music", editionLabel: "Live programme", introduction: "The experience",
    description: "A high-energy live music page with stage photography and a performance schedule.",
    category: "Live music", color: "#ffb056", sampleName: "Afterglow Sessions",
    sampleDescription: "An evening of live sets, independent artists and shared energy.",
    headline: "Live sets. One unforgettable night.", banner: "/art/concert.webp", headingFont: "Space Grotesk Variable",
    sections: [about, {
      title: "Performance schedule", kind: "schedule", prompt: "Add doors, artist sets and stage times.",
      examples: [{ title: "Doors open", startTime: "18:00", stage: "Entrance" },
        { title: "Headline set", startTime: "21:00", stage: "Main stage" }],
    }, venue, faqs],
  },
  editorial: {
    name: "Editorial", audience: "Art & cultural talks", editionLabel: "Exhibition journal", introduction: "The exhibition",
    description: "A warm magazine spread for exhibitions, creative talks and cultural programs.",
    category: "Arts & culture", color: "#79623f", sampleName: "Form & Field Exhibition",
    sampleDescription: "An exhibition and conversation exploring form, material and contemporary art.",
    headline: "An exhibition of ideas and form.", banner: "/art/sculpture.webp", headingFont: "Playfair Display",
    sections: [about, {
      title: "Speakers & guests", kind: "speakers", prompt: "Introduce the artists, curators or speakers.",
      examples: [{ name: "Exhibition curator", designation: "Curatorial talk" }],
    }, {
      title: "Exhibition schedule", kind: "schedule", prompt: "Add exhibition hours and guided conversations.",
      examples: [{ title: "Curator conversation", startTime: "14:00", endTime: "15:00", stage: "Gallery hall" }],
    }, venue, faqs],
  },
  poster: {
    name: "Poster", audience: "Festivals & public launches", editionLabel: "Festival programme", introduction: "Inside the festival",
    description: "A graphic festival poster with bold lettering, program highlights and visitor details.",
    category: "Festival", color: "#f4c84b", sampleName: "City Makers Festival",
    sampleDescription: "A city-wide celebration of makers, performances and creative stalls.",
    headline: "A day of music, makers and discovery.", banner: null, headingFont: "Space Grotesk Variable",
    sections: [about, {
      title: "Festival highlights", kind: "highlights", prompt: "Add the experiences, attractions and activities visitors can expect.",
      examples: [{ title: "Maker market", description: "Explore independent creative stalls." },
        { title: "Live demonstrations", description: "Watch makers share their process." }],
    }, {
      title: "Festival schedule", kind: "schedule", prompt: "Add the program and stage timings.",
      examples: [{ title: "Festival opening", startTime: "11:00", stage: "Main stage" }],
    }, venue, faqs],
  },
  minimal: {
    name: "Minimal", audience: "Workshops & training", editionLabel: "Workshop guide", introduction: "What you’ll learn",
    description: "A calm, content-first layout for classes, workshops and professional training.",
    category: "Workshop", color: "#48634d", sampleName: "Design Fundamentals Workshop",
    sampleDescription: "A hands-on session covering practical design principles and collaborative exercises.",
    headline: "Learn by doing.", banner: null, headingFont: "Manrope Variable",
    sections: [about, {
      title: "Workshop highlights", kind: "highlights", prompt: "List learning outcomes and materials participants need.",
      examples: [{ title: "Practical exercises", description: "Apply the principles in guided activities." }],
    }, {
      title: "Workshop schedule", kind: "schedule", prompt: "Add the session plan and breaks.",
      examples: [{ title: "Guided exercises", startTime: "10:00", endTime: "11:30" }],
    }, faqs],
  },
};

export function createTemplatePageConfig(template: EventTemplateId, sample = false) {
  const preset = eventTemplatePresets[template];
  const structuredSections: Record<string, StructuredLandingSection> = {};
  for (const section of preset.sections) {
    if (!section.kind) continue;
    structuredSections[section.title] = {
      kind: section.kind, items: sample ? (section.examples ?? []).map((item, index) => ({ ...item, id: `sample-${index + 1}` })) : [],
      alignment: "left", background: "default", spacing: "comfortable", galleryLayout: "masonry", visible: true,
    };
  }
  return {
    template, headline: preset.headline, highlights: [],
    sections: preset.sections.map((section) => section.title),
    content: Object.fromEntries(preset.sections.map((section) => [
      section.title, sample && !section.kind ? preset.sampleDescription : "",
    ])),
    structuredSections, headingFont: preset.headingFont, bodyFont: "Manrope Variable",
    headingWeight: "500", bodyWeight: "400",
  };
}
