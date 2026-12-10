import { z } from "zod";

export type RegistrationField = {
  id: string;
  label: string;
  type: string;
  required: boolean;
  options: string[];
  minLength?: number;
  maxLength?: number;
  minValue?: number;
  maxValue?: number;
  minDate?: string;
  maxDate?: string;
  minSelections?: number;
  maxSelections?: number;
};
type RegistrationAnswer = string | number | string[] | undefined;

export function validateRegistrationField(
  field: RegistrationField,
  raw: RegistrationAnswer,
) {
  const value = field.type === "checkbox" && raw === undefined
    ? []
    : Array.isArray(raw)
    ? raw
    : typeof raw === "number"
      ? String(raw)
      : (raw?.trim() ?? "");
  const textValue = typeof value === "string" ? value : "";
  if (field.required && (!value || (Array.isArray(value) && value.length === 0)))
    return field.label + " is required.";

  if (textValue && field.type === "email" && !z.string().email().safeParse(textValue).success)
    return "Enter a valid " + field.label.toLowerCase() + ".";
  if (textValue && field.type === "phone") {
    const digits = textValue.replace(/\D/g, "");
    if (
      !/^\+?[0-9][0-9 ()-]*$/.test(textValue) ||
      digits.length < 7 ||
      digits.length > 15
    )
      return "Enter a valid " + field.label.toLowerCase() + ".";
  }

  if (textValue && ["text", "textarea"].includes(field.type)) {
    const length = Array.from(textValue).length;
    if (field.minLength !== undefined && length < field.minLength)
      return field.label + " must contain at least " + field.minLength + " characters.";
    if (field.maxLength !== undefined && length > field.maxLength)
      return field.label + " must contain no more than " + field.maxLength + " characters.";
  }

  if (textValue && field.type === "number") {
    const numericValue = Number(textValue);
    if (!Number.isFinite(numericValue))
      return "Enter a valid " + field.label.toLowerCase() + ".";
    if (field.minValue !== undefined && numericValue < field.minValue)
      return field.label + " must be at least " + field.minValue + ".";
    if (field.maxValue !== undefined && numericValue > field.maxValue)
      return field.label + " must be no more than " + field.maxValue + ".";
  }

  if (textValue && field.type === "date") {
    if (!z.string().date().safeParse(textValue).success)
      return "Enter a valid " + field.label.toLowerCase() + ".";
    if (field.minDate && textValue < field.minDate)
      return field.label + " must be on or after " + field.minDate + ".";
    if (field.maxDate && textValue > field.maxDate)
      return field.label + " must be on or before " + field.maxDate + ".";
  }

  if (value && field.type === "checkbox") {
    if (
      !Array.isArray(value) ||
      new Set(value).size !== value.length ||
      !value.every((option) => field.options.includes(option))
    )
      return "Choose a valid option for " + field.label.toLowerCase() + ".";
    const minimum = Math.max(field.required ? 1 : 0, field.minSelections ?? 0);
    if (value.length < minimum)
      return "Select at least " + minimum + " options for " + field.label.toLowerCase() + ".";
    if (field.maxSelections !== undefined && value.length > field.maxSelections)
      return "Select no more than " + field.maxSelections + " options for " + field.label.toLowerCase() + ".";
  }

  if (
    value &&
    ["select", "radio"].includes(field.type) &&
    (typeof value !== "string" || !field.options.includes(value))
  )
    return "Choose a valid option for " + field.label.toLowerCase() + ".";
  if (field.type === "checkbox" && value && !Array.isArray(value))
    return "Choose a valid option for " + field.label.toLowerCase() + ".";
  if (field.type !== "checkbox" && Array.isArray(value))
    return "Enter a valid " + field.label.toLowerCase() + ".";
  return null;
}

export function validateRegistrationAnswers(
  fields: RegistrationField[],
  answers: Record<string, string | number | string[]>,
) {
  for (const field of fields) {
    const error = validateRegistrationField(field, answers[field.id]);
    if (error) return error;
  }
  return null;
}
