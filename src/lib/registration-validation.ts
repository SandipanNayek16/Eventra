import { z } from "zod";
import { fieldSchema } from "./validation";

type RegistrationField = z.infer<typeof fieldSchema>;

export function validateRegistrationAnswers(
  fields: RegistrationField[],
  answers: Record<string, string>,
) {
  for (const field of fields) {
    const value = answers[field.id]?.trim() ?? "";
    if (field.required && !value) return `${field.label} is required.`;
    if (
      value &&
      field.type === "email" &&
      !z.string().email().safeParse(value).success
    )
      return `Enter a valid ${field.label.toLowerCase()}.`;
    if (value && field.type === "phone") {
      const digits = value.replace(/\D/g, "");
      if (!/^\+?[0-9][0-9 ()-]*$/.test(value) || digits.length < 7 || digits.length > 15)
        return `Enter a valid ${field.label.toLowerCase()}.`;
    }
    if (value && field.type === "number" && !Number.isFinite(Number(value)))
      return `Enter a valid ${field.label.toLowerCase()}.`;
    if (value && field.type === "date" && !z.string().date().safeParse(value).success)
      return `Enter a valid ${field.label.toLowerCase()}.`;
    if (
      value &&
      field.options.length > 0 &&
      ["select", "radio", "checkbox"].includes(field.type) &&
      !value.split(", ").every((option) => field.options.includes(option))
    )
      return `Choose a valid option for ${field.label.toLowerCase()}.`;
  }
  return null;
}
