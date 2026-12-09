export type AvailabilityReason =
  | "unpublished"
  | "cancelled"
  | "closed"
  | "not-open"
  | "registration-ended"
  | "event-started"
  | "sold-out"
  | null;

export type RegistrationAvailability = {
  canRegister: boolean;
  reason: AvailabilityReason;
  remainingSeats: number;
  registrationOpens: string | null;
  registrationCloses: string | null;
};

export function registrationAvailability(input: {
  now: Date;
  published: boolean;
  cancelled: boolean;
  manuallyClosed: boolean;
  startsAt: string | Date;
  registrationOpens: Date | null;
  registrationCloses: Date | null;
  eventRemaining: number;
  ticketRemaining: number[];
}): RegistrationAvailability {
  const remainingSeats = Math.max(
    0,
    Math.min(input.eventRemaining, input.ticketRemaining.reduce((sum, n) => sum + Math.max(0, n), 0)),
  );
  let reason: AvailabilityReason = null;
  if (!input.published) reason = "unpublished";
  else if (input.cancelled) reason = "cancelled";
  else if (input.manuallyClosed) reason = "closed";
  else if (input.registrationOpens && input.now < input.registrationOpens)
    reason = "not-open";
  else if (input.registrationCloses && input.now >= input.registrationCloses)
    reason = "registration-ended";
  else if (input.now >= new Date(input.startsAt)) reason = "event-started";
  else if (remainingSeats === 0) reason = "sold-out";
  return {
    canRegister: reason === null,
    reason,
    remainingSeats,
    registrationOpens: input.registrationOpens?.toISOString() ?? null,
    registrationCloses: input.registrationCloses?.toISOString() ?? null,
  };
}
