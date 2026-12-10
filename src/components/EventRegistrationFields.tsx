"use client";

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

function validationHint(field: RegistrationField) {
  const rules: string[] = [];
  if (field.minLength !== undefined) rules.push("At least " + field.minLength + " characters");
  if (field.maxLength !== undefined) rules.push("No more than " + field.maxLength + " characters");
  if (field.minValue !== undefined) rules.push("At least " + field.minValue);
  if (field.maxValue !== undefined) rules.push("No more than " + field.maxValue);
  if (field.minDate) rules.push("On or after " + field.minDate);
  if (field.maxDate) rules.push("On or before " + field.maxDate);
  if (field.minSelections !== undefined)
    rules.push("Choose at least " + field.minSelections + " options");
  if (field.maxSelections !== undefined)
    rules.push("Choose no more than " + field.maxSelections + " options");
  return rules.join(" · ");
}

export default function EventRegistrationFields({
  fields,
  values = {},
  disabled = false,
  errors = {},
  onValueChange,
}: {
  fields: RegistrationField[];
  values?: Record<string, string | string[]>;
  disabled?: boolean;
  errors?: Record<string, string>;
  onValueChange?: (id: string, value: string | string[]) => void;
}) {
  return (
    <>
      {fields.map((field) => {
        const value = values[field.id] ?? (field.type === "checkbox" ? [] : "");
        const textValue = typeof value === "string" ? value : "";
        const error = errors[field.id];
        const id = "registration-field-" + encodeURIComponent(field.id);
        const errorId = id + "-error";
        const hintId = id + "-rules";
        const hint = validationHint(field);
        const describedBy = [
          error ? errorId : "",
          hint ? hintId : "",
        ].filter(Boolean).join(" ") || undefined;
        const change = (nextValue: string | string[]) =>
          onValueChange?.(field.id, nextValue);

        if (field.type === "radio" || field.type === "checkbox") {
          const selectedOptions = Array.isArray(value) ? value : [];
          const maximumReached =
            field.type === "checkbox" &&
            field.maxSelections !== undefined &&
            selectedOptions.length >= field.maxSelections;
          return (
            <div key={field.id}>
              <fieldset
                className="public-choice-field"
                disabled={disabled}
                aria-required={field.required || (field.minSelections ?? 0) > 0}
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy}
              >
                <legend>
                  {field.label}
                  {field.required ? " *" : ""}
                </legend>
                {field.options.map((option, index) => {
                  const selected =
                    field.type === "radio"
                      ? value === option
                      : selectedOptions.includes(option);
                  return (
                    <label className="inline" key={field.id + "-" + option}>
                      <input
                        type={field.type}
                        name={field.id}
                        required={
                          field.type === "radio" && field.required && index === 0
                        }
                        disabled={
                          disabled ||
                          (field.type === "checkbox" && maximumReached && !selected)
                        }
                        checked={selected}
                        onChange={(event) => {
                          if (field.type === "radio") change(option);
                          else
                            change(
                              event.target.checked
                                ? [...selectedOptions, option]
                                : selectedOptions.filter((item) => item !== option),
                            );
                        }}
                      />
                      {option}
                    </label>
                  );
                })}
              </fieldset>
              {hint && <small className="field-help" id={hintId}>{hint}</small>}
              {error && <p className="field-error" id={errorId} role="alert">{error}</p>}
            </div>
          );
        }

        return (
          <div className="registration-field-control" key={field.id}>
            <label htmlFor={id}>
              {field.label}
              {field.required ? " *" : ""}
            </label>
            {field.type === "textarea" ? (
              <textarea
                id={id}
                required={field.required}
                minLength={field.minLength}
                maxLength={field.maxLength ?? 5000}
                disabled={disabled}
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy}
                value={textValue}
                onChange={(event) => change(event.target.value)}
              />
            ) : field.type === "select" ? (
              <select
                id={id}
                required={field.required}
                disabled={disabled}
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy}
                value={textValue}
                onChange={(event) => change(event.target.value)}
              >
                <option value="">Choose one</option>
                {field.options.map((option) => (
                  <option key={field.id + "-" + option} value={option}>{option}</option>
                ))}
              </select>
            ) : (
              <input
                id={id}
                type={
                  field.type === "phone"
                    ? "tel"
                    : field.type === "text"
                      ? "text"
                      : field.type
                }
                required={field.required}
                minLength={["text", "email", "phone"].includes(field.type) ? field.minLength : undefined}
                maxLength={
                  ["text", "email", "phone"].includes(field.type)
                    ? field.maxLength ?? 500
                    : undefined
                }
                min={field.type === "number" ? field.minValue : field.type === "date" ? field.minDate : undefined}
                max={field.type === "number" ? field.maxValue : field.type === "date" ? field.maxDate : undefined}
                disabled={disabled}
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy}
                value={textValue}
                onChange={(event) => change(event.target.value)}
              />
            )}
            {hint && <small className="field-help" id={hintId}>{hint}</small>}
            {error && <p className="field-error" id={errorId} role="alert">{error}</p>}
          </div>
        );
      })}
    </>
  );
}
