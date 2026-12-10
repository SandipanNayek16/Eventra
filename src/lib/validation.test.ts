import { describe, expect, it } from "vitest";
import {
  eventSchema,
  fieldSchema,
  migrateLegacyFormConfig,
  registrationFormSchema,
} from "./validation";

const identityFields = [
  {
    id: "attendee-name",
    label: "Your name",
    type: "text",
    required: true,
    options: [],
    identityRole: "name",
  },
  {
    id: "attendee-email",
    label: "Email address",
    type: "email",
    required: true,
    options: [],
    identityRole: "email",
  },
];

const validEvent = () => ({
  name: "Editorial Futures",
  description: "",
  category: "Community",
  venue: "",
  mode: "In person",
  organizerName: "",
  organizerEmail: "",
  organizerPhone: "",
  startsAt: "2027-06-10T13:00:00.000Z",
  endsAt: "2027-06-10T16:00:00.000Z",
  timeZone: "Asia/Kolkata",
  registrationOpens: null,
  registrationCloses: null,
  capacity: 100,
  bannerUrl: "",
  logoUrl: "",
  themeColor: "#b8fc68",
  pageConfig: {
    template: "editorial",
    headline: "A day for new ideas",
    highlights: [],
    sections: ["About the event"],
    content: {},
  },
  formConfig: identityFields,
  tickets: [{ name: "General", capacity: 100 }],
});

describe("event and registration form configuration validation", () => {
  it("requires a unique, required canonical name and email field", () => {
    expect(registrationFormSchema.safeParse(identityFields).success).toBe(true);
    expect(
      registrationFormSchema.safeParse([
        identityFields[0],
        { ...identityFields[1], identityRole: "none" },
      ]).success,
    ).toBe(false);
    expect(
      registrationFormSchema.safeParse([
        identityFields[0],
        { ...identityFields[1], required: false },
      ]).success,
    ).toBe(false);
    expect(
      registrationFormSchema.safeParse([
        identityFields[0],
        { ...identityFields[1], type: "text" },
      ]).success,
    ).toBe(false);
  });

  it("migrates legacy fields by known label/id and makes identity required", () => {
    const migrated = migrateLegacyFormConfig([
      {
        ...identityFields[0],
        id: "full-name",
        required: false,
        identityRole: undefined,
      },
      {
        ...identityFields[1],
        required: false,
        identityRole: undefined,
      },
    ]);
    expect(registrationFormSchema.safeParse(migrated).success).toBe(true);
  });

  it("rejects duplicate field IDs and repeated option labels", () => {
    expect(
      registrationFormSchema.safeParse([
        ...identityFields,
        { ...identityFields[0], identityRole: "none" },
      ]).success,
    ).toBe(false);
    expect(
      registrationFormSchema.safeParse([
        ...identityFields,
        {
          id: "meal",
          label: "Meal",
          type: "select",
          required: false,
          options: ["Vegan", "Vegan"],
          identityRole: "none",
        },
      ]).success,
    ).toBe(false);
  });

  it("rejects contradictory or mismatched custom field rules", () => {
    const textField = {
      id: "bio",
      label: "Short introduction",
      type: "text",
      required: false,
      options: [],
      identityRole: "none",
    };
    expect(
      fieldSchema.safeParse({ ...textField, minLength: 12, maxLength: 4 }).success,
    ).toBe(false);
    expect(
      fieldSchema.safeParse({ ...textField, minValue: 0 }).success,
    ).toBe(false);
    expect(
      fieldSchema.safeParse({
        ...textField,
        type: "number",
        minValue: 20,
        maxValue: 10,
      }).success,
    ).toBe(false);
    expect(
      fieldSchema.safeParse({
        ...textField,
        type: "date",
        minDate: "2027-12-31",
        maxDate: "2027-01-01",
      }).success,
    ).toBe(false);
    expect(
      fieldSchema.safeParse({
        ...textField,
        type: "checkbox",
        options: ["Talks", "Workshop"],
        minSelections: 2,
        maxSelections: 1,
      }).success,
    ).toBe(false);
    expect(
      fieldSchema.safeParse({
        ...textField,
        type: "checkbox",
        options: ["Talks"],
        maxSelections: 2,
      }).success,
    ).toBe(false);
  });

  it("rejects duplicate ticket IDs and overlarge event configuration", () => {
    const event = validEvent();
    expect(
      eventSchema.safeParse({
        ...event,
        tickets: [
          { id: "same", name: "General", capacity: 100 },
          { id: "same", name: "Student", capacity: 20 },
        ],
      }).success,
    ).toBe(false);
    expect(
      eventSchema.safeParse({
        ...event,
        description: "x".repeat(130_000),
      }).success,
    ).toBe(false);
  });
});
