"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import EventLandingRenderer from "@/components/EventLandingRenderer";
import EventRegistrationFields from "@/components/EventRegistrationFields";
import type { StructuredLandingSection } from "@/lib/landing-sections";
type Preview = {
  id: string;
  name: string;
  description: string;
  category: string;
  venue: string;
  mode: string;
  startsAt: string;
  bannerUrl: string | null;
  logoUrl: string | null;
  themeColor: string;
  capacity: number;
  registrationsCount: number;
  organizerName: string;
  organizerEmail: string;
  organizerPhone: string;
  isPublished: boolean;
  isClosed: boolean;
  isCancelled: boolean;
  pageConfig: {
    template?: "editorial" | "poster" | "minimal" | "obsidian" | "pulse";
    headline: string;
    highlights: string[];
    sections: string[];
    content: Record<string, string>;
    structuredSections?: Record<string, StructuredLandingSection>;
  };
  formConfig: Array<{
    id: string;
    label: string;
    type: string;
    required: boolean;
    options: string[];
  }>;
  organization: { name: string; logoUrl: string | null };
  tickets: Array<{ id: string; name: string; capacity: number; sold: number }>;
};
export default function EventPreview() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [event, setEvent] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch(`/api/events/${id}`)
      .then(async (response) => {
        const result = await response.json();
        if (response.status === 401) {
          router.push("/login");
          return;
        }
        if (!response.ok) setError(result.error);
        else setEvent(result.event);
      })
      .catch(() => setError("Could not load the preview."));
  }, [id, router]);
  if (!event)
    return (
      <main className="event-public">
        <p className="confirmation">
          {error || "Preparing your page preview…"}
        </p>
      </main>
    );
  return (
    <EventLandingRenderer
      event={event}
      preview
      backHref={`/events/${id}`}
      registrationClosed={event.isCancelled || event.isClosed}
      sidePanel={
        <>
          <h2>Choose your pass</h2>
          {event.tickets.map((ticket) => (
            <div className="ticket-option" key={ticket.id}>
              <span>
                <strong>{ticket.name}</strong>
                <small className="muted">
                  {Math.max(0, ticket.capacity - ticket.sold)} remaining · Free
                </small>
              </span>
            </div>
          ))}
          <h2 className="registration-panel-title">Save your seat</h2>
          {event.formConfig.map((field) => (
            <div className="field" key={field.id}>
              <EventRegistrationFields fields={[field]} disabled />
            </div>
          ))}
          <button className="button-primary" disabled>
            Complete free registration
          </button>
        </>
      }
    />
  );
}
