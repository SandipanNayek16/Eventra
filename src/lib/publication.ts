import { z } from "zod";
import { mediaUrl } from "@/lib/validation";
import { landingPageMediaUrls } from "@/lib/landing-sections";

export const publishedPresentationSchema = z.object({
  name: z.string(),
  description: z.string(),
  category: z.string(),
  venue: z.string(),
  mode: z.string(),
  organizerName: z.string(),
  organizerEmail: z.string(),
  organizerPhone: z.string(),
  organizationName: z.string(),
  organizationLogoUrl: z.string().nullable(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  timeZone: z.string(),
  registrationOpens: z.string().datetime().nullable(),
  registrationCloses: z.string().datetime().nullable(),
  bannerUrl: z.string().nullable(),
  logoUrl: z.string().nullable(),
  themeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  pageConfig: z.unknown(),
  formConfig: z.unknown(),
  tickets: z.array(z.object({ id: z.string(), name: z.string() })),
});

export type PublishedPresentation = z.infer<typeof publishedPresentationSchema>;

/**
 * A missing snapshot is supported only for events published before snapshots
 * were introduced. A present but invalid snapshot is always rejected.
 */
export function resolvePublishedPresentation(
  snapshot: unknown,
  legacyPresentation: unknown,
) {
  if (snapshot === null || snapshot === undefined) {
    const legacy = publishedPresentationSchema.safeParse(legacyPresentation);
    return legacy.success
      ? { ok: true as const, data: legacy.data, legacy: true as const }
      : { ok: false as const, legacy: true as const };
  }
  const parsed = publishedPresentationSchema.safeParse(snapshot);
  return parsed.success
    ? { ok: true as const, data: parsed.data, legacy: false as const }
    : { ok: false as const, legacy: false as const };
}

const mediaRefsSchema = z.array(mediaUrl).max(100);
export function publishedMediaReferences(presentation: unknown) {
  const parsed = publishedPresentationSchema.safeParse(presentation);
  if (!parsed.success) return [];
  const sectionMedia = landingPageMediaUrls(parsed.data.pageConfig)
    .filter((value) => mediaUrl.safeParse(value).success);
  const candidates = [
    parsed.data.bannerUrl,
    parsed.data.logoUrl,
    parsed.data.organizationLogoUrl,
    ...sectionMedia,
  ].filter((value): value is string => typeof value === "string");
  return mediaRefsSchema.parse([...new Set(candidates)]);
}

export const registrationPresentationSchema = z.object({
  eventName: z.string().min(1).max(120),
  eventSlug: z.string().min(1).max(180),
  publishedRevision: z.number().int().min(1),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  timeZone: z.string().min(1).max(80),
  venue: z.string().max(240),
  bannerUrl: z.string().nullable(),
  organizerName: z.string().max(120),
  organizerEmail: z.string().max(320),
  organizerPhone: z.string().max(24),
  ticketName: z.string().min(1).max(80),
});

export type RegistrationPresentation = z.infer<
  typeof registrationPresentationSchema
>;

/**
 * A null snapshot is the only legacy case. Its fallback must be derived from
 * the event's published snapshot, never from mutable draft fields.
 */
export function resolveRegistrationPresentation(
  snapshot: unknown,
  legacyPublishedPresentation: unknown,
) {
  const legacy = snapshot === null || snapshot === undefined;
  const parsed = registrationPresentationSchema.safeParse(
    legacy ? legacyPublishedPresentation : snapshot,
  );
  return parsed.success
    ? { ok: true as const, data: parsed.data, legacy }
    : { ok: false as const, legacy };
}

export function createRegistrationPresentation(
  value: unknown,
  eventSlug: string,
  ticketId: string,
  publishedRevision: number,
): RegistrationPresentation | null {
  const parsed = publishedPresentationSchema.safeParse(value);
  if (!parsed.success) return null;
  const ticket = parsed.data.tickets.find((item) => item.id === ticketId);
  if (!ticket) return null;
  const result = registrationPresentationSchema.safeParse({
    eventName: parsed.data.name,
    eventSlug,
    publishedRevision,
    startsAt: parsed.data.startsAt,
    endsAt: parsed.data.endsAt,
    timeZone: parsed.data.timeZone,
    venue: parsed.data.venue,
    bannerUrl: parsed.data.bannerUrl,
    organizerName: parsed.data.organizerName,
    organizerEmail: parsed.data.organizerEmail,
    organizerPhone: parsed.data.organizerPhone,
    ticketName: ticket.name,
  });
  return result.success ? result.data : null;
}
