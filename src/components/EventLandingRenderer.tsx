import Link from "next/link";
import type { ReactNode } from "react";

export type LandingTemplate = "editorial" | "poster" | "minimal";

export type LandingEvent = {
  name: string;
  description: string;
  category: string;
  mode: string;
  venue: string;
  organizerName: string;
  organizerEmail: string;
  organizerPhone: string;
  startsAt: string;
  timeZone?: string;
  bannerUrl: string | null;
  logoUrl: string | null;
  themeColor: string;
  capacity: number;
  registrationsCount: number;
  pageConfig: {
    template?: LandingTemplate;
    headline: string;
    highlights: string[];
    sections: string[];
    content?: Record<string, string>;
    headingFont?: string;
    bodyFont?: string;
    headingWeight?: string;
    bodyWeight?: string;
  };
  formConfig: Array<{
    id: string;
    label: string;
    type: string;
    required: boolean;
    options: string[];
  }>;
  organization: { name: string; logoUrl?: string | null };
  tickets: Array<{
    id: string;
    name: string;
    remaining?: number;
    capacity?: number;
    sold?: number;
  }>;
};

const fmt = (value: string, timeZone = "UTC") =>
  new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(new Date(value));

function sectionBody(event: LandingEvent, section: string) {
  const normalized = section.toLowerCase();
  const content = event.pageConfig.content?.[section];
  if (normalized.includes("contact"))
    return (
      [
        event.organizerName || event.organization.name,
        event.organizerEmail,
        event.organizerPhone,
      ]
        .filter(Boolean)
        .join(" · ") ||
      content ||
      "Contact the event team for more information."
    );
  if (normalized.includes("venue"))
    return (
      [event.venue || "Location details coming soon.", event.mode]
        .filter(Boolean)
        .join(" · ") + (content ? `\n${content}` : "")
    );
  if (normalized.includes("faq"))
    return (
      content ||
      "Questions? Reach out to the event organizer after registering."
    );
  return (
    content ||
    event.pageConfig.highlights.join(" · ") ||
    event.description ||
    "More details coming soon."
  );
}

export default function EventLandingRenderer({
  event,
  sidePanel,
  preview = false,
  registrationClosed = false,
  backHref = "#event-page",
}: {
  event: LandingEvent;
  sidePanel: ReactNode;
  preview?: boolean;
  registrationClosed?: boolean;
  backHref?: string;
}) {
  const template = event.pageConfig.template ?? "editorial";
  const status = registrationClosed
    ? "REGISTRATION CLOSED"
    : "REGISTRATION OPEN";
  const seats = Math.max(0, event.capacity - event.registrationsCount);
  return (
    <main
      className={`event-public landing-template-${template}`}
      data-landing-template={template}
      style={{
        "--display": `\"${event.pageConfig.headingFont ?? "Playfair Display"}\", Georgia, serif`,
        "--ui": `\"${event.pageConfig.bodyFont ?? "Manrope Variable"}\", Arial, sans-serif`,
        "--heading-weight": event.pageConfig.headingWeight ?? "500",
        "--body-weight": event.pageConfig.bodyWeight ?? "400",
      } as React.CSSProperties}
    >
      {preview && (
        <div className="preview-ribbon">
          <span>PRIVATE PREVIEW · ONLY YOUR TEAM CAN SEE THIS</span>
          <Link href={backHref}>Back to editor</Link>
        </div>
      )}
      <nav className="public-nav">
        <Link className="public-logo" href="/">
          eventra<span className="lime">.</span>
        </Link>
        <span className="public-host">
          {event.organization.logoUrl && (
            <span
              className="public-host-logo"
              role="img"
              aria-label={`${event.organization.name} logo`}
              style={{
                backgroundImage: `url("${event.organization.logoUrl}")`,
              }}
            />
          )}
          HOSTED BY {event.organization.name.toUpperCase()}
        </span>
      </nav>
      <header
        id="event-page"
        className="public-hero"
        style={
          {
            backgroundImage: `url("${event.bannerUrl || "https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=2000&q=85"}")`,
            "--event-accent": event.themeColor,
          } as React.CSSProperties
        }
      >
        <div className="public-hero-content">
          <span className="mono">
            {event.category.toUpperCase()} · {event.mode.toUpperCase()}
          </span>
          {event.logoUrl && (
            <span
              className="public-event-logo"
              role="img"
              aria-label={`${event.name} logo`}
              style={{ backgroundImage: `url("${event.logoUrl}")` }}
            />
          )}
          <h1>{event.name || "Your event title"}</h1>
          <p className="landing-headline">{event.pageConfig.headline}</p>
          <p>
            {fmt(event.startsAt, event.timeZone)}
            {event.venue ? ` · ${event.venue}` : ""}
          </p>
          <span
            className="mono landing-status"
            style={{ color: event.themeColor }}
          >
            {registrationClosed ? status : `${seats} SEATS LEFT`}
          </span>
        </div>
      </header>
      <div className="public-body">
        <article className="public-main">
          <span className="mono">
            A GATHERING BY{" "}
            {event.organizerName || event.organization.name.toUpperCase()}
          </span>
          <h2>Be part of it.</h2>
          <p>
            {event.description ||
              "Join us for a thoughtful gathering of people, ideas, and experiences."}
          </p>
          {event.pageConfig.sections.map((section, index) => (
            <section
              className="public-section"
              key={`${section}-${index}`}
              data-section-name={section}
            >
              <span className="mono landing-section-index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2>{section}</h2>
              <p>{sectionBody(event, section)}</p>
            </section>
          ))}
        </article>
        <aside>
          <div className="public-ticket">{sidePanel}</div>
        </aside>
      </div>
      <footer>
        <Link className="public-logo" href="/">
          eventra.
        </Link>
        <span>Experiences start here.</span>
        <Link href="/">Create your own event →</Link>
      </footer>
    </main>
  );
}
