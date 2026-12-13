import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicEvent } from "@/lib/public-event";
import { publicAppUrl } from "@/lib/public-links";
import PublicEvent from "./PublicEvent";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
// Request-scoped deduplication only. Both consumers read the public snapshot.
const published = cache(async (slug: string) => {
  const result = await getPublicEvent(slug);
  if (result.status === 404) notFound();
  if (result.status !== 200) throw new Error("Published event unavailable");
  const event = result.event;
  const title = event.name + " | EVENTRA";
  const description = event.description.slice(0, 180);
  let url: string | undefined, image: string | undefined;
  try {
    url = publicAppUrl("/event/" + slug);
    const banner = event.bannerUrl || "/art/story.webp";
    image = banner.startsWith("/")
      ? publicAppUrl(banner)
      : /^https:\/\//.test(banner)
        ? banner
        : undefined;
  } catch {
    /* Local workspaces may lack a canonical origin. */
  }
  return { event, title, description, url, image };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, description, url, image } = await published(
    (await params).slug,
  );
  const images = image ? [image] : undefined;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function EventPage({ params }: Props) {
  const { event, url, image } = await published((await params).slug);
  const online = event.mode.toLowerCase() === "online";
  const data = {
    "@context": "https://schema.org",
    "@type": "Event",
    url,
    image,
    name: event.name,
    description: event.description,
    startDate: event.startsAt,
    endDate: event.endsAt,
    organizer: { "@type": "Organization", name: event.organization.name },
    eventStatus: "https://schema.org/EventScheduled",
    location: online
      ? { "@type": "VirtualLocation", url }
      : { "@type": "Place", name: event.venue },
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(data).replace(/</g, "\\u003c"),
        }}
      />
      <PublicEvent key={event.id} initial={event} />
    </>
  );
}
