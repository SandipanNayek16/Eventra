import { describe, expect, it } from "vitest";
import { validateRegistrationAnswers } from "./registration-validation";
import type { fieldSchema } from "./validation";
import { z } from "zod";

type Field = z.infer<typeof fieldSchema>;
const fields: Field[] = [
  {
    id: "name",
    label: "Full name",
    type: "text",
    required: true,
    options: [],
    identityRole: "name",
  },
  {
    id: "email",
    label: "Email address",
    type: "email",
    required: true,
    options: [],
    identityRole: "email",
  },
  {
    id: "phone",
    label: "Phone number",
    type: "phone",
    required: false,
    options: [],
    identityRole: "phone",
  },
  {
    id: "meal",
    label: "Meal preference",
    type: "select",
    required: false,
    options: ["Vegan", "Standard"],
    identityRole: "none",
  },
  {
    id: "sessions",
    label: "Sessions",
    type: "checkbox",
    required: false,
    options: ["Talks", "Workshop"],
    identityRole: "none",
  },
];

describe("registration answer validation", () => {
  it("accepts valid answers and optional blanks", () => {
    expect(
      validateRegistrationAnswers(fields, {
        name: "Ada Lovelace",
        email: "ada@example.test",
        phone: " +1 415 555 0100 ",
        meal: "Vegan",
        sessions: ["Talks", "Workshop"],
      }),
    ).toBeNull();
    expect(
      validateRegistrationAnswers(fields, {
        name: "Ada Lovelace",
        email: "ada@example.test",
      }),
    ).toBeNull();
  });

  it("rejects missing required values and malformed emails", () => {
    expect(
      validateRegistrationAnswers(fields, { email: "ada@example.test" }),
    ).toBe("Full name is required.");
    expect(
      validateRegistrationAnswers(fields, { name: "Ada", email: "bad" }),
    ).toBe("Enter a valid email address.");
  });

  it("rejects malformed phone numbers and options not in the form", () => {
    expect(
      validateRegistrationAnswers(fields, {
        name: "Ada",
        email: "ada@example.test",
        phone: "not a phone",
      }),
    ).toBe("Enter a valid phone number.");
    expect(
      validateRegistrationAnswers(fields, {
        name: "Ada",
        email: "ada@example.test",
        meal: "Other",
      }),
    ).toBe("Choose a valid option for meal preference.");
    expect(
      validateRegistrationAnswers(fields, {
        name: "Ada",
        email: "ada@example.test",
        sessions: ["Talks", "Other"],
      }),
    ).toBe("Choose a valid option for sessions.");
    expect(
      validateRegistrationAnswers(fields, {
        name: "Ada",
        email: "ada@example.test",
        meal: "Vegan, Standard",
      }),
    ).toBe("Choose a valid option for meal preference.");
  });

  it("validates numeric and calendar-date values on the server", () => {
    const extended: Field[] = [
      ...fields,
      {
        id: "age",
        label: "Age",
        type: "number",
        required: false,
        options: [],
        identityRole: "none",
      },
      {
        id: "arrival",
        label: "Arrival date",
        type: "date",
        required: false,
        options: [],
        identityRole: "none",
      },
    ];
    expect(
      validateRegistrationAnswers(extended, {
        name: "Ada",
        email: "ada@example.test",
        age: "many",
      }),
    ).toBe("Enter a valid age.");
    expect(
      validateRegistrationAnswers(extended, {
        name: "Ada",
        email: "ada@example.test",
        arrival: "2027-02-31",
      }),
    ).toBe("Enter a valid arrival date.");
    expect(
      validateRegistrationAnswers(extended, {
        name: "Ada",
        email: "ada@example.test",
        age: "36",
        arrival: "2027-02-28",
      }),
    ).toBeNull();
    expect(
      validateRegistrationAnswers(extended, {
        name: "Ada",
        email: "ada@example.test",
        age: 36,
        arrival: "2027-02-28",
      }),
    ).toBeNull();
    expect(
      validateRegistrationAnswers(fields, {
        name: "Ada",
        email: "ada@example.test",
        sessions: ["Talks", "Talks"],
      }),
    ).toBe("Choose a valid option for sessions.");
  });

  it("enforces configured text, number, date and checkbox bounds", () => {
    const constrained: Field[] = [
      {
        ...fields[0],
        minLength: 3,
        maxLength: 12,
      },
      fields[1],
      {
        id: "age",
        label: "Age",
        type: "number",
        required: false,
        options: [],
        identityRole: "none",
        minValue: 18,
        maxValue: 99,
      },
      {
        id: "arrival",
        label: "Arrival date",
        type: "date",
        required: false,
        options: [],
        identityRole: "none",
        minDate: "2027-01-01",
        maxDate: "2027-12-31",
      },
      {
        ...fields[4],
        minSelections: 1,
        maxSelections: 1,
      },
    ];
    const base = { email: "ada@example.test" };

    expect(validateRegistrationAnswers(constrained, { ...base, name: "Al" })).toBe(
      "Full name must contain at least 3 characters.",
    );
    expect(
      validateRegistrationAnswers(constrained, { ...base, name: "Ada", age: "17" }),
    ).toBe("Age must be at least 18.");
    expect(
      validateRegistrationAnswers(constrained, {
        ...base,
        name: "Ada",
        age: "100",
      }),
    ).toBe("Age must be no more than 99.");
    expect(
      validateRegistrationAnswers(constrained, {
        ...base,
        name: "Ada",
        arrival: "2026-12-31",
      }),
    ).toBe("Arrival date must be on or after 2027-01-01.");
    expect(
      validateRegistrationAnswers(constrained, {
        ...base,
        name: "Ada",
        sessions: [],
      }),
    ).toBe("Select at least 1 options for sessions.");
    expect(
      validateRegistrationAnswers(constrained, {
        ...base,
        name: "Ada",
        sessions: ["Talks", "Workshop"],
      }),
    ).toBe("Select no more than 1 options for sessions.");
    expect(
      validateRegistrationAnswers(constrained, {
        ...base,
        name: "Ada",
        age: 36,
        arrival: "2027-04-02",
        sessions: ["Talks"],
      }),
    ).toBeNull();
  });
});
