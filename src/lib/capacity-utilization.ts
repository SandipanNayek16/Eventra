export function capacityUtilization(used: number, capacity: number) {
  if (!Number.isFinite(used) || !Number.isFinite(capacity) || used < 0 || capacity < 0)
    return { state: "invalid" as const, label: "Capacity unavailable", percent: 0 };
  if (capacity === 0)
    return { state: used ? "invalid" as const : "unset" as const, label: used ? "Capacity unavailable" : "Capacity not configured", percent: 0 };
  const actual = used / capacity * 100;
  const rounded = Math.round(actual * 10) / 10;
  const label = actual > 0 && rounded === 0 ? "<0.1%" : `${rounded.toLocaleString("en", { maximumFractionDigits: 1 })}%`;
  return { state: "configured" as const, label, percent: Math.min(100, actual) };
}
