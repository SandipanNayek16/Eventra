import { afterEach, describe, expect, it } from "vitest";
import { clientAddress } from "./trusted-client-address";
import { trustedAddressUnavailable } from "./trusted-client-address";

const originalHeader = process.env.TRUSTED_PROXY_IP_HEADER;
afterEach(() => {
  if (originalHeader === undefined) delete process.env.TRUSTED_PROXY_IP_HEADER;
  else process.env.TRUSTED_PROXY_IP_HEADER = originalHeader;
});

describe("trusted client address", () => {
  it("ignores caller supplied forwarding headers unless a trusted ingress is configured", () => {
    delete process.env.TRUSTED_PROXY_IP_HEADER;
    expect(
      clientAddress(
        new Request("https://eventra.example", {
          headers: { "x-real-ip": "203.0.113.19", "x-forwarded-for": "203.0.113.19" },
        }),
      ),
    ).toBeNull();
  });

  it("normalizes the explicitly trusted address and rejects a forwarded chain", () => {
    process.env.TRUSTED_PROXY_IP_HEADER = "x-real-ip";
    expect(clientAddress(new Request("https://eventra.example", { headers: { "x-real-ip": "203.0.113.19" } }))).toBe("203.0.113.19");
    expect(clientAddress(new Request("https://eventra.example", { headers: { "x-real-ip": "::ffff:203.0.113.19" } }))).toBe("203.0.113.19");
    expect(clientAddress(new Request("https://eventra.example", { headers: { "x-real-ip": "203.0.113.19, 10.0.0.1" } }))).toBeNull();
  });

  it("fails closed in production when the trusted proxy address is unavailable", () => {
    delete process.env.TRUSTED_PROXY_IP_HEADER;
    expect(
      trustedAddressUnavailable(
      new Request("https://eventra.example", {
        headers: { "x-real-ip": "203.0.113.19", "x-forwarded-for": "198.51.100.5" },
      }),
        true,
      ),
    ).toBe(true);
    process.env.TRUSTED_PROXY_IP_HEADER = "x-real-ip";
    expect(
      trustedAddressUnavailable(
        new Request("https://eventra.example", {
          headers: { "x-real-ip": "203.0.113.19" },
        }),
        true,
      ),
    ).toBe(false);
  });
});
