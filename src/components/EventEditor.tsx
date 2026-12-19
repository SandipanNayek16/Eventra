"use client";
import LoadingSurface from "@/components/LoadingSurface";
import {
  useWorkspaceOrganization,
  useWorkspacePreferences,
} from "@/components/workspace/preferences";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import UploadProgress from "@/components/UploadProgress";
import { uploadImageFile } from "@/lib/upload-image";
import { useRouter } from "next/navigation";
import { useRouteNavigation } from "@/components/CreativeRouteTransition";
import Link from "@/components/AppLink";
import AppNav from "@/components/AppNav";
import { AnimatePresence, motion } from "motion/react";
import { usePrefersReducedMotion as useReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { motionEase, motionTiming } from "@/lib/motion";
import {
  eventLocalToInstant,
  instantToEventLocal,
  localEventTimeProblem,
  LocalEventTimeError,
  type AmbiguousTimeChoice,
} from "@/lib/event-time";
import { ArrowLeft, Eye, Plus, Save, Trash2 } from "lucide-react";
import EventBuilderWorkspace from "@/components/EventBuilderWorkspace";
import type { LandingEvent } from "@/components/EventLandingRenderer";
import { migrateLegacyFormConfig } from "@/lib/validation";
import type { StructuredLandingSection } from "@/lib/landing-sections";
import { createTemplatePageConfig, eventTemplatePresets } from "@/lib/event-template-presets";
type Field = {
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
type Ticket = { id?: string; name: string; capacity: number; sold?: number };
type DateTimeKey =
  "startsAt" | "endsAt" | "registrationOpens" | "registrationCloses";
type DateTimeChoices = Partial<Record<DateTimeKey, AmbiguousTimeChoice>>;
type Data = {
  revision: number;
  name: string;
  description: string;
  category: string;
  venue: string;
  mode: "In person" | "Online" | "Hybrid";
  organizerName: string;
  organizerEmail: string;
  organizerPhone: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  registrationOpens: string | null;
  registrationCloses: string | null;
  capacity: number;
  bannerUrl: string;
  logoUrl: string;
  themeColor: string;
  pageConfig: {
    template: "editorial" | "poster" | "minimal" | "obsidian" | "pulse";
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
  formConfig: Field[];
  tickets: Ticket[];
};
const sectionsDefault = [
  "About the event",
  "Schedule",
  "Speakers & guests",
  "Sponsors",
  "Venue details",
  "FAQs",
  "Contact information",
];
const sectionCopy: Record<string, string> = {
  "About the event": "Tell people what this event is about and who it is for.",
  Schedule: "Add the moments and timings people should know about.",
  "Speakers & guests": "Introduce the people joining the conversation.",
  Sponsors: "Thank the partners who helped make this gathering happen.",
  "Venue details": "Share where to arrive and what guests need to know.",
  FAQs: "Answer common questions before they come up.",
  "Contact information": "Tell attendees how to reach the event team.",
};
function defaultData(): Data {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const start = new Date(Date.now() + 7 * 864e5);
  start.setHours(18, 0, 0, 0);
  const end = new Date(start);
  end.setHours(21);
  return {
    revision: 1,
    name: "",
    description: "",
    category: "Community",
    venue: "",
    mode: "In person",
    organizerName: "",
    organizerEmail: "",
    organizerPhone: "",
    startsAt: instantToEventLocal(start, timeZone),
    endsAt: instantToEventLocal(end, timeZone),
    timeZone,
    registrationOpens: null,
    registrationCloses: null,
    capacity: 100,
    bannerUrl: "",
    logoUrl: "",
    themeColor: "#b8fc68",
    pageConfig: {
      template: "editorial",
      headline: "A gathering worth remembering.",
      highlights: ["Good people, good ideas, one room."],
      sections: [...sectionsDefault],
      content: { ...sectionCopy },
      headingFont: "Playfair Display",
      bodyFont: "Manrope Variable",
      headingWeight: "500",
      bodyWeight: "400",
    },
    formConfig: [
      {
        id: "full-name",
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
    ],
    tickets: [{ name: "General admission", capacity: 100 }],
  };
}
function toEventPayload(data: Data, choices: DateTimeChoices) {
  return {
    ...data,
    expectedRevision: data.revision,
    startsAt: eventLocalToInstant(
      data.startsAt,
      data.timeZone,
      choices.startsAt,
    ),
    endsAt: eventLocalToInstant(data.endsAt, data.timeZone, choices.endsAt),
    registrationOpens: data.registrationOpens
      ? eventLocalToInstant(
          data.registrationOpens,
          data.timeZone,
          choices.registrationOpens,
        )
      : null,
    registrationCloses: data.registrationCloses
      ? eventLocalToInstant(
          data.registrationCloses,
          data.timeZone,
          choices.registrationCloses,
        )
      : null,
  };
}

function EventDateTimeField({
  id,
  label,
  value,
  timeZone,
  required = false,
  choice,
  onChange,
  onChoiceChange,
}: {
  id: string;
  label: string;
  value: string;
  timeZone: string;
  required?: boolean;
  choice?: AmbiguousTimeChoice;
  onChange: (value: string) => void;
  onChoiceChange: (choice: AmbiguousTimeChoice | undefined) => void;
}) {
  const problem = localEventTimeProblem(value, timeZone);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="datetime-local"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        aria-invalid={problem === "invalid" || problem === "nonexistent"}
      />
      {problem === "ambiguous" ? (
        <div className="field">
          <label htmlFor={`${id}-ambiguity`}>This time occurs twice</label>
          <select
            id={`${id}-ambiguity`}
            value={choice ?? ""}
            onChange={(event) =>
              onChoiceChange(
                (event.target.value || undefined) as
                  AmbiguousTimeChoice | undefined,
              )
            }
            required
          >
            <option value="" disabled>
              Choose which occurrence
            </option>
            <option value="earlier">Earlier occurrence</option>
            <option value="later">Later occurrence</option>
          </select>
        </div>
      ) : problem ? (
        <span className="error" role="alert">
          {problem === "nonexistent"
            ? "This clock time does not exist because daylight saving time starts. Choose another time."
            : "Enter a valid date and time for the selected time zone."}
        </span>
      ) : null}
    </div>
  );
}
export default function EventEditor({
  eventId,
  initialTemplate = "editorial",
}: {
  eventId?: string;
  initialTemplate?: "editorial" | "poster" | "minimal" | "obsidian" | "pulse";
}) {
  const navigate = useRouteNavigation();
  const router = useRouter();
  const draftId = eventId ?? `new:${initialTemplate}`;
  const [d, setD] = useState<Data>(() => {
    const initial = defaultData();
    return {
      ...initial,
      category: eventTemplatePresets[initialTemplate].category,
      themeColor: eventTemplatePresets[initialTemplate].color,
      pageConfig: createTemplatePageConfig(initialTemplate),
    };
  });
  const [loaded, setLoaded] = useState(!eventId);
  const { name: org, id: orgId } = useWorkspaceOrganization();
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const systemReduced = useReducedMotion();
  const workspacePreferences = useWorkspacePreferences();
  const reducedMotion =
    systemReduced || workspacePreferences.motion === "reduced";
  const [uploading, setUploading] = useState<"bannerUrl" | "logoUrl" | null>(
    null,
  );
  const uploadController = useRef<AbortController | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  useEffect(() => () => uploadController.current?.abort(), []);
  const [draftReady, setDraftReady] = useState(false);
  const [builderRevision, setBuilderRevision] = useState(0);
  const [draftStatus, setDraftStatus] = useState<
    "saving" | "saved" | "restored" | "error"
  >("saved");
  const [builderValidation, setBuilderValidation] = useState<string[]>([]);
  const [dateTimeChoices, setDateTimeChoices] = useState<DateTimeChoices>({});
  const [stats, setStats] = useState<{
    registrations: number;
    remaining: number;
  } | null>(null);
  const [eventStatus, setEventStatus] = useState({
    published: false,
    closed: false,
    cancelled: false,
  });
  useEffect(() => {
    if (eventId)
      fetch(`/api/events/${eventId}`)
        .then(async (r) => {
          if (r.status === 401) {
            router.push("/login");
            return;
          }
          const x = await r.json();
          if (!r.ok) {
            setLoadError(x.error ?? "Could not load the event.");
            setLoaded(true);
            return;
          }
          const e = x.event;
          setStats({
            registrations: e._count.registrations,
            remaining: Math.max(0, e.capacity - e._count.registrations),
          });
          setEventStatus({
            published: e.isPublished,
            closed: e.isClosed,
            cancelled: e.isCancelled,
          });
          setD({
            revision: e.revision ?? 1,
            name: e.name,
            description: e.description,
            category: e.category,
            venue: e.venue,
            mode: e.mode,
            organizerName: e.organizerName,
            organizerEmail: e.organizerEmail,
            organizerPhone: e.organizerPhone,
            timeZone: e.timeZone || "UTC",
            startsAt: instantToEventLocal(e.startsAt, e.timeZone || "UTC"),
            endsAt: instantToEventLocal(e.endsAt, e.timeZone || "UTC"),
            registrationOpens:
              instantToEventLocal(e.registrationOpens, e.timeZone || "UTC") ||
              null,
            registrationCloses:
              instantToEventLocal(e.registrationCloses, e.timeZone || "UTC") ||
              null,
            capacity: e.capacity,
            bannerUrl: e.bannerUrl ?? "",
            logoUrl: e.logoUrl ?? "",
            themeColor: e.themeColor,
            pageConfig: {
              ...e.pageConfig,
              template: e.pageConfig.template ?? "editorial",
              content: e.pageConfig.content ?? { ...sectionCopy },
              headingFont: e.pageConfig.headingFont ?? "Playfair Display",
              bodyFont: e.pageConfig.bodyFont ?? "Manrope Variable",
              headingWeight: e.pageConfig.headingWeight ?? "500",
              bodyWeight: e.pageConfig.bodyWeight ?? "400",
            },
            formConfig: migrateLegacyFormConfig(e.formConfig) as Field[],
            tickets: e.tickets,
          });
          setLoaded(true);
        })
        .catch(() => {
          setLoadError("Could not load the event.");
          setLoaded(true);
        });
  }, [eventId, router]);

  useEffect(() => {
    if (!orgId || !loaded || draftReady) return;
    const key = `eventra:builder-draft:v1:${orgId}:${draftId}`;
    try {
      const legacyKey = `eventra:builder-draft:v1:${orgId}:new`;
      const legacy = !eventId && !sessionStorage.getItem(key) ? sessionStorage.getItem(legacyKey) : null;
      const legacyTemplate = legacy ? (JSON.parse(legacy) as { data?: Data }).data?.pageConfig?.template : null;
      const saved = sessionStorage.getItem(key) ?? (legacyTemplate === initialTemplate ? legacy : null);
      if (saved && legacy && legacyTemplate === initialTemplate) {
        sessionStorage.setItem(key, saved);
        sessionStorage.removeItem(legacyKey);
      }
      if (saved) {
        const parsed = JSON.parse(saved) as { savedAt: number; data: Data };
        if (
          Date.now() - parsed.savedAt < 7 * 864e5 &&
          parsed.data &&
          typeof parsed.data.name === "string" &&
          Array.isArray(parsed.data.formConfig) &&
          Array.isArray(parsed.data.pageConfig?.sections)
        ) {
          // Restoring local session data is an external-store hydration step.
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setD({
            ...parsed.data,
            pageConfig: {
              ...parsed.data.pageConfig,
              template: parsed.data.pageConfig.template ?? "editorial",
              headingFont:
                parsed.data.pageConfig.headingFont ?? "Playfair Display",
              bodyFont: parsed.data.pageConfig.bodyFont ?? "Manrope Variable",
              headingWeight: parsed.data.pageConfig.headingWeight ?? "500",
              bodyWeight: parsed.data.pageConfig.bodyWeight ?? "400",
            },
          });
          setDraftStatus("restored");
          setBuilderRevision((revision) => revision + 1);
        } else sessionStorage.removeItem(key);
      }
    } catch {
      sessionStorage.removeItem(key);
    }
    setDraftReady(true);
  }, [orgId, loaded, draftReady, eventId, draftId, initialTemplate]);

  useEffect(() => {
    if (!orgId || !draftReady || !loaded) return;
    const key = `eventra:builder-draft:v1:${orgId}:${draftId}`;
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(
          key,
          JSON.stringify({ savedAt: Date.now(), data: d }),
        );
        setDraftStatus("saved");
      } catch {
        setDraftStatus("error");
        setError(
          "Draft storage is unavailable in this browser. Save your event to keep these changes.",
        );
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [d, orgId, draftReady, loaded, draftId]);
  const set = <K extends keyof Data>(k: K, v: Data[K]) => {
    setDraftStatus("saving");
    setD((prev) => ({ ...prev, [k]: v }));
  };
  const reportBuilderValidation = useCallback(
    (errors: string[]) => setBuilderValidation(errors),
    [],
  );
  async function uploadImage(
    file: File | undefined,
    target: "bannerUrl" | "logoUrl",
  ) {
    if (!file) return;
    setError("");
    setUploading(target);
    setUploadProgress(0);
    const controller = new AbortController();
    uploadController.current = controller;
    try {
      const url = await uploadImageFile(file, setUploadProgress, controller.signal);
      set(target, url);
    } catch (error) {
      if (!controller.signal.aborted)
        setError(error instanceof Error ? error.message : "Image upload failed.");
    } finally {
      if (uploadController.current === controller) {
        uploadController.current = null;
        setUploading(null);
      }
    }
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (builderValidation.length) {
      setError(builderValidation[0]);
      return;
    }
    setError("");
    setBusy(true);
    try {
      const payload = toEventPayload(d, dateTimeChoices);
      const r = await fetch(
        eventId ? `/api/events/${eventId}` : "/api/events",
        {
          method: eventId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const x = await r.json();
      if (!r.ok) {
        setError(x.error);
        return;
      }
      setD((current) => ({ ...current, revision: x.event.revision }));
      if (orgId)
        sessionStorage.removeItem(
          `eventra:builder-draft:v1:${orgId}:${draftId}`,
        );
      navigate(`/events/${x.event.id}`, { refresh: true });
    } catch (caught) {
      setError(
        caught instanceof LocalEventTimeError
          ? caught.message
          : "We could not save your event. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function status(patch: {
    published?: boolean;
    closed?: boolean;
    cancelled?: boolean;
  }) {
    if (!eventId || statusBusy) return;
    if (patch.published === true && builderValidation.length) {
      setError(builderValidation[0]);
      return;
    }
    setError("");
    setStatusMessage("");
    setStatusBusy(true);
    try {
      if (patch.published === true) {
        const payload = toEventPayload(d, dateTimeChoices);
        const draftResponse = await fetch(`/api/events/${eventId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const draftResult = await draftResponse.json();
        if (!draftResponse.ok) {
          setError(
            draftResult.error ?? "Save the latest changes before publishing.",
          );
          return;
        }
        setD((current) => ({
          ...current,
          revision: draftResult.event.revision,
        }));
        if (orgId)
          sessionStorage.removeItem(
            `eventra:builder-draft:v1:${orgId}:${eventId}`,
          );
      }
      const r = await fetch(`/api/events/${eventId}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...patch,
          expectedRevision:
            patch.published === true ? d.revision + 1 : d.revision,
        }),
      });
      const x = await r.json();
      if (!r.ok) {
        setError(x.error);
        return;
      }
      setEventStatus({
        published: x.event.isPublished,
        closed: x.event.isClosed,
        cancelled: x.event.isCancelled,
      });
      setStatusMessage(
        patch.published === true
          ? "Your event is live. Guests can register from its public page."
          : patch.published === false
            ? "Your event has been unpublished."
            : patch.cancelled === true
              ? "Event cancelled. Public registration has been closed."
              : patch.closed === true
                ? "Registration is closed. Existing registrations are preserved."
                : patch.closed === false
                  ? "Registration is open again."
                  : "Event status updated.",
      );
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof LocalEventTimeError
          ? caught.message
          : "We could not update this event. Please try again.",
      );
    } finally {
      setStatusBusy(false);
    }
  }
  return (
    <div className="app-shell">
      <AppNav name={org} />
      <main className="app-wrap">
        <div className="page-head">
          <div>
            <Link href="/dashboard" className="muted">
              <ArrowLeft size={13} /> Back to overview
            </Link>
            <h1 style={{ marginTop: 13 }}>
              {eventId ? "Shape your event." : "Start with the details."}
            </h1>
            <p>Set the scene, shape the page, decide who’s coming.</p>
          </div>
          {eventId && (
            <div className="inline">
              <Link
                className="button-secondary"
                href={`/events/${eventId}/preview`}
                target="_blank"
              >
                <Eye size={14} /> Preview public page
              </Link>
              <button
                className="button-primary"
                type="button"
                disabled={
                  !loaded ||
                  Boolean(loadError) ||
                  eventStatus.cancelled ||
                  statusBusy
                }
                onClick={() => status({ published: !eventStatus.published })}
              >
                {statusBusy
                  ? "Updating…"
                  : eventStatus.published
                    ? "Unpublish event"
                    : "Publish event"}
              </button>
              {!eventStatus.cancelled && (
                <button
                  className="button-danger"
                  type="button"
                  disabled={!loaded || Boolean(loadError) || statusBusy}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Cancel this event and close public registration?",
                      )
                    )
                      status({ cancelled: true });
                  }}
                >
                  Cancel event
                </button>
              )}
              <button
                className="button-secondary"
                type="button"
                disabled={
                  !loaded ||
                  Boolean(loadError) ||
                  statusBusy ||
                  eventStatus.cancelled
                }
                onClick={() => status({ closed: !eventStatus.closed })}
              >
                {eventStatus.closed
                  ? "Reopen registration"
                  : "Close registration"}
              </button>
            </div>
          )}
        </div>
        <AnimatePresence mode="wait">
          {statusMessage && (
            <motion.div
              className="status-notice"
              role="status"
              aria-live="polite"
              initial={reducedMotion ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{
                opacity: reducedMotion ? 1 : 0,
                y: reducedMotion ? 0 : -5,
              }}
              transition={{
                duration: reducedMotion ? 0 : motionTiming.quick,
                ease: motionEase.out,
              }}
            >
              <span className="status-notice-mark" aria-hidden="true">
                ✓
              </span>
              <span>{statusMessage}</span>
              <button
                type="button"
                onClick={() => setStatusMessage("")}
                aria-label="Dismiss update"
              >
                ×
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        {loadError ? (
          <div className="error" role="alert">
            {loadError}
          </div>
        ) : !loaded ? (
          <LoadingSurface kind="editor" />
        ) : (
          <form onSubmit={save}>
            <nav className="ws-editor-nav" aria-label="Event setup steps">
              <a href="#event-essentials">01 Essentials</a>
              <a href="#event-design">02 Page & form design</a>
              <a href="#event-tickets">03 Tickets</a>
              <a href="#event-review">04 Review & save</a>
            </nav>
            <div className="form-layout">
              <div>
                <section className="form-card" id="event-essentials">
                  <h2>01 / The essentials</h2>
                  <div className="field">
                    <label htmlFor="event-name">Event name *</label>
                    <input
                      id="event-name"
                      value={d.name}
                      onChange={(e) => set("name", e.target.value)}
                      required
                      minLength={3}
                      maxLength={120}
                      placeholder="e.g. Night in bloom"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="event-description">
                      Short introduction
                    </label>
                    <textarea
                      id="event-description"
                      value={d.description}
                      onChange={(e) => set("description", e.target.value)}
                      maxLength={5000}
                      placeholder="What makes this gathering worth being part of?"
                    />
                  </div>
                  <div className="input-grid">
                    <div className="field">
                      <label htmlFor="event-category">Category</label>
                      <input
                        id="event-category"
                        value={d.category}
                        onChange={(e) => set("category", e.target.value)}
                        maxLength={60}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="event-mode">Format</label>
                      <select
                        id="event-mode"
                        value={d.mode}
                        onChange={(e) =>
                          set("mode", e.target.value as Data["mode"])
                        }
                      >
                        <option>In person</option>
                        <option>Online</option>
                        <option>Hybrid</option>
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="event-time-zone">Event time zone</label>
                    <input
                      id="event-time-zone"
                      value={d.timeZone}
                      onChange={(e) => {
                        set("timeZone", e.target.value);
                        setDateTimeChoices({});
                      }}
                      maxLength={80}
                      placeholder="Asia/Kolkata"
                      aria-describedby="event-time-zone-help"
                    />
                    <span id="event-time-zone-help" className="help">
                      Use an IANA time zone such as Asia/Kolkata or
                      America/New_York. Changing it keeps the displayed clock
                      times and interprets them in the newly selected zone.
                    </span>
                  </div>
                  <div className="field">
                    <label htmlFor="event-venue">Venue or link</label>
                    <input
                      id="event-venue"
                      value={d.venue}
                      onChange={(e) => set("venue", e.target.value)}
                      maxLength={240}
                      placeholder="Venue name, city, or online link"
                    />
                  </div>
                  <div className="input-grid">
                    <div className="field">
                      <label htmlFor="event-organizer-name">
                        Event organizer
                      </label>
                      <input
                        id="event-organizer-name"
                        value={d.organizerName}
                        maxLength={120}
                        onChange={(e) => set("organizerName", e.target.value)}
                        placeholder="Host or team name"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="event-contact-email">Contact email</label>
                      <input
                        id="event-contact-email"
                        type="email"
                        value={d.organizerEmail}
                        onChange={(e) => set("organizerEmail", e.target.value)}
                        placeholder="events@example.com"
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="event-contact-phone">Contact phone</label>
                    <input
                      id="event-contact-phone"
                      type="tel"
                      maxLength={24}
                      value={d.organizerPhone}
                      onChange={(e) => set("organizerPhone", e.target.value)}
                      placeholder="+91 98765 43210"
                    />
                  </div>
                  <div className="input-grid">
                    <EventDateTimeField
                      id="event-starts"
                      label="Starts *"
                      value={d.startsAt}
                      timeZone={d.timeZone}
                      required
                      choice={dateTimeChoices.startsAt}
                      onChange={(value) => {
                        set("startsAt", value);
                        setDateTimeChoices((choices) => ({
                          ...choices,
                          startsAt: undefined,
                        }));
                      }}
                      onChoiceChange={(choice) =>
                        setDateTimeChoices((choices) => ({
                          ...choices,
                          startsAt: choice,
                        }))
                      }
                    />
                    <EventDateTimeField
                      id="event-ends"
                      label="Ends *"
                      value={d.endsAt}
                      timeZone={d.timeZone}
                      required
                      choice={dateTimeChoices.endsAt}
                      onChange={(value) => {
                        set("endsAt", value);
                        setDateTimeChoices((choices) => ({
                          ...choices,
                          endsAt: undefined,
                        }));
                      }}
                      onChoiceChange={(choice) =>
                        setDateTimeChoices((choices) => ({
                          ...choices,
                          endsAt: choice,
                        }))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="event-banner-url">Event banner URL</label>
                    <input
                      id="event-banner-url"
                      type="text"
                      value={d.bannerUrl}
                      onChange={(e) => set("bannerUrl", e.target.value)}
                      placeholder="https://..."
                    />
                    <input
                      className="upload-input"
                      disabled={!!uploading}
                      aria-label="Upload event banner"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) =>
                        uploadImage(e.target.files?.[0], "bannerUrl")
                      }
                    />
                    <div className="help">
                      JPEG, PNG or WebP. Maximum 4 MB.{" "}
                      {uploading === "bannerUrl" && (
                        <UploadProgress percent={uploadProgress} label="Banner upload progress" />
                      )}
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="event-logo-url">Event logo URL</label>
                    <input
                      id="event-logo-url"
                      type="text"
                      value={d.logoUrl}
                      onChange={(e) => set("logoUrl", e.target.value)}
                      placeholder="https://..."
                    />
                    <input
                      className="upload-input"
                      disabled={!!uploading}
                      aria-label="Upload event logo"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) =>
                        uploadImage(e.target.files?.[0], "logoUrl")
                      }
                    />
                    {uploading === "logoUrl" && (
                      <UploadProgress percent={uploadProgress} label="Logo upload progress" />
                    )}
                    {uploading && <button type="button" className="text-button" onClick={() => uploadController.current?.abort()}>
                      Cancel upload
                    </button>}
                  </div>
                </section>
                <EventBuilderWorkspace
                  key={builderRevision}
                  pageConfig={d.pageConfig}
                  formConfig={d.formConfig}
                  themeColor={d.themeColor}
                  autosaveStatus={draftStatus}
                  saving={busy || statusBusy}
                  onPublish={eventId && !eventStatus.cancelled ? () => void status({ published: true }) : undefined}
                  previewHref={
                    eventId ? `/events/${eventId}/preview` : undefined
                  }
                  onValidationChange={reportBuilderValidation}
                  onThemeChange={(themeColor) => set("themeColor", themeColor)}
                  onChange={(pageConfig, formConfig) => {
                    setDraftStatus("saving");
                    setD((current) => ({ ...current, pageConfig, formConfig }));
                  }}
                  event={
                    {
                      name: d.name,
                      description: d.description,
                      category: d.category,
                      mode: d.mode,
                      venue: d.venue,
                      organizerName: d.organizerName,
                      organizerEmail: d.organizerEmail,
                      organizerPhone: d.organizerPhone,
                      startsAt: d.startsAt,
                      timeZone: d.timeZone,
                      bannerUrl: d.bannerUrl || null,
                      logoUrl: d.logoUrl || null,
                      themeColor: d.themeColor,
                      capacity: d.capacity,
                      registrationsCount: stats?.registrations ?? 0,
                      pageConfig: d.pageConfig,
                      formConfig: d.formConfig,
                      organization: { name: org || "Your organization" },
                      tickets: d.tickets.map((ticket, index) => ({
                        id: ticket.id ?? `ticket-${index}`,
                        name: ticket.name,
                        capacity: ticket.capacity,
                        sold: ticket.sold,
                        remaining: Math.max(
                          0,
                          ticket.capacity - (ticket.sold ?? 0),
                        ),
                      })),
                    } satisfies LandingEvent
                  }
                />{" "}
                <section className="form-card" id="event-tickets">
                  <h2>03 / Free tickets & capacity</h2>
                  <div className="field">
                    <label htmlFor="event-capacity">
                      Event-wide registration limit
                    </label>
                    <input
                      id="event-capacity"
                      type="number"
                      min={1}
                      max={100000}
                      value={d.capacity}
                      onChange={(e) => set("capacity", Number(e.target.value))}
                    />
                  </div>
                  <div className="input-grid">
                    <EventDateTimeField
                      id="registration-opens"
                      label="Registration opens"
                      value={d.registrationOpens ?? ""}
                      timeZone={d.timeZone}
                      choice={dateTimeChoices.registrationOpens}
                      onChange={(value) => {
                        set("registrationOpens", value || null);
                        setDateTimeChoices((choices) => ({
                          ...choices,
                          registrationOpens: undefined,
                        }));
                      }}
                      onChoiceChange={(choice) =>
                        setDateTimeChoices((choices) => ({
                          ...choices,
                          registrationOpens: choice,
                        }))
                      }
                    />
                    <EventDateTimeField
                      id="registration-closes"
                      label="Registration closes"
                      value={d.registrationCloses ?? ""}
                      timeZone={d.timeZone}
                      choice={dateTimeChoices.registrationCloses}
                      onChange={(value) => {
                        set("registrationCloses", value || null);
                        setDateTimeChoices((choices) => ({
                          ...choices,
                          registrationCloses: undefined,
                        }));
                      }}
                      onChoiceChange={(choice) =>
                        setDateTimeChoices((choices) => ({
                          ...choices,
                          registrationCloses: choice,
                        }))
                      }
                    />
                  </div>
                  {d.tickets.map((t, i) => (
                    <div className="input-grid" key={t.id ?? i}>
                      <div className="field">
                        <label htmlFor={`ticket-name-${i}`}>
                          Ticket category
                        </label>
                        <input
                          id={`ticket-name-${i}`}
                          value={t.name}
                          onChange={(e) =>
                            set(
                              "tickets",
                              d.tickets.map((x, n) =>
                                n === i ? { ...x, name: e.target.value } : x,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`ticket-capacity-${i}`}>Quantity</label>
                        <div className="inline">
                          <input
                            id={`ticket-capacity-${i}`}
                            type="number"
                            min={1}
                            value={t.capacity}
                            onChange={(e) =>
                              set(
                                "tickets",
                                d.tickets.map((x, n) =>
                                  n === i
                                    ? { ...x, capacity: Number(e.target.value) }
                                    : x,
                                ),
                              )
                            }
                          />
                          {i > 0 && (
                            <button
                              className="button-danger"
                              type="button"
                              onClick={() =>
                                set(
                                  "tickets",
                                  d.tickets.filter((_, n) => n !== i),
                                )
                              }
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                        {t.sold !== undefined && (
                          <span className="help">
                            {t.sold} already registered
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() =>
                      set("tickets", [
                        ...d.tickets,
                        { name: "New category", capacity: 25 },
                      ])
                    }
                  >
                    <Plus size={14} /> Add ticket category
                  </button>
                </section>
              </div>
              <aside>
                <section className="form-card" id="event-review">
                  <h2>Before you publish</h2>
                  <p className="help">
                    Your event page is public once published. Registration
                    fields are visible to visitors.
                  </p>
                  <div className="divider" />
                  <button
                    type="submit"
                    disabled={
                      busy || statusBusy || builderValidation.length > 0
                    }
                    aria-busy={busy || statusBusy}
                    className="button-primary"
                    style={{ width: "100%" }}
                  >
                    <Save size={14} />
                    {busy
                      ? "Saving…"
                      : statusBusy
                        ? "Publishing…"
                        : "Save event"}
                  </button>
                  {eventId && (
                    <p className="help" style={{ marginTop: 12 }}>
                      Changes are saved as a draft; publish separately when
                      ready.
                    </p>
                  )}
                  {error && (
                    <div className="error" role="alert">
                      {error}
                    </div>
                  )}
                </section>
                {eventId && (
                  <section className="form-card">
                    <h2>Event pulse</h2>
                    {stats && (
                      <div className="metric-grid">
                        <div className="metric-card">
                          <span>REGISTERED</span>
                          <strong>{stats.registrations}</strong>
                        </div>
                        <div className="metric-card">
                          <span>SEATS LEFT</span>
                          <strong>{stats.remaining}</strong>
                        </div>
                      </div>
                    )}
                    <div className="list-simple">
                      {d.tickets.map((ticket) => (
                        <div key={ticket.id ?? ticket.name}>
                          <strong>{ticket.name}</strong>
                          <span>
                            {ticket.sold ?? 0} / {ticket.capacity}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
                {eventId && (
                  <section className="form-card">
                    <h2>Event actions</h2>
                    <p className="help">
                      Events without attendees can be deleted. Events with
                      registrations are kept so attendee records remain
                      available.
                    </p>
                    <button
                      type="button"
                      className="button-danger"
                      onClick={async () => {
                        if (!window.confirm("Delete this event permanently?"))
                          return;
                        const response = await fetch(`/api/events/${eventId}`, {
                          method: "DELETE",
                        });
                        const result = await response.json();
                        if (!response.ok) setError(result.error);
                        else navigate("/dashboard");
                      }}
                    >
                      Delete event
                    </button>
                  </section>
                )}
                {eventId && (
                  <section className="form-card">
                    <h2>Attendee list</h2>
                    <p className="help">
                      Review attendee details, find registrations, or download a
                      CSV.
                    </p>
                    <Link
                      className="button-secondary"
                      href={`/events/${eventId}/participants`}
                    >
                      Manage participants →
                    </Link>
                    <Link
                      className="button-secondary"
                      href={`/events/${eventId}/analytics`}
                      style={{ marginTop: 10 }}
                    >
                      Registration analytics →
                    </Link>
                  </section>
                )}
              </aside>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
