import { z } from "zod";
import { fieldSchema } from "./validation";

type RegistrationField = z.infer<typeof fieldSchema>;

export function validateRegistrationAnswers(
  fields: RegistrationField[],
  answers: Record<string, string | number | string[]>,
) {
  for (const field of fields) {
    const raw = answers[field.id];
    const value = Array.isArray(raw)
      ? raw
      : typeof raw === "number"
        ? String(raw)
        : (raw?.trim() ?? "");
    const textValue = typeof value === "string" ? value : "";
    if (
      field.required &&
      (!value || (Array.isArray(value) && value.length === 0))
    )
      return `${field.label} is required.`;
    if (
      textValue &&
      field.type === "email" &&
      !z.string().email().safeParse(textValue).success
    )
      return `Enter a valid ${field.label.toLowerCase()}.`;
    if (textValue && field.type === "phone") {
      const digits = textValue.replace(/\D/g, "");
      if (
        !/^\+?[0-9][0-9 ()-]*$/.test(textValue) ||
        digits.length < 7 ||
        digits.length > 15
      )
        return `Enter a valid ${field.label.toLowerCase()}.`;
    }
    if (
      textValue &&
      field.type === "number" &&
      !Number.isFinite(Number(textValue))
    )
      return `Enter a valid ${field.label.toLowerCase()}.`;
    if (
      textValue &&
      field.type === "date" &&
      !z.string().date().safeParse(textValue).success
    )
      return `Enter a valid ${field.label.toLowerCase()}.`;
    if (
      value &&
      field.options.length > 0 &&
      field.type === "checkbox" &&
      (!Array.isArray(value) ||
        new Set(value).size !== value.length ||
        !value.every((option) => field.options.includes(option)))
    )
      return `Choose a valid option for ${field.label.toLowerCase()}.`;
    if (
      value &&
      ["select", "radio"].includes(field.type) &&
      (typeof value !== "string" || !field.options.includes(value))
    )
      return `Choose a valid option for ${field.label.toLowerCase()}.`;
    if (field.type === "checkbox" && value && !Array.isArray(value))
      return `Choose a valid option for ${field.label.toLowerCase()}.`;
    if (field.type !== "checkbox" && Array.isArray(value))
      return `Enter a valid ${field.label.toLowerCase()}.`;
  }
  return null;
}
