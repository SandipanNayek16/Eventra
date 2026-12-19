import "@fontsource-variable/manrope/wght.css";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "./event-entry.css";
import "./event-templates.css";
import Link from "@/components/AppLink";
import Image from "next/image";
import type { ReactNode } from "react";
import type { StructuredLandingSection } from "@/lib/landing-sections";
import { parseVideoUrl, structuredSectionSchema } from "@/lib/landing-sections";
import EventGallery from "@/components/EventGallery";
import VideoEmbed from "@/components/VideoEmbed";
import { eventTemplatePresets } from "@/lib/event-template-presets";

export type LandingTemplate =
  "editorial" | "poster" | "minimal" | "obsidian" | "pulse";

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
    structuredSections?: Record<string, StructuredLandingSection>;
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

function HeroArtwork({ template, banner, startsAt, timeZone }: {
  template: LandingTemplate;
  banner: string | null;
  startsAt: string;
  timeZone?: string;
}) {
  const image = safeImage(banner ?? undefined);
  const defaultImage = eventTemplatePresets[template].banner;
  if (template === "obsidian" || template === "pulse") {
    return <div className={`template-hero-art ${template}-art`} aria-hidden="true"
      style={image || defaultImage ? { backgroundImage: `url("${image ?? defaultImage}")` } : undefined}>
      {template === "obsidian" ? <span>EVENT / OVERVIEW</span> :
        <svg viewBox="0 0 320 90" preserveAspectRatio="none" focusable="false">
          <path d={Array.from({ length: 161 }, (_, i) => {
            const x = i * 2;
            const y = 45 + Math.sin(i * .38) * Math.sin(i * .06) * 32;
            return `${i ? "L" : "M"}${x},${y.toFixed(2)}`;
          }).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>}
    </div>;
  }
  if (template === "editorial") {
    return <div className="template-hero-art editorial-art" aria-hidden="true"
      style={{ backgroundImage: `url("${image ?? defaultImage}")` }}>
      <span>EVENT JOURNAL</span>
    </div>;
  }
  if (template === "poster") {
    return <div className={`template-hero-art poster-art${image ? " has-banner" : ""}`} aria-hidden="true"
      style={image ? { backgroundImage: `url("${image}")` } : undefined}>
      {!image && <svg viewBox="0 0 320 360" preserveAspectRatio="xMidYMid slice" focusable="false">
        <g fill="none" stroke="currentColor" strokeWidth="2">
          {Array.from({ length: 15 }, (_, index) =>
            <ellipse key={index} cx="170" cy="180" rx={22 + index * 10}
              ry={12 + index * 11} transform={`rotate(-32 170 180)`} />)}
        </g>
        <g stroke="currentColor" strokeWidth="1.5" opacity=".8">
          {Array.from({ length: 36 }, (_, index) => {
            const angle = index * Math.PI / 18;
            return <line key={index} x1={(170 + Math.cos(angle) * 150).toFixed(2)} y1={(180 + Math.sin(angle) * 150).toFixed(2)}
              x2={(170 + Math.cos(angle) * (index % 3 === 0 ? 174 : 160)).toFixed(2)}
              y2={(180 + Math.sin(angle) * (index % 3 === 0 ? 174 : 160)).toFixed(2)} />;
          })}
        </g>
        <circle cx="170" cy="180" r="12" fill="currentColor" />
      </svg>}
    </div>;
  }
  if (template === "minimal") {
    const date = new Date(startsAt);
    const parts = new Intl.DateTimeFormat("en", {
      day: "2-digit", month: "short", year: "numeric", timeZone: timeZone ?? "UTC",
    }).formatToParts(date);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value;
    return <div className="template-hero-art minimal-art" aria-hidden="true">
      {image ? <div className="minimal-banner" style={{ backgroundImage: `url("${image}")` }} /> :
        <><span className="minimal-date-label">EVENT DATE</span><span className="minimal-date-day">{part("day")}</span>
          <span className="minimal-date-month">{part("month")} / {part("year")}</span></>}
    </div>;
  }
  return null;
}

function safeLink(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

function safeImage(value?: string) {
  if (!value) return null;
  if (
    /^\/api\/(?:media\/[a-z0-9]{25}|uploads\/[a-z0-9]{20,32}\/[0-9a-f-]{36}\.(?:jpg|png|webp))$/.test(
      value,
    )
  )
    return value;
  return safeLink(value);
}

function StructuredSectionContent({
  section,
}: {
  section: StructuredLandingSection;
}) {
  if (section.kind === "schedule")
    return (
      <div className="landing-structured-items landing-schedule-items">
        {section.items.map((item) => (
          <article className="landing-schedule-item" key={item.id}>
            <span className="mono">
              {[item.startTime, item.endTime].filter(Boolean).join(" — ")}
            </span>
            <div>
              <h3>{item.title || "Session"}</h3>
              <p>{[item.speaker, item.stage].filter(Boolean).join(" · ")}</p>
              {item.description && <p>{item.description}</p>}
            </div>
          </article>
        ))}
      </div>
    );
  if (section.kind === "speakers")
    return (
      <div className="landing-structured-items landing-people-grid">
        {section.items.map((item) => (
          <article className="landing-person-card" key={item.id}>
            {safeImage(item.imageUrl) && (
              <Image
                unoptimized
                loading="lazy"
                width={960}
                height={640}
                src={safeImage(item.imageUrl)!}
                alt={`${item.name || "Speaker"} portrait`}
              />
            )}
            <div>
              <h3>{item.name || "Speaker"}</h3>
              <p>
                {[item.designation, item.organization]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {item.biography && <p>{item.biography}</p>}
              {safeLink(item.socialUrl) && (
                <a
                  href={safeLink(item.socialUrl)!}
                  target="_blank"
                  rel="noreferrer"
                >
                  Profile ↗
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    );
  if (section.kind === "sponsors")
    return (
      <div className="landing-structured-items landing-sponsor-grid">
        {section.items.map((item) => (
          <article className="landing-sponsor-card" key={item.id}>
            {safeImage(item.logoUrl) && (
              <Image
                unoptimized
                loading="lazy"
                width={640}
                height={360}
                src={safeImage(item.logoUrl)!}
                alt={`${item.name || "Sponsor"} logo`}
              />
            )}
            <h3>{item.name || "Sponsor"}</h3>
            {item.tier && <span className="mono">{item.tier}</span>}
            {safeLink(item.website) && (
              <a
                href={safeLink(item.website)!}
                target="_blank"
                rel="noreferrer"
              >
                Visit ↗
              </a>
            )}
          </article>
        ))}
      </div>
    );
  if (section.kind === "faqs")
    return (
      <div className="landing-structured-items landing-faq-list">
        {section.items.map((item) => (
          <details key={item.id}>
            <summary>{item.question || "Question"}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
    );
  if (section.kind === "highlights")
    return (
      <div className="landing-structured-items landing-highlight-grid">
        {section.items.map((item) => (
          <article key={item.id}>
            {safeImage(item.imageUrl) && (
              <Image
                unoptimized
                loading="lazy"
                width={960}
                height={640}
                src={safeImage(item.imageUrl)!}
                alt=""
              />
            )}
            {item.title && <h3>{item.title}</h3>}
            {item.description && <p>{item.description}</p>}
          </article>
        ))}
      </div>
    );
  if (section.kind === "venue")
    return (
      <div className="landing-structured-items landing-venue-list">
        {section.items.map((item) => (
          <article key={item.id}>
            {safeImage(item.imageUrl) && (
              <Image
                unoptimized
                loading="lazy"
                width={960}
                height={640}
                src={safeImage(item.imageUrl)!}
                alt={`${item.name || "Venue"}`}
              />
            )}
            <h3>{item.name || "Venue"}</h3>
            {item.address && <p>{item.address}</p>}
            {item.instructions && <p>{item.instructions}</p>}
            {safeLink(item.mapUrl) && (
              <a href={safeLink(item.mapUrl)!} target="_blank" rel="noreferrer">
                Open map ↗
              </a>
            )}
          </article>
        ))}
      </div>
    );
  if (section.kind === "gallery")
    return (
      <EventGallery
        images={section.items.map((item) => ({
          id: item.id,
          imageUrl: safeImage(item.imageUrl) ?? undefined,
          altText: item.altText,
          caption: item.caption,
        }))}
        layout={section.galleryLayout}
      />
    );
  if (section.kind === "video") {
    const item = section.items[0];
    if (!item?.videoUrl || !parseVideoUrl(item.videoUrl))
      return (
        <p className="event-video-unavailable">
          The event team has not added a video yet.
        </p>
      );
    return (
      <div className="event-video-section">
        <VideoEmbed
          videoUrl={item.videoUrl}
          title={item.caption || "Promotional video"}
          thumbnailUrl={safeImage(item.imageUrl) ?? undefined}
        />
        {item.caption && <p className="event-video-caption">{item.caption}</p>}
      </div>
    );
  }
  return (
    <div className="landing-structured-items landing-contact-list">
      {section.items.map((item) => (
        <article key={item.id}>
          <h3>{item.name || "Event team"}</h3>
          {item.email && <a href={`mailto:${item.email}`}>{item.email}</a>}
          {item.phone && (
            <a href={`tel:${item.phone.replace(/[^+\d]/g, "")}`}>
              {item.phone}
            </a>
          )}
          {safeLink(item.website) && (
            <a href={safeLink(item.website)!} target="_blank" rel="noreferrer">
              Website ↗
            </a>
          )}
        </article>
      ))}
    </div>
  );
}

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
  const preset = eventTemplatePresets[template];
  const matchesCategory = event.category.trim().toLowerCase() === preset.category.toLowerCase();
  const status = registrationClosed
    ? "REGISTRATION CLOSED"
    : "REGISTRATION OPEN";
  const seats = Math.max(0, event.capacity - event.registrationsCount);
  return (
    <main
      className={`event-public landing-template-${template}`}
      data-landing-template={template}
      style={
        {
          "--display": `\"${event.pageConfig.headingFont ?? "Playfair Display"}\", Georgia, serif`,
          "--ui": `\"${event.pageConfig.bodyFont ?? "Manrope Variable"}\", Arial, sans-serif`,
          "--heading-weight": event.pageConfig.headingWeight ?? "500",
          "--body-weight": event.pageConfig.bodyWeight ?? "400",
        } as React.CSSProperties
      }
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
        data-event-transition-image
        style={
          {
            "--event-accent": event.themeColor,
          } as React.CSSProperties
        }
      >
        <HeroArtwork template={template} banner={event.bannerUrl} startsAt={event.startsAt} timeZone={event.timeZone} />
        <div className="public-hero-content">
          <span className="mono">
            {matchesCategory ? preset.editionLabel.toUpperCase() : event.category.toUpperCase()} · {event.mode.toUpperCase()}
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
          <div className="landing-hero-actions">
            {!registrationClosed && <a href="#event-registration">Registration <span aria-hidden="true">↗</span></a>}
            <a href="#event-details">Explore details <span aria-hidden="true">↓</span></a>
          </div>
        </div>
      </header>
      <div className="public-body">
        <article className="public-main" id="event-details">
          <span className="mono">
            A GATHERING BY{" "}
            {event.organizerName || event.organization.name.toUpperCase()}
          </span>
          <h2>{event.pageConfig.template && matchesCategory ? preset.introduction : "About the event"}</h2>
          <p>
            {event.description ||
              "Join us for a thoughtful gathering of people, ideas, and experiences."}
          </p>
          {event.pageConfig.sections.map((section, index) =>
            (() => {
              const parsedSection = structuredSectionSchema.safeParse(
                event.pageConfig.structuredSections?.[section],
              );
              const structured = parsedSection.success
                ? parsedSection.data
                : null;
              if (structured && !structured.visible) return null;
              if (!preview && structured && !structured.items.length && !event.pageConfig.content?.[section]?.trim()) return null;
              return (
                <section
                  className={`public-section${structured ? ` landing-align-${structured.alignment} landing-bg-${structured.background} landing-space-${structured.spacing}` : ""}`}
                  key={`${section}-${index}`}
                  data-section-name={section}
                >
                  <span className="mono landing-section-index">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h2>{section}</h2>
                  {structured?.items.length ? (
                    <StructuredSectionContent section={structured} />
                  ) : (
                    <p>{sectionBody(event, section)}</p>
                  )}
                </section>
              );
            })(),
          )}
        </article>
        <aside id="event-registration" aria-label="Event registration">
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
