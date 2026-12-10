import { afterEach, describe, expect, it, vi } from "vitest";
import { inflateSync } from "node:zlib";
import { PDFDocument } from "pdf-lib";
import { renderRegistrationTicket, ticketQrDataUrl, verificationUrl } from "./ticket";

const confirmationToken = "EV-00000000-0000-4000-8000-000000000000";
const verificationToken = "v".repeat(43);
const presentation = {
  eventName: "Field Notes Assembly",
  eventSlug: "field-notes-assembly",
  publishedRevision: 2,
  startsAt: "2027-05-10T15:00:00.000Z",
  endsAt: "2027-05-10T18:00:00.000Z",
  timeZone: "Asia/Kolkata",
  venue: "North Hall",
  bannerUrl: null,
  organizerName: "North Studio",
  organizerEmail: "host@example.test",
  organizerPhone: "",
  ticketName: "General admission",
};

afterEach(() => vi.unstubAllEnvs());

describe("registration ticket", () => {
  it("encodes an independent opaque verification URL without attendee details", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://eventra.example");
    vi.stubEnv("NODE_ENV", "production");
    const url = verificationUrl(verificationToken);
    expect(url).toBe("https://eventra.example/api/tickets/verify/" + verificationToken);
    expect(url).not.toContain(confirmationToken);
    expect(url).not.toContain("Ada");
    expect(await ticketQrDataUrl(verificationToken)).toMatch(/^data:image\/png;base64,/);
    expect(() => verificationUrl(confirmationToken)).toThrow("token is invalid");
  });

  it("supports loopback URLs in development and an explicit production-only exception", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000/");
    vi.stubEnv("NODE_ENV", "development");
    expect(verificationUrl(verificationToken)).toMatch(/^http:\/\/localhost:3000\//);

    vi.stubEnv("NODE_ENV", "production");
    expect(() => verificationUrl(verificationToken)).toThrow("loopback ticket-test exception");
    vi.stubEnv("EVENTRA_ALLOW_INSECURE_LOCAL_TICKETS", "1");
    expect(verificationUrl(verificationToken)).toMatch(/^http:\/\/localhost:3000\//);
  });

  it("requires HTTPS for external production URLs and rejects noncanonical origins", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://eventra.example");
    expect(() => verificationUrl(verificationToken)).toThrow("must use HTTPS");

    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://eventra.example/events");
    expect(() => verificationUrl(verificationToken)).toThrow("canonical origin");

    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://eventra.example/?next=attacker");
    expect(() => verificationUrl(verificationToken)).toThrow("canonical origin");

    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    expect(() => verificationUrl(verificationToken)).toThrow("not configured");
  });

  it("renders English, Bengali, Hindi, accented and long text into a bounded single-page PDF", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://eventra.example");
    vi.stubEnv("NODE_ENV", "production");
    const longPresentation = {
      ...presentation,
      eventName: "অনেক দীর্ঘ অনুষ্ঠান — Field Notes Assembly · " + "A".repeat(140),
      ticketName: "सामान्य प्रवेश " + "Premium admission ".repeat(8),
      venue: "Café de l'Étoile · কলকাতা · " + "North Hall ".repeat(30),
    };
    const bytes = await renderRegistrationTicket({
      verificationToken,
      reference: "EV-00000000-0000-4000-8000-000000000000",
      fullName: "ঋতুপর্ণা সেন · हिन्दी · José García",
      presentation: longPresentation,
    });
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toContain("অনেক দীর্ঘ অনুষ্ঠান");
    expect(pdf.getSubject()).toContain("ঋতুপর্ণা সেন · हिन्दी · José García");
    expect(Buffer.from(bytes).subarray(0, 4).toString("ascii")).toBe("%PDF");
    expect(pdf.getPages()[0].getWidth()).toBe(720);
    expect(pdf.getPages()[0].getHeight()).toBe(340);
  });

  it("preserves an unsupported attendee glyph in the attached UTF-8 ticket details", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://eventra.example");
    vi.stubEnv("NODE_ENV", "production");
    const originalName = "Ada \uE000 Lovelace";
    const bytes = await renderRegistrationTicket({
      verificationToken,
      reference: "EV-00000000-0000-4000-8000-000000000000",
      fullName: originalName,
      presentation,
    });
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getSubject()).toContain(originalName);
    const raw = Buffer.from(bytes);
    const marker = raw.indexOf(Buffer.from("/Type /EmbeddedFile"));
    const streamStartToken = raw.indexOf(Buffer.from("stream\n"), marker);
    const streamStart = streamStartToken + Buffer.from("stream\n").length;
    const streamEnd = raw.indexOf(Buffer.from("endstream"), streamStart);
    const attachment = inflateSync(raw.subarray(streamStart, streamEnd)).toString("utf8");
    expect(attachment).toContain("Attendee: " + originalName);
  });

  it("marks a cancelled event on the ticket itself", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://eventra.example");
    const bytes = await renderRegistrationTicket({
      verificationToken,
      reference: "EV-00000000-0000-4000-8000-000000000000",
      fullName: "Ada Lovelace",
      presentation,
      isCancelled: true,
    });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
});
