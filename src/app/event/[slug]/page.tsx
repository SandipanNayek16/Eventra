"use client";
import { FormEvent, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import EventLandingRenderer from "@/components/EventLandingRenderer";
import EventRegistrationFields from "@/components/EventRegistrationFields";
type Field = {
  id: string;
  label: string;
  type: string;
  required: boolean;
  options: string[];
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
};
export default function PublicEvent() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const [event, setEvent] = useState<EventData | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [ticket, setTicket] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [requestKey, setRequestKey] = useState("");
  useEffect(() => {
    fetch(`/api/public/events/${slug}`)
      .then(async (r) => {
        const x = await r.json();
        if (r.ok) {
          setEvent(x.event);
          setTicket(
            x.event.tickets.find(
              (t: EventData["tickets"][number]) => t.remaining > 0,
            )?.id ?? "",
          );
        } else setError(x.error);
      })
      .catch(() => setError("We could not load this event."));
  }, [slug]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!event) return;
    const missing = event.formConfig.find((field) => {
      const value = answers[field.id];
      return (
        field.required &&
        (!value || (Array.isArray(value) ? value.length === 0 : !value.trim()))
      );
    });
    if (missing) {
      setError(`${missing.label} is required.`);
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
    if (!requestKey) setRequestKey(activeRequestKey);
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
      setBusy(false);
      setError(
        "We could not reach the registration service. Please try again.",
      );
      return;
    }
    const x = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      setError(x.error);
      return;
    }
    router.push(`/confirmation/${x.registration.publicId}`);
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
        <div className="confirmation">
          <h1>{error || "Finding your gathering…"}</h1>
          {error && (
            <Link className="button-primary" href="/">
              Back to Eventra
            </Link>
          )}
        </div>
      </main>
    );
  const now = new Date(),
    closed = Boolean(
      event.isClosed ||
      event.eventRemaining < 1 ||
      new Date(event.startsAt) < now ||
      (event.registrationOpens && new Date(event.registrationOpens) > now) ||
      (event.registrationCloses && new Date(event.registrationCloses) < now),
    );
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
                  setRequestKey("");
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
              className="public-form"
              style={{ padding: 0, border: 0 }}
            >
              {event.formConfig.map((field) => (
                <div className="field" key={field.id}>
                  <EventRegistrationFields
                    fields={[field]}
                    values={answers}
                    onValueChange={(id, value) => {
                      setRequestKey("");
                      setAnswers((previous) => ({ ...previous, [id]: value }));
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
