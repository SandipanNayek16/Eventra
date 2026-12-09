import { afterEach, describe, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { renderRegistrationTicket, ticketQrDataUrl, verificationUrl } from "./ticket";

const publicId = "EV-00000000-0000-4000-8000-000000000000";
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
  it("encodes an opaque verification URL without attendee details", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://eventra.example");
    const url = verificationUrl(publicId);
    expect(url).toBe(`https://eventra.example/api/tickets/verify/${publicId}`);
    expect(url).not.toContain("Ada");
    expect(await ticketQrDataUrl(publicId)).toMatch(/^data:image\/png;base64,/);
  });

  it("generates a readable single-page PDF from immutable presentation data", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://eventra.example");
    const bytes = await renderRegistrationTicket({
      publicId,
      fullName: "Ada Lovelace",
      presentation,
    });
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toContain("Field Notes Assembly");
    expect(Buffer.from(bytes).subarray(0, 4).toString("ascii")).toBe("%PDF");
  });

  it("requires a canonical URL and HTTPS in production", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://eventra.example");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => verificationUrl(publicId)).toThrow("must use HTTPS");
  });
});
