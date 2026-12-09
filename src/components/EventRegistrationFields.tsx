"use client";

export type RegistrationField = {
  id: string;
  label: string;
  type: string;
  required: boolean;
  options: string[];
};

export default function EventRegistrationFields({
  fields,
  values = {},
  disabled = false,
  onValueChange,
}: {
  fields: RegistrationField[];
  values?: Record<string, string>;
  disabled?: boolean;
  onValueChange?: (id: string, value: string) => void;
}) {
  return <>
    {fields.map((field) => {
      const value = values[field.id] ?? "";
      const change = (nextValue: string) => onValueChange?.(field.id, nextValue);
      if (field.type === "radio" || field.type === "checkbox") {
        return <fieldset className="public-choice-field" key={field.id} disabled={disabled} aria-required={field.required}>
          <legend>{field.label}{field.required ? " *" : ""}</legend>
          {field.options.map((option, index) => {
            const selected = field.type === "radio" ? value === option : value.split(", ").includes(option);
            return <label className="inline" key={`${field.id}-${option}`}>
              <input type={field.type} name={field.id} required={field.type === "radio" && field.required && index === 0} checked={selected} onChange={(event) => {
                if (field.type === "radio") change(option);
                else {
                  const selectedOptions = value.split(", ").filter(Boolean);
                  change((event.target.checked ? [...selectedOptions, option] : selectedOptions.filter((item) => item !== option)).join(", "));
                }
              }} />
              {option}
            </label>;
          })}
        </fieldset>;
      }
      return <label key={field.id}>
        {field.label}{field.required ? " *" : ""}
        {field.type === "textarea" ? <textarea required={field.required} maxLength={5000} disabled={disabled} value={value} onChange={(event) => change(event.target.value)} />
          : field.type === "select" ? <select required={field.required} disabled={disabled} value={value} onChange={(event) => change(event.target.value)}><option value="">Choose one</option>{field.options.map((option) => <option key={`${field.id}-${option}`}>{option}</option>)}</select>
            : <input type={field.type === "phone" ? "tel" : field.type === "text" ? "text" : field.type} required={field.required} maxLength={field.type === "number" ? undefined : 500} disabled={disabled} value={value} onChange={(event) => change(event.target.value)} />}
      </label>;
    })}
  </>;
}
