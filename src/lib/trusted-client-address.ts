import { isIP } from "node:net";

export function clientAddress(request: Request) {
  const configured = process.env.TRUSTED_PROXY_IP_HEADER?.toLowerCase();
  if (configured !== "x-real-ip" && configured !== "x-vercel-forwarded-for")
    return null;
  const address = request.headers.get(configured)?.trim();
  if (!address || address.length > 64 || address.includes(",")) return null;
  const normalized = address.toLowerCase().replace(/^\[|\]$/g, "");
  if (isIP(normalized) === 4) return normalized;
  if (isIP(normalized) !== 6) return null;
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice(7);
    if (isIP(mapped) === 4) return mapped;
  }
  try {
    return new URL(`http://[${normalized}]/`).hostname.replace(/^\[|\]$/g, "");
  } catch {
    return null;
  }
}

export function trustedAddressUnavailable(
  request: Request,
  production = process.env.NODE_ENV === "production",
) {
  return production && clientAddress(request) === null;
}
