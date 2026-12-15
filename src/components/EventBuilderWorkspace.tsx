"use client";

import { useEffect, useMemo, useState, type DragEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  Eye,
  LayoutTemplate,
  Monitor,
  Redo2,
  Smartphone,
  Tablet,
  Undo2,
  WandSparkles,
} from "lucide-react";
import EventLandingRenderer, {
  type LandingEvent,
  type LandingTemplate,
} from "@/components/EventLandingRenderer";
import EventRegistrationFields from "@/components/EventRegistrationFields";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { motionEase, motionTiming } from "@/lib/motion";
import type {
  LandingSectionKind,
  StructuredLandingSection,
} from "@/lib/landing-sections";
import StructuredSectionEditor from "@/components/StructuredSectionEditor";
import { fieldSchema } from "@/lib/validation";
import { validateRegistrationField } from "@/lib/registration-validation";

export type BuilderPageConfig = {
  template: LandingTemplate;
  headline: string;
  highlights: string[];
  sections: string[];
  content: Record<string, string>;
  structuredSections?: Record<string, StructuredLandingSection>;
  headingFont?: string;
  bodyFont?: string;
  headingWeight?: string;
  bodyWeight?: string;
};
export type BuilderField = {
  id: string;
  label: string;
  type:
    | "text"
    | "textarea"
    | "email"
    | "phone"
    | "number"
    | "select"
    | "radio"
    | "checkbox"
    | "date";
  required: boolean;
  options: string[];
  identityRole?: "name" | "email" | "phone" | "none";
  minLength?: number;
  maxLength?: number;
  minValue?: number;
  maxValue?: number;
  minDate?: string;
  maxDate?: string;
  minSelections?: number;
  maxSelections?: number;
};
type BuilderState = { page: BuilderPageConfig; form: BuilderField[] };
type Props = {
  pageConfig: BuilderPageConfig;
  formConfig: BuilderField[];
  themeColor: string;
  event: LandingEvent;
  onChange: (page: BuilderPageConfig, form: BuilderField[]) => void;
  onThemeChange: (value: string) => void;
  previewHref?: string;
  autosaveStatus: "saving" | "saved" | "restored";
  onValidationChange: (errors: string[]) => void;
  onPublish?: () => void;
  saving?: boolean;
};

const sections = [
  "About the event",
  "Schedule",
  "Speakers & guests",
  "Sponsors",
  "Venue details",
  "FAQs",
  "Contact information",
];
const fieldTypes: Array<{
  type: BuilderField["type"];
  label: string;
  icon: string;
}> = [
  { type: "text", label: "Short text", icon: "Aa" },
  { type: "textarea", label: "Long text", icon: "¶" },
  { type: "email", label: "Email", icon: "@" },
  { type: "phone", label: "Phone", icon: "☎" },
  { type: "number", label: "Number", icon: "#" },
  { type: "select", label: "Dropdown", icon: "⌄" },
  { type: "radio", label: "Single choice", icon: "◉" },
  { type: "checkbox", label: "Multiple choice", icon: "☑" },
  { type: "date", label: "Date", icon: "▦" },
];
const templates: Array<{
  id: LandingTemplate;
  name: string;
  description: string;
}> = [
  {
    id: "obsidian",
    name: "Obsidian",
    description: "Dark stage, chrome lines, acid lime",
  },
  {
    id: "pulse",
    name: "Pulse",
    description: "Electric color, bold festival rhythm",
  },
  {
    id: "editorial",
    name: "Editorial",
    description: "Immersive image, refined type",
  },
  {
    id: "poster",
    name: "Poster",
    description: "Centered, expressive, high impact",
  },
  {
    id: "minimal",
    name: "Minimal",
    description: "Quiet, spacious, content first",
  },
];
const fontChoices = [
  "Space Grotesk Variable",
  "Manrope Variable",
  "DM Sans Variable",
  "Plus Jakarta Sans Variable",
  "Playfair Display",
];
const reduced = (
  value: BuilderPageConfig,
  fields: BuilderField[],
): BuilderState => ({
  page: structuredClone(value),
  form: structuredClone(fields),
});

function FieldPreview({
  field,
  selected,
  onSelect,
}: {
  field: BuilderField;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className={`builder-field-preview ${selected ? "is-selected" : ""}`}
      onClick={onSelect}
      aria-pressed={selected}
    >
      <span className="builder-field-preview-head">
        <span>
          {field.label || "Untitled question"}
          {field.required && <i aria-label="Required">*</i>}
        </span>
        {field.identityRole && field.identityRole !== "none" && (
          <small className="builder-identity-badge">
            System · attendee {field.identityRole}
          </small>
        )}
        <small>
          {fieldTypes.find((entry) => entry.type === field.type)?.label}
        </small>
      </span>
      {field.type === "textarea" ? (
        <span className="builder-mock-input builder-mock-area">
          Your answer
        </span>
      ) : field.type === "select" ? (
        <span className="builder-mock-input">
          Choose an option <ChevronDown size={14} />
        </span>
      ) : field.type === "radio" || field.type === "checkbox" ? (
        <span className="builder-mock-options">
          {(field.options.length
            ? field.options
            : ["First option", "Second option"]
          )
            .slice(0, 3)
            .map((option) => (
              <span key={option}>
                <i />
                {option}
              </span>
            ))}
        </span>
      ) : (
        <span className="builder-mock-input">
          {field.type === "email"
            ? "name@example.com"
            : field.type === "date"
              ? "Select a date"
              : field.type === "number"
                ? "0"
                : field.type === "phone"
                  ? "+1 555 000 0000"
                  : "Your answer"}
        </span>
      )}
    </button>
  );
}

export default function EventBuilderWorkspace({
  pageConfig,
  formConfig,
  themeColor,
  event,
  onChange,
  onThemeChange,
  previewHref,
  autosaveStatus,
  onValidationChange,
  onPublish,
  saving = false,
}: Props) {
  const [state, setState] = useState<BuilderState>(() =>
    reduced(pageConfig, formConfig),
  );
  const [past, setPast] = useState<BuilderState[]>([]);
  const [future, setFuture] = useState<BuilderState[]>([]);
  const [mode, setMode] = useState<"page" | "form">("page");
  const [selectedSection, setSelectedSection] = useState(
    pageConfig.sections[0] ?? "",
  );
  const [selectedFieldId, setSelectedFieldId] = useState(
    formConfig[0]?.id ?? "",
  );
  const [device, setDevice] = useState<"desktop" | "tablet" | "mobile">(
    "desktop",
  );
  const [mobilePanel, setMobilePanel] = useState<
    "structure" | "canvas" | "properties"
  >("canvas");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState<
    Record<string, string | string[]>
  >({});
  const prefersReducedMotion = useReducedMotion();
  const template = state.page.template ?? "editorial";
  const currentField =
    state.form.find((field) => field.id === selectedFieldId) ?? state.form[0];
  const validationPreviewValue = currentField
    ? (previewAnswers[currentField.id] ??
      (currentField.type === "checkbox" ? [] : ""))
    : "";
  const validationPreviewError = currentField
    ? validateRegistrationField(currentField, validationPreviewValue)
    : null;
  const validation = useMemo(() => {
    const errors: string[] = [];
    if (!state.page.headline.trim())
      errors.push("Give your event page a hero headline.");
    if (state.page.sections.some((section) => !section.trim()))
      errors.push("Every page section needs a title.");
    if (
      new Set(state.page.sections.map((section) => section.toLowerCase()))
        .size !== state.page.sections.length
    )
      errors.push("Remove duplicate page sections.");
    if (state.form.length < 2)
      errors.push("Add at least two registration fields.");
    const names = state.form.filter((field) => field.identityRole === "name");
    const emails = state.form.filter((field) => field.identityRole === "email");
    const phones = state.form.filter((field) => field.identityRole === "phone");
    if (names.length !== 1)
      errors.push("Assign exactly one field as the attendee name.");
    if (names[0] && !["text", "textarea"].includes(names[0].type))
      errors.push("Attendee name must use a short-text or long-text field.");
    if (names[0] && !names[0].required)
      errors.push("Attendee name is a required system field.");
    if (emails.length !== 1)
      errors.push("Assign exactly one field as the attendee email.");
    if (emails[0] && emails[0].type !== "email")
      errors.push("Attendee email must use the email response type.");
    if (emails[0] && !emails[0].required)
      errors.push("Attendee email is a required system field.");
    if (phones.length > 1)
      errors.push("Assign no more than one field as the attendee phone.");
    if (phones[0] && phones[0].type !== "phone")
      errors.push("Attendee phone must use the phone response type.");
    if (state.form.some((field) => !field.label.trim()))
      errors.push("Every field needs a label.");
    if (
      (["name", "email", "phone"] as const).some(
        (role) =>
          state.form.filter((field) => field.identityRole === role).length > 1,
      )
    )
      errors.push("Assign each attendee identity role to one field only.");
    if (
      state.form.some(
        (field) =>
          ["select", "radio", "checkbox"].includes(field.type) &&
          field.options.length === 0,
      )
    )
      errors.push("Add at least one option to each choice field.");
    if (
      state.form.some(
        (field) =>
          new Set(field.options.map((option) => option.trim().toLowerCase()))
            .size !== field.options.length,
      )
    )
      errors.push("Choice options must not repeat.");
    if (new Set(state.form.map((field) => field.id)).size !== state.form.length)
      errors.push(
        "Question IDs must be unique. Reload the builder to repair this form.",
      );
    for (const field of state.form) {
      const parsed = fieldSchema.safeParse(field);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          if (
            [
              "minLength",
              "maxLength",
              "minValue",
              "maxValue",
              "minDate",
              "maxDate",
              "minSelections",
              "maxSelections",
            ].includes(String(issue.path[0]))
          )
            errors.push(issue.message);
        }
      }
    }
    return [...new Set(errors)];
  }, [state.form, state.page.headline, state.page.sections]);

  useEffect(
    () => onValidationChange(validation),
    [onValidationChange, validation],
  );

  function commit(next: BuilderState, message = "") {
    setPast((items) => [...items.slice(-29), structuredClone(state)]);
    setFuture([]);
    setState(next);
    onChange(next.page, next.form);
    if (message) {
      setNotice(message);
      window.setTimeout(() => setNotice(""), 1600);
    }
  }
  function changePage(patch: Partial<BuilderPageConfig>) {
    commit({ ...state, page: { ...state.page, ...patch } });
  }
  function changeForm(nextForm: BuilderField[]) {
    commit({ ...state, form: nextForm });
  }
  function undo() {
    const previous = past.at(-1);
    if (!previous) return;
    setPast((items) => items.slice(0, -1));
    setFuture((items) => [structuredClone(state), ...items].slice(0, 30));
    setState(previous);
    onChange(previous.page, previous.form);
    setNotice("Last change undone");
  }
  function redo() {
    const next = future[0];
    if (!next) return;
    setFuture((items) => items.slice(1));
    setPast((items) => [...items.slice(-29), structuredClone(state)]);
    setState(next);
    onChange(next.page, next.form);
    setNotice("Change restored");
  }
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z")
        return;
      if (
        event.target instanceof HTMLElement &&
        /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)
      )
        return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });

  function moveItem(from: number, to: number) {
    if (mode === "page") {
      const values = [...state.page.sections];
      if (to < 0 || to >= values.length || from === to) return;
      const [item] = values.splice(from, 1);
      values.splice(to, 0, item);
      changePage({ sections: values });
    } else {
      const values = [...state.form];
      if (to < 0 || to >= values.length || from === to) return;
      const [item] = values.splice(from, 1);
      values.splice(to, 0, item);
      changeForm(values);
    }
    setNotice(mode === "page" ? "Section reordered" : "Question reordered");
  }
  function startDrag(event: DragEvent, index: number) {
    setDragIndex(index);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(index));
  }
  function dropItem(event: DragEvent, index: number) {
    event.preventDefault();
    const from = dragIndex ?? Number(event.dataTransfer.getData("text/plain"));
    moveItem(from, index);
    setDragIndex(null);
  }
  function addSection(section: string) {
    if (state.page.sections.includes(section)) {
      setSelectedSection(section);
      setNotice("Section already on the page");
      return;
    }
    changePage({
      sections: [...state.page.sections, section],
      content: { ...state.page.content, [section]: "" },
    });
    setSelectedSection(section);
    setNotice("Section added");
  }
  function addCustomSection() {
    let name = "New section";
    let counter = 2;
    while (state.page.sections.includes(name))
      name = `New section ${counter++}`;
    addSection(name);
  }
  function addStructuredSection(
    kind: Extract<LandingSectionKind, "gallery" | "video">,
    baseName: string,
  ) {
    let name = baseName;
    let counter = 2;
    while (state.page.sections.includes(name))
      name = `${baseName} ${counter++}`;
    changePage({
      sections: [...state.page.sections, name],
      content: { ...state.page.content, [name]: "" },
      structuredSections: {
        ...state.page.structuredSections,
        [name]: {
          kind,
          items: [],
          alignment: "left",
          background: "default",
          spacing: "comfortable",
          galleryLayout: "masonry",
          visible: true,
        },
      },
    });
    setSelectedSection(name);
    setNotice(
      kind === "gallery" ? "Gallery section added" : "Video section added",
    );
  }
  function addField(type: BuilderField["type"]) {
    const field: BuilderField = {
      id: crypto.randomUUID(),
      label:
        type === "email"
          ? "Email address"
          : (fieldTypes.find((item) => item.type === type)?.label ??
            "Question"),
      type,
      required: type === "email",
      options: ["First option", "Second option"].filter(() =>
        ["select", "radio", "checkbox"].includes(type),
      ),
      identityRole: "none",
    };
    changeForm([...state.form, field]);
    setSelectedFieldId(field.id);
    setNotice(
      `${fieldTypes.find((item) => item.type === type)?.label ?? "Field"} added`,
    );
  }
  function updateField(patch: Partial<BuilderField>) {
    if (!currentField) return;
    changeForm(
      state.form.map((field) =>
        field.id === currentField.id ? { ...field, ...patch } : field,
      ),
    );
  }
  function renameSection(nextName: string) {
    const oldName = selectedSection;
    if (!oldName) return;
    if (
      state.page.sections.some(
        (section) =>
          section !== oldName &&
          section.toLowerCase() === nextName.trim().toLowerCase(),
      )
    )
      return;
    const next = nextName;
    const structuredSections = { ...state.page.structuredSections };
    if (structuredSections[oldName]) {
      structuredSections[next] = structuredSections[oldName];
      delete structuredSections[oldName];
    }
    changePage({
      sections: state.page.sections.map((section) =>
        section === oldName ? next : section,
      ),
      content: Object.fromEntries(
        Object.entries(state.page.content).map(([key, value]) => [
          key === oldName ? next : key,
          value,
        ]),
      ),
      structuredSections,
    });
    setSelectedSection(next);
  }
  function selectDevice(next: "desktop" | "tablet" | "mobile") {
    setDevice(next);
    setNotice(`${next[0].toUpperCase()}${next.slice(1)} preview`);
  }

  const eventPreview: LandingEvent = {
    ...event,
    themeColor,
    pageConfig: state.page,
    formConfig: state.form,
    organization: event.organization,
    tickets: event.tickets.length
      ? event.tickets
      : [
          {
            id: "preview-pass",
            name: "General admission",
            remaining: event.capacity,
          },
        ],
  };
  const sectionIndex = state.page.sections.indexOf(selectedSection);
  const panelClass = (name: "structure" | "canvas" | "properties") =>
    mobilePanel === name ? "builder-mobile-active" : "";

  return (
    <section
      id="event-design"
      className={`event-builder ${expanded ? "ws-builder-expanded" : ""}`}
      aria-label="Landing page and registration form builder"
    >
      <div className="builder-topbar">
        <button
          className="button-secondary"
          type="button"
          aria-pressed={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Exit focused workspace" : "Expand workspace"}
        </button>
        <div
          className="builder-mode-switch"
          role="tablist"
          aria-label="Builder mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "page"}
            className={mode === "page" ? "is-active" : ""}
            onClick={() => setMode("page")}
          >
            Page design
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "form"}
            className={mode === "form" ? "is-active" : ""}
            onClick={() => setMode("form")}
          >
            Registration form <span>{state.form.length}</span>
          </button>
        </div>
        <div className="builder-tools">
          <span
            className={`builder-save-state is-${autosaveStatus}`}
            role="status"
          >
            <i />{" "}
            {autosaveStatus === "saving"
              ? "Saving local draft…"
              : autosaveStatus === "restored"
                ? "Draft restored"
                : "Local draft saved"}
          </span>
          <span className="builder-tool-divider" />
          <button
            type="button"
            className="builder-icon-button"
            onClick={undo}
            disabled={!past.length}
            aria-label="Undo last change"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            className="builder-icon-button"
            onClick={redo}
            disabled={!future.length}
            aria-label="Redo last change"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 size={16} />
          </button>
          {mode === "page" && (
            <div
              className="builder-device-switch"
              role="group"
              aria-label="Preview viewport"
            >
              <button
                type="button"
                onClick={() => selectDevice("desktop")}
                aria-label="Desktop viewport"
                aria-pressed={device === "desktop"}
              >
                <Monitor size={15} />
              </button>
              <button
                type="button"
                onClick={() => selectDevice("tablet")}
                aria-label="Tablet viewport"
                aria-pressed={device === "tablet"}
              >
                <Tablet size={15} />
              </button>
              <button
                type="button"
                onClick={() => selectDevice("mobile")}
                aria-label="Mobile viewport"
                aria-pressed={device === "mobile"}
              >
                <Smartphone size={15} />
              </button>
            </div>
          )}
          {previewHref && (
            <a
              className="builder-visit-preview"
              href={previewHref}
              target="_blank"
              rel="noreferrer"
            >
              <Eye size={14} />
              <span>Open preview</span>
            </a>
          )}
          <button type="submit" className="button-secondary" disabled={saving || validation.length > 0}>
            {saving ? "Saving…" : "Save draft"}
          </button>
          {onPublish && <button type="button" className="button-primary" disabled={saving || validation.length > 0} onClick={onPublish}>Publish</button>}
          {validation.length > 0 && (
            <span className="builder-warning-count" role="status">
              {validation.length} {validation.length === 1 ? "item" : "items"}{" "}
              to fix
            </span>
          )}
        </div>
      </div>
      <div
        className="builder-mobile-tabs"
        role="tablist"
        aria-label="Builder panels"
      >
        {(["structure", "canvas", "properties"] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={mobilePanel === item}
            className={panelClass(item)}
            onClick={() => setMobilePanel(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <div className={`builder-grid builder-mode-${mode}`}>
        <aside
          className={`builder-panel builder-structure ${panelClass("structure")}`}
        >
          {mode === "page" ? (
            <>
              <div className="builder-panel-heading">
                <div>
                  <span className="builder-eyebrow">LAYOUT</span>
                  <h3>On this page</h3>
                </div>
                <span className="builder-count">
                  {state.page.sections.length.toString().padStart(2, "0")}
                </span>
              </div>
              <div className="builder-section-list" aria-label="Page sections">
                <AnimatePresence initial={false}>
                  {state.page.sections.map((section, index) => (
                    <motion.div
                      key={section}
                      className={`builder-section-row ${selectedSection === section ? "is-selected" : ""}`}
                      layout={prefersReducedMotion ? false : "position"}
                      initial={
                        prefersReducedMotion ? false : { opacity: 0, y: 8 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion
                          ? undefined
                          : { opacity: 0, x: -10 }
                      }
                      transition={{
                        duration: prefersReducedMotion ? 0 : 0.22,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      draggable
                      onDragStartCapture={(event) => startDrag(event, index)}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => dropItem(event, index)}
                      onDragEndCapture={() => setDragIndex(null)}
                    >
                      <button
                        type="button"
                        className="builder-section-select"
                        onClick={() => {
                          setSelectedSection(section);
                          setMobilePanel("properties");
                        }}
                        aria-current={
                          selectedSection === section ? "true" : undefined
                        }
                      >
                        <span className="builder-drag-grip" aria-hidden="true">
                          ⠿
                        </span>
                        <span>
                          <small>{String(index + 1).padStart(2, "0")}</small>
                          {section}
                        </span>
                      </button>
                      <span className="builder-row-tools">
                        <button
                          type="button"
                          aria-label={`Move ${section} up`}
                          onClick={() => moveItem(index, index - 1)}
                          disabled={index === 0}
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${section} down`}
                          onClick={() => moveItem(index, index + 1)}
                          disabled={index === state.page.sections.length - 1}
                        >
                          <ArrowDown size={13} />
                        </button>
                      </span>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {!state.page.sections.length && (
                  <p className="builder-empty">
                    Your page is ready for its first section.
                  </p>
                )}
              </div>
              <details className="builder-add-menu">
                <summary>
                  <span>＋</span> Add a section
                </summary>
                <div className="builder-add-options">
                  {sections.map((section) => (
                    <button
                      key={section}
                      type="button"
                      onClick={() => addSection(section)}
                    >
                      {section}
                      <span>
                        {state.page.sections.includes(section)
                          ? "On page"
                          : "+"}
                      </span>
                    </button>
                  ))}
                  <button type="button" onClick={addCustomSection}>
                    Custom text section <span>+</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addStructuredSection("gallery", "Event gallery")
                    }
                  >
                    Image gallery section <span>+</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      addStructuredSection("video", "Promotional video")
                    }
                  >
                    Promotional video section <span>+</span>
                  </button>
                </div>
              </details>
              <div className="builder-sidebar-foot">
                <span>DRAG TO REORDER</span>
                <span>⌘Z TO UNDO</span>
              </div>
            </>
          ) : (
            <>
              <div className="builder-panel-heading">
                <div>
                  <span className="builder-eyebrow">QUESTION LIBRARY</span>
                  <h3>Field types</h3>
                </div>
                <span className="builder-count">09</span>
              </div>
              <p className="builder-panel-copy">
                Choose a field, then refine it in the inspector.
              </p>
              <div className="builder-field-palette">
                {fieldTypes.map((item) => (
                  <button
                    type="button"
                    key={item.type}
                    onClick={() => addField(item.type)}
                  >
                    <span className="builder-palette-icon">{item.icon}</span>
                    <span>{item.label}</span>
                    <span className="builder-add-mark">＋</span>
                  </button>
                ))}
              </div>
              <div className="builder-tip">
                <WandSparkles size={14} />
                <span>
                  Name and email are the attendee essentials. Add one required
                  email field before publishing.
                </span>
              </div>
            </>
          )}
        </aside>

        <section
          className={`builder-panel builder-canvas ${panelClass("canvas")}`}
          aria-label={
            mode === "page" ? "Live event page preview" : "Form layout canvas"
          }
        >
          <div className="builder-canvas-toolbar">
            <div>
              <span className="builder-eyebrow">
                {mode === "page" ? "LIVE CANVAS" : "FORM CANVAS"}
              </span>
              <strong>
                {mode === "page"
                  ? `${device[0].toUpperCase()}${device.slice(1)} preview`
                  : "Attendee registration"}
              </strong>
            </div>
            <span className="builder-canvas-domain">
              eventra.events /{" "}
              {event.name
                ? event.name
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/(^-|-$)/g, "")
                : "your-event"}
            </span>
          </div>
          <div className={`builder-preview-well builder-device-${device}`}>
            {mode === "page" ? (
              <div className="builder-page-frame">
                <EventLandingRenderer
                  event={eventPreview}
                  preview
                  sidePanel={
                    <>
                      <h2>Choose your pass</h2>
                      {eventPreview.tickets.map((ticket) => (
                        <div className="ticket-option" key={ticket.id}>
                          <span>
                            <strong>{ticket.name}</strong>
                            <small>
                              {ticket.remaining ?? ticket.capacity ?? 0}{" "}
                              available · Free
                            </small>
                          </span>
                        </div>
                      ))}
                      <h2 className="registration-panel-title">
                        Save your seat
                      </h2>
                      {state.form.map((field) => (
                        <div
                          className="field builder-preview-field"
                          key={field.id}
                        >
                          <EventRegistrationFields fields={[field]} disabled />
                        </div>
                      ))}
                      <button
                        type="button"
                        className="button-primary builder-preview-disabled"
                        disabled
                      >
                        Complete free registration
                      </button>
                    </>
                  }
                />
              </div>
            ) : (
              <div className="builder-form-canvas">
                <div className="builder-form-intro">
                  <span className="builder-eyebrow">
                    REGISTRATION · {state.form.length} QUESTIONS
                  </span>
                  <h2>{event.name || "Your event"}</h2>
                  <p>
                    Reserve a place. Required questions are marked with an
                    asterisk.
                  </p>
                </div>
                <div className="builder-form-list">
                  {state.form.map((field, index) => (
                    <div
                      key={field.id}
                      draggable
                      onDragStart={(event) => startDrag(event, index)}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => dropItem(event, index)}
                      onDragEnd={() => setDragIndex(null)}
                    >
                      <FieldPreview
                        field={field}
                        selected={currentField?.id === field.id}
                        onSelect={() => {
                          setSelectedFieldId(field.id);
                          setMobilePanel("properties");
                        }}
                      />
                      <div className="builder-form-order-controls">
                        <button
                          type="button"
                          aria-label={`Move ${field.label || "question"} up`}
                          disabled={index === 0}
                          onClick={() => moveItem(index, index - 1)}
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${field.label || "question"} down`}
                          disabled={index === state.form.length - 1}
                          onClick={() => moveItem(index, index + 1)}
                        >
                          <ArrowDown size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {validation.length > 0 && (
                  <div className="builder-validation">
                    <strong>Before publishing</strong>
                    {validation.map((error) => (
                      <p key={error}>{error}</p>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  className="button-primary builder-form-submit"
                  disabled={validation.length > 0}
                >
                  Complete free registration <span>↗</span>
                </button>
              </div>
            )}
          </div>
          <AnimatePresence>
            {notice && (
              <motion.div
                className="builder-toast"
                role="status"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : motionTiming.quick,
                  ease: motionEase.out,
                }}
              >
                <Check size={13} />
                {notice}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <aside
          className={`builder-panel builder-inspector ${panelClass("properties")}`}
        >
          {mode === "page" ? (
            <>
              <div className="builder-panel-heading">
                <div>
                  <span className="builder-eyebrow">DESIGN SYSTEM</span>
                  <h3>Page style</h3>
                </div>
                <LayoutTemplate size={16} />
              </div>
              <div
                className="builder-template-cards"
                role="radiogroup"
                aria-label="Page template"
              >
                {templates.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={template === item.id}
                    className={`builder-template-choice template-thumb-${item.id} ${template === item.id ? "is-selected" : ""}`}
                    onClick={() => changePage({ template: item.id })}
                  >
                    <span className="builder-template-art">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span>
                      <strong>{item.name}</strong>
                      <small>{item.description}</small>
                    </span>
                    <span className="builder-template-check">
                      {template === item.id ? "✓" : ""}
                    </span>
                  </button>
                ))}
              </div>
              <div className="builder-inspector-divider" />
              {sectionIndex >= 0 ? (
                <>
                  <div className="builder-panel-heading">
                    <div>
                      <span className="builder-eyebrow">SELECTED SECTION</span>
                      <h3>Properties</h3>
                    </div>
                    <span className="builder-selection-dot" />
                  </div>
                  <label className="builder-label" htmlFor="section-title">
                    Section title
                  </label>
                  <input
                    id="section-title"
                    className="builder-control"
                    value={selectedSection}
                    onChange={(event) => renameSection(event.target.value)}
                    maxLength={60}
                  />
                  <label className="builder-label" htmlFor="section-copy">
                    Content
                  </label>
                  <textarea
                    id="section-copy"
                    className="builder-control builder-control-area"
                    value={state.page.content[selectedSection] ?? ""}
                    maxLength={5000}
                    onChange={(event) =>
                      changePage({
                        content: {
                          ...state.page.content,
                          [selectedSection]: event.target.value,
                        },
                      })
                    }
                    placeholder="Add detail your guests will remember."
                  />
                  <span className="builder-char-count">
                    {(state.page.content[selectedSection] ?? "").length} / 5000
                  </span>
                  <StructuredSectionEditor
                    key={selectedSection}
                    sectionName={selectedSection}
                    value={state.page.structuredSections?.[selectedSection]}
                    onChange={(value) =>
                      changePage({
                        structuredSections: {
                          ...state.page.structuredSections,
                          [selectedSection]: value,
                        },
                      })
                    }
                  />
                  <div className="builder-inspector-divider" />
                  <label className="builder-label" htmlFor="page-headline">
                    Hero headline
                  </label>
                  <input
                    id="page-headline"
                    className="builder-control"
                    value={state.page.headline}
                    maxLength={140}
                    onChange={(event) =>
                      changePage({ headline: event.target.value })
                    }
                  />
                  <label className="builder-label" htmlFor="page-highlights">
                    Highlights <small>One per line</small>
                  </label>
                  <textarea
                    id="page-highlights"
                    className="builder-control builder-control-area builder-highlights-control"
                    value={state.page.highlights.join("\n")}
                    onChange={(event) =>
                      changePage({
                        highlights: event.target.value
                          .split("\n")
                          .slice(0, 8)
                          .map((value) => value.slice(0, 160)),
                      })
                    }
                    placeholder="Good people, good ideas, one room."
                  />
                  <label className="builder-label" htmlFor="page-accent">
                    Accent color
                  </label>
                  <div className="builder-color-control">
                    <input
                      id="page-accent"
                      type="color"
                      value={themeColor}
                      onChange={(event) => onThemeChange(event.target.value)}
                    />
                    <code>{themeColor.toUpperCase()}</code>
                  </div>
                  <div className="builder-inspector-divider" />
                  <span className="builder-label">Typography</span>
                  <label className="builder-label" htmlFor="heading-font">
                    Heading font
                  </label>
                  <select
                    id="heading-font"
                    className="builder-control"
                    value={state.page.headingFont ?? "Playfair Display"}
                    onChange={(event) =>
                      changePage({ headingFont: event.target.value })
                    }
                  >
                    {fontChoices.map((font) => (
                      <option key={font} value={font}>
                        {font.replace(" Variable", "")}
                      </option>
                    ))}
                  </select>
                  <label className="builder-label" htmlFor="body-font">
                    Body font
                  </label>
                  <select
                    id="body-font"
                    className="builder-control"
                    value={state.page.bodyFont ?? "Manrope Variable"}
                    onChange={(event) =>
                      changePage({ bodyFont: event.target.value })
                    }
                  >
                    {fontChoices.map((font) => (
                      <option key={font} value={font}>
                        {font.replace(" Variable", "")}
                      </option>
                    ))}
                  </select>
                  <div className="builder-font-weight-grid">
                    <div>
                      <label className="builder-label" htmlFor="heading-weight">
                        Heading weight
                      </label>
                      <select
                        id="heading-weight"
                        className="builder-control"
                        value={state.page.headingWeight ?? "500"}
                        onChange={(event) =>
                          changePage({ headingWeight: event.target.value })
                        }
                      >
                        {["400", "500", "600", "700"].map((weight) => (
                          <option key={weight} value={weight}>
                            {weight}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="builder-label" htmlFor="body-weight">
                        Body weight
                      </label>
                      <select
                        id="body-weight"
                        className="builder-control"
                        value={state.page.bodyWeight ?? "400"}
                        onChange={(event) =>
                          changePage({ bodyWeight: event.target.value })
                        }
                      >
                        {["400", "500", "600"].map((weight) => (
                          <option key={weight} value={weight}>
                            {weight}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div
                    className="builder-font-sample"
                    style={{
                      fontFamily: `"${state.page.headingFont ?? "Playfair Display"}", Georgia, serif`,
                      fontWeight: state.page.headingWeight ?? "500",
                    }}
                  >
                    A gathering worth remembering.
                    <small
                      style={{
                        fontFamily: `"${state.page.bodyFont ?? "Manrope Variable"}", Arial, sans-serif`,
                        fontWeight: state.page.bodyWeight ?? "400",
                      }}
                    >
                      Live type preview · Headings and body are chosen
                      independently.
                    </small>
                  </div>
                  <button
                    type="button"
                    className="builder-quiet-action"
                    onClick={() =>
                      changePage({
                        headingFont: "Playfair Display",
                        bodyFont: "Manrope Variable",
                        headingWeight: "500",
                        bodyWeight: "400",
                      })
                    }
                  >
                    Reset typography
                  </button>
                  {sectionIndex >= 0 && (
                    <button
                      type="button"
                      className="builder-remove-action"
                      onClick={() => {
                        const removed = selectedSection;
                        changePage({
                          sections: state.page.sections.filter(
                            (section) => section !== removed,
                          ),
                        });
                        setSelectedSection(
                          state.page.sections.find(
                            (section) => section !== removed,
                          ) ?? "",
                        );
                        setNotice("Section removed");
                      }}
                    >
                      Remove section
                    </button>
                  )}
                </>
              ) : (
                <p className="builder-empty">
                  Select a section to edit its content and layout.
                </p>
              )}
            </>
          ) : (
            <>
              <div className="builder-panel-heading">
                <div>
                  <span className="builder-eyebrow">QUESTION SETTINGS</span>
                  <h3>Properties</h3>
                </div>
                {currentField && (
                  <span className="builder-count">
                    {state.form.indexOf(currentField) + 1}/{state.form.length}
                  </span>
                )}
              </div>
              {currentField ? (
                <>
                  <label className="builder-label" htmlFor="field-label">
                    Question label
                  </label>
                  <input
                    id="field-label"
                    className="builder-control"
                    value={currentField.label}
                    onChange={(event) =>
                      updateField({ label: event.target.value.slice(0, 80) })
                    }
                    maxLength={80}
                    autoComplete="off"
                  />
                  <label className="builder-label" htmlFor="field-type">
                    Response type
                  </label>
                  <select
                    id="field-type"
                    className="builder-control"
                    value={currentField.type}
                    onChange={(event) => {
                      const type = event.target.value as BuilderField["type"];
                      const role =
                        (currentField.identityRole ?? "none") === "name" &&
                        !["text", "textarea"].includes(type)
                          ? "none"
                          : currentField.identityRole === "email" &&
                              type !== "email"
                            ? "none"
                            : currentField.identityRole === "phone" &&
                                type !== "phone"
                              ? "none"
                              : (currentField.identityRole ?? "none");
                      updateField({
                        type,
                        identityRole: role,
                        options: ["select", "radio", "checkbox"].includes(type)
                          ? currentField.options.length
                            ? currentField.options
                            : ["First option", "Second option"]
                          : [],
                        minLength: ["text", "textarea"].includes(type)
                          ? currentField.minLength
                          : undefined,
                        maxLength: ["text", "textarea"].includes(type)
                          ? currentField.maxLength
                          : undefined,
                        minValue:
                          type === "number" ? currentField.minValue : undefined,
                        maxValue:
                          type === "number" ? currentField.maxValue : undefined,
                        minDate:
                          type === "date" ? currentField.minDate : undefined,
                        maxDate:
                          type === "date" ? currentField.maxDate : undefined,
                        minSelections:
                          type === "checkbox"
                            ? currentField.minSelections
                            : undefined,
                        maxSelections:
                          type === "checkbox"
                            ? currentField.maxSelections
                            : undefined,
                      });
                    }}
                  >
                    {fieldTypes.map((item) => (
                      <option key={item.type} value={item.type}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <label className="builder-label" htmlFor="field-role">
                    Attendee identity
                  </label>
                  <select
                    id="field-role"
                    className="builder-control"
                    value={currentField.identityRole ?? "none"}
                    onChange={(event) => {
                      const role = event.target.value as NonNullable<
                        BuilderField["identityRole"]
                      >;
                      updateField({
                        identityRole: role,
                        type:
                          role === "name" &&
                          !["text", "textarea"].includes(currentField.type)
                            ? "text"
                            : role === "email"
                              ? "email"
                              : role === "phone"
                                ? "phone"
                                : currentField.type,
                        required:
                          role === "name" || role === "email"
                            ? true
                            : currentField.required,
                        options:
                          role === "email" || role === "phone"
                            ? []
                            : currentField.options,
                      });
                    }}
                  >
                    <option value="none">Additional response</option>
                    <option value="name">Attendee name</option>
                    <option value="email">Attendee email</option>
                    <option value="phone">Attendee phone</option>
                  </select>
                  <p className="builder-tip">
                    Name and email are required system fields used for attendee
                    identity and confirmation.
                  </p>
                  {["select", "radio", "checkbox"].includes(
                    currentField.type,
                  ) && (
                    <>
                      <label className="builder-label" htmlFor="field-options">
                        Response options <small>One per line</small>
                      </label>
                      <textarea
                        id="field-options"
                        className="builder-control builder-control-area"
                        value={currentField.options.join("\n")}
                        onChange={(event) =>
                          updateField({
                            options: event.target.value
                              .split("\n")
                              .slice(0, 30)
                              .map((value) => value.trim().slice(0, 80))
                              .filter(Boolean),
                          })
                        }
                        placeholder="First option\nSecond option"
                      />
                      <span className="builder-char-count">
                        {currentField.options.length} / 30 options
                      </span>
                    </>
                  )}
                  <div className="builder-inspector-divider" />
                  <h4 className="builder-label">Response rules</h4>
                  {["text", "textarea"].includes(currentField.type) && (
                    <div className="builder-rule-grid">
                      <label
                        className="builder-label"
                        htmlFor="field-min-length"
                      >
                        Minimum characters
                        <input
                          id="field-min-length"
                          className="builder-control"
                          type="number"
                          min={0}
                          max={5000}
                          value={currentField.minLength ?? ""}
                          onChange={(event) =>
                            updateField({
                              minLength:
                                event.target.value === ""
                                  ? undefined
                                  : Number(event.target.value),
                            })
                          }
                        />
                      </label>
                      <label
                        className="builder-label"
                        htmlFor="field-max-length"
                      >
                        Maximum characters
                        <input
                          id="field-max-length"
                          className="builder-control"
                          type="number"
                          min={1}
                          max={5000}
                          value={currentField.maxLength ?? ""}
                          onChange={(event) =>
                            updateField({
                              maxLength:
                                event.target.value === ""
                                  ? undefined
                                  : Number(event.target.value),
                            })
                          }
                        />
                      </label>
                    </div>
                  )}
                  {currentField.type === "number" && (
                    <div className="builder-rule-grid">
                      <label
                        className="builder-label"
                        htmlFor="field-min-value"
                      >
                        Minimum value
                        <input
                          id="field-min-value"
                          className="builder-control"
                          type="number"
                          value={currentField.minValue ?? ""}
                          onChange={(event) =>
                            updateField({
                              minValue:
                                event.target.value === ""
                                  ? undefined
                                  : Number(event.target.value),
                            })
                          }
                        />
                      </label>
                      <label
                        className="builder-label"
                        htmlFor="field-max-value"
                      >
                        Maximum value
                        <input
                          id="field-max-value"
                          className="builder-control"
                          type="number"
                          value={currentField.maxValue ?? ""}
                          onChange={(event) =>
                            updateField({
                              maxValue:
                                event.target.value === ""
                                  ? undefined
                                  : Number(event.target.value),
                            })
                          }
                        />
                      </label>
                    </div>
                  )}
                  {currentField.type === "date" && (
                    <div className="builder-rule-grid">
                      <label className="builder-label" htmlFor="field-min-date">
                        Earliest date
                        <input
                          id="field-min-date"
                          className="builder-control"
                          type="date"
                          value={currentField.minDate ?? ""}
                          onChange={(event) =>
                            updateField({
                              minDate: event.target.value || undefined,
                            })
                          }
                        />
                      </label>
                      <label className="builder-label" htmlFor="field-max-date">
                        Latest date
                        <input
                          id="field-max-date"
                          className="builder-control"
                          type="date"
                          value={currentField.maxDate ?? ""}
                          onChange={(event) =>
                            updateField({
                              maxDate: event.target.value || undefined,
                            })
                          }
                        />
                      </label>
                    </div>
                  )}
                  {currentField.type === "checkbox" && (
                    <div className="builder-rule-grid">
                      <label
                        className="builder-label"
                        htmlFor="field-min-selections"
                      >
                        Minimum selections
                        <input
                          id="field-min-selections"
                          className="builder-control"
                          type="number"
                          min={0}
                          max={30}
                          value={currentField.minSelections ?? ""}
                          onChange={(event) =>
                            updateField({
                              minSelections:
                                event.target.value === ""
                                  ? undefined
                                  : Number(event.target.value),
                            })
                          }
                        />
                      </label>
                      <label
                        className="builder-label"
                        htmlFor="field-max-selections"
                      >
                        Maximum selections
                        <input
                          id="field-max-selections"
                          className="builder-control"
                          type="number"
                          min={1}
                          max={30}
                          value={currentField.maxSelections ?? ""}
                          onChange={(event) =>
                            updateField({
                              maxSelections:
                                event.target.value === ""
                                  ? undefined
                                  : Number(event.target.value),
                            })
                          }
                        />
                      </label>
                    </div>
                  )}
                  <div className="builder-validation-preview">
                    <span className="builder-eyebrow">
                      LIVE VALIDATION PREVIEW
                    </span>
                    <EventRegistrationFields
                      fields={[currentField]}
                      values={{ [currentField.id]: validationPreviewValue }}
                      onValueChange={(id, value) =>
                        setPreviewAnswers((previous) => ({
                          ...previous,
                          [id]: value,
                        }))
                      }
                    />
                    <p
                      className={validationPreviewError ? "error" : "help"}
                      aria-live="polite"
                    >
                      {validationPreviewError ??
                        "This sample answer meets the configured rules."}
                    </p>
                  </div>
                  <label className="builder-required-setting">
                    <input
                      type="checkbox"
                      checked={currentField.required}
                      onChange={(event) =>
                        updateField({ required: event.target.checked })
                      }
                    />
                    <span>
                      <strong>Required field</strong>
                      <small>
                        Attendees need to answer before registering.
                      </small>
                    </span>
                  </label>
                  <div className="builder-inspector-divider" />
                  <div className="builder-field-actions">
                    <button
                      type="button"
                      className="builder-quiet-action"
                      onClick={() => {
                        const copy = {
                          ...currentField,
                          id: crypto.randomUUID(),
                          label: `${currentField.label} (copy)`,
                        };
                        const next = [...state.form];
                        next.splice(
                          state.form.indexOf(currentField) + 1,
                          0,
                          copy,
                        );
                        changeForm(next);
                        setSelectedFieldId(copy.id);
                        setNotice("Question duplicated");
                      }}
                    >
                      <Copy size={14} /> Duplicate
                    </button>
                    <button
                      type="button"
                      className="builder-remove-action"
                      disabled={state.form.length <= 2}
                      onClick={() => {
                        const next = state.form.filter(
                          (field) => field.id !== currentField.id,
                        );
                        changeForm(next);
                        setSelectedFieldId(
                          next[
                            Math.max(0, state.form.indexOf(currentField) - 1)
                          ]?.id ?? "",
                        );
                        setNotice("Question removed");
                      }}
                    >
                      Remove question
                    </button>
                  </div>
                </>
              ) : (
                <p className="builder-empty">
                  Add a question from the field library to get started.
                </p>
              )}
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
