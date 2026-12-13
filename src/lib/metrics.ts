export const signals = [
  "CLS",
  "INP",
  "LCP",
  "FCP",
  "TTFB",
  "runtime",
  "webgl",
  "shader",
  "opening",
  "transition",
  "api",
  "registration",
  "frameMiss",
] as const;
type SignalName = (typeof signals)[number];

// Deliberately omit URLs, stacks, DOM targets, request bodies and identifiers.
const sent = new Set<string>();
export function report(name: SignalName, value = 1) {
  if (
    process.env.NODE_ENV !== "production" ||
    sent.has(name) ||
    !Number.isFinite(value)
  )
    return;
  sent.add(name);
  void fetch("/api/metrics", {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      value: Math.min(120000, Math.round(value * 10000) / 10000),
    }),
  }).catch(() => {});
}
