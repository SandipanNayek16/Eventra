import { describe, expect, it } from "vitest";
import { resolvePublishedPresentation } from "./publication";

const legacy = {
  name: "Legacy Conference",
  description: "",
  category: "Community",
  venue: "Hall A",
  mode: "In person",
  organizerName: "Eventra",
  organizerEmail: "events@example.test",
  organizerPhone: "",
  organizationName: "Eventra",
  organizationLogoUrl: null,
  startsAt: "2027-04-12T16:00:00.000Z",
  endsAt: "2027-04-12T18:00:00.000Z",
  timeZone: "Asia/Kolkata",
  registrationOpens: null,
  registrationCloses: null,
  bannerUrl: null,
  logoUrl: null,
  themeColor: "#b8fc68",
  pageConfig: {},
  formConfig: [],
  tickets: [{ id: "ticket-1", name: "General" }],
};

describe("published presentation policy", () => {
  it("accepts a valid stored snapshot", () => {
    expect(resolvePublishedPresentation(legacy, {})).toMatchObject({ ok: true, legacy: false });
  });

  it("supports a missing snapshot only through validated legacy data", () => {
    expect(resolvePublishedPresentation(null, legacy)).toMatchObject({ ok: true, legacy: true });
    expect(resolvePublishedPresentation(undefined, { ...legacy, startsAt: "yesterday" })).toMatchObject({ ok: false, legacy: true });
  });

  it("rejects a malformed present snapshot instead of falling back to live data", () => {
    expect(resolvePublishedPresentation({ ...legacy, startsAt: "yesterday" }, legacy)).toMatchObject({ ok: false, legacy: false });
  });
});
