import { Temporal } from "@js-temporal/polyfill";

export type AmbiguousTimeChoice = "earlier" | "later";
export type LocalTimeProblem = "ambiguous" | "nonexistent" | "invalid";

export class LocalEventTimeError extends Error {
  constructor(
    readonly problem: LocalTimeProblem,
    readonly value: string,
    readonly timeZone: string,
  ) {
    const message =
      problem === "ambiguous"
        ? `Choose whether ${value.replace("T", " ")} in ${timeZone} means the earlier or later time.`
        : problem === "nonexistent"
          ? `${value.replace("T", " ")} does not exist in ${timeZone} because the clock moves forward. Choose another time.`
          : `Enter a valid date and time for ${timeZone}.`;
    super(message);
    this.name = "LocalEventTimeError";
  }
}

function localMatches(
  zoned: Temporal.ZonedDateTime,
  local: Temporal.PlainDateTime,
) {
  return zoned.toPlainDateTime().equals(local);
}

export function localEventTimeProblem(
  value: string,
  timeZone: string,
): LocalTimeProblem | null {
  if (!value) return null;
  try {
    const local = Temporal.PlainDateTime.from(value);
    const earlier = local.toZonedDateTime(timeZone, {
      disambiguation: "earlier",
    });
    const later = local.toZonedDateTime(timeZone, { disambiguation: "later" });
    const earlierMatches = localMatches(earlier, local);
    const laterMatches = localMatches(later, local);
    if (!earlierMatches && !laterMatches) return "nonexistent";
    if (
      earlierMatches &&
      laterMatches &&
      earlier.epochNanoseconds !== later.epochNanoseconds
    )
      return "ambiguous";
    return null;
  } catch {
    return "invalid";
  }
}

export function eventLocalToInstant(
  value: string,
  timeZone: string,
  choice?: AmbiguousTimeChoice,
) {
  if (!value) throw new LocalEventTimeError("invalid", value, timeZone);
  let local: Temporal.PlainDateTime;
  try {
    local = Temporal.PlainDateTime.from(value);
    const earlier = local.toZonedDateTime(timeZone, {
      disambiguation: "earlier",
    });
    const later = local.toZonedDateTime(timeZone, { disambiguation: "later" });
    const earlierMatches = localMatches(earlier, local);
    const laterMatches = localMatches(later, local);
    if (!earlierMatches && !laterMatches)
      throw new LocalEventTimeError("nonexistent", value, timeZone);
    if (
      earlierMatches &&
      laterMatches &&
      earlier.epochNanoseconds !== later.epochNanoseconds
    ) {
      if (!choice)
        throw new LocalEventTimeError("ambiguous", value, timeZone);
      return (choice === "earlier" ? earlier : later)
        .toInstant()
        .toString({ smallestUnit: "millisecond" });
    }
    return earlier.toInstant().toString({ smallestUnit: "millisecond" });
  } catch (error) {
    if (error instanceof LocalEventTimeError) throw error;
    throw new LocalEventTimeError("invalid", value, timeZone);
  }
}

export function instantToEventLocal(value: string | Date | null | undefined, timeZone: string) {
  if (!value) return "";
  try {
    const instant = Temporal.Instant.from(
      value instanceof Date ? value.toISOString() : value,
    );
    return instant
      .toZonedDateTimeISO(timeZone)
      .toPlainDateTime()
      .toString({ smallestUnit: "minute" });
  } catch {
    throw new LocalEventTimeError("invalid", String(value), timeZone);
  }
}
