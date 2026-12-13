"use client";
import {report as recordMetric} from "@/lib/metrics";
import LoadingSurface from "@/components/LoadingSurface";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

import { useRouteNavigation } from "@/components/CreativeRouteTransition";
import Link from "@/components/AppLink";
import EventLandingRenderer from "@/components/EventLandingRenderer";
import EventRegistrationFields from "@/components/EventRegistrationFields";
import { validateRegistrationField } from "@/lib/registration-validation";
type Field = {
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
type EventData = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  venue: string;
  mode: string;
  organizerName: string;
  organizerEmail: string;
  organizerPhone: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  bannerUrl: string | null;
  logoUrl: string | null;
  themeColor: string;
  capacity: number;
  registrationsCount: number;
  isClosed: boolean;
  registrationOpens: string | null;
  registrationCloses: string | null;
  pageConfig: {
    headline: string;
    highlights: string[];
    sections: string[];
    content?: Record<string, string>;
  };
  formConfig: Field[];
  organization: { name: string; logoUrl: string | null };
  tickets: Array<{ id: string; name: string; remaining: number }>;
  eventRemaining: number;
  availability: {
    canRegister: boolean;
    reason: string | null;
    remainingSeats: number;
    registrationOpens: string | null;
    registrationCloses: string | null;
  };
};
export default function PublicEvent({initial}:{initial:EventData}) {
  const {slug}=initial;
  const navigate = useRouteNavigation();
  const [event, setEvent] = useState<EventData | null>(initial);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [ticket, setTicket] = useState(initial.tickets.find(t=>t.remaining>0)?.id ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [requestKey, setRequestKey] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return sessionStorage.getItem(`eventra-registration:${slug}`) ?? "";
    } catch {
      return "";
    }
  });
  const recoveryKeyOnLoad = useRef(requestKey);
  const loadEvent = useCallback(async (quiet = false) => {
    try {
      const response = await fetch(`/api/public/events/${slug}`, {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status===404) setEvent(null);
        if (!quiet || response.status===404) setError(data.error ?? "We could not load this event.");
        return;
      }
      setEvent(data.event);
      setTicket((current) =>
        data.event.tickets.some((candidate: EventData["tickets"][number]) => candidate.id === current)
          ? current
          : data.event.tickets.find(
              (candidate: EventData["tickets"][number]) => candidate.remaining > 0,
            )?.id ?? "",
      );
      if (!quiet) setError("");
    } catch {
      if (!quiet) setError("We could not load this event.");
    }
  }, [slug]);
  useEffect(() => {

    const refresh = () => {
      if (document.visibilityState === "visible") void loadEvent(true);
    };
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [loadEvent]);
  useEffect(() => {
    if (!requestKey || requestKey !== recoveryKeyOnLoad.current) return;
    let active = true;
    void fetch(`/api/public/events/${slug}/register`, {
      method: "GET",
      headers: { "Idempotency-Key": requestKey },
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) return;
        const result = await response.json();
        if (active && result.registration?.confirmationToken) {
          try {
            sessionStorage.removeItem(`eventra-registration:${slug}`);
          } catch {
            // Storage can be unavailable in private browsing; server recovery still works.
          }
          navigate(`/confirmation/${result.registration.confirmationToken}`, {replace:true});
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [requestKey, navigate, slug]);
  function clearRequestIdentity() {
    setRequestKey("");
    try {
      sessionStorage.removeItem(`eventra-registration:${slug}`);
    } catch {
      // Storage is optional; the in-memory key still deduplicates this visit.
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!event) return;
    const nextFieldErrors: Record<string, string> = {};
    for (const field of event.formConfig) {
      const fieldError = validateRegistrationField(field, answers[field.id]);
      if (fieldError) nextFieldErrors[field.id] = fieldError;
    }
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) {
      setError(Object.values(nextFieldErrors)[0]);
      return;
    }
    setError("");
    setBusy(true);
    const typedAnswers = Object.fromEntries(
      Object.entries(answers).map(([fieldId, value]) => {
        const field = event.formConfig.find((item) => item.id === fieldId);
        if (
          field?.type === "number" &&
          typeof value === "string" &&
          value.trim()
        )
          return [fieldId, Number(value)];
        return [fieldId, value];
      }),
    );
    const activeRequestKey = requestKey || crypto.randomUUID();
    if (!requestKey) {
      setRequestKey(activeRequestKey);
      try {
        sessionStorage.setItem(`eventra-registration:${slug}`, activeRequestKey);
      } catch {
        // Storage is optional; network retries keep this key in component state.
      }
    }
    let r: Response;
    try {
      r = await fetch(`/api/public/events/${slug}/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": activeRequestKey,
        },
        body: JSON.stringify({ ticketId: ticket, answers: typedAnswers }),
      });
    } catch {
      recordMetric("registration");
      setBusy(false);
      setError(
        "We could not reach the registration service. Please try again.",
      );
      return;
    }
    const x = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      recordMetric("registration");
      if (x.code === "PUBLISHED_FORM_CHANGED" || x.code === "PUBLISHED_EVENT_CHANGED" || x.code === "REGISTRATION_WINDOW_CHANGED") {
        clearRequestIdentity();
        await loadEvent(true);
      }
      if (x.error === "This registration request key was already used.")
        clearRequestIdentity();
      setError(x.error);
      return;
    }
    try {
      sessionStorage.removeItem(`eventra-registration:${slug}`);
    } catch {
      // Confirmation can proceed without browser storage.
    }
    navigate(`/confirmation/${x.registration.confirmationToken}`);
  }
  if (!event)
    return (
      <main className="event-public">
        <nav className="public-nav">
          <Link className="public-logo" href="/">
            eventra<span className="lime">.</span>
          </Link>
          <span>AN EVENT BY EVENTRA</span>
        </nav>
        {!error ? <LoadingSurface kind="event" /> : <div className="confirmation">
          <h1>{error}</h1>
          {error && (
            <Link className="button-primary" href="/">
              Back to Eventra
            </Link>
          )}
        </div>}
      </main>
    );
  const closed = !event.availability.canRegister;
  return (
    <EventLandingRenderer
      event={event}
      registrationClosed={closed}
      sidePanel={
        <>
          <h2>Choose your pass</h2>
          {event.tickets.map((ticketOption) => (
            <label key={ticketOption.id} className="ticket-option">
              <input
                type="radio"
                name="ticket"
                checked={ticket === ticketOption.id}
                disabled={!ticketOption.remaining || closed}
                onChange={() => {
                  clearRequestIdentity();
                  setTicket(ticketOption.id);
                }}
              />
              <span>
                <strong>{ticketOption.name}</strong>
                <small className="muted">
                  {ticketOption.remaining} remaining · Free
                </small>
              </span>
            </label>
          ))}
          <h2 className="registration-panel-title">Save your seat</h2>
          {closed ? (
            <div className="error">Registration is closed for this event.</div>
          ) : (
            <form
              onSubmit={submit}
              className="public-form" aria-busy={busy}
              style={{ padding: 0, border: 0 }}
            >
              {event.formConfig.map((field) => (
                <div className="field" key={field.id}>
                  <EventRegistrationFields
                    fields={[field]}
                    values={answers}
                    errors={fieldErrors}
                    onValueChange={(id, value) => {
                      clearRequestIdentity();
                      setAnswers((previous) => ({ ...previous, [id]: value }));
                      const field = event.formConfig.find((item) => item.id === id);
                      if (field) {
                        const fieldError = validateRegistrationField(field, value);
                        const nextFieldErrors = { ...fieldErrors };
                        if (fieldError) nextFieldErrors[id] = fieldError;
                        else delete nextFieldErrors[id];
                        setFieldErrors(nextFieldErrors);
                        setError(Object.values(nextFieldErrors)[0] ?? "");
                      }
                    }}
                  />
                </div>
              ))}
              {error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}
              <button
                className="button-primary"
                style={{ width: "100%" }}
                disabled={busy || !ticket}
                aria-busy={busy}
              >
                {busy ? "Saving your seat…" : "Complete free registration"}
              </button>
              <p className="help" style={{ textAlign: "center" }}>
                No payment required. Your details stay with the organizer.
              </p>
            </form>
          )}
        </>
      }
    />
  );
}
