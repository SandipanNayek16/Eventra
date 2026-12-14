"use client";
import { useEffect, useRef, useState } from "react";
import Link from "@/components/AppLink";
type CalendarEvent = {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  isCancelled: boolean;
};
const dayKey = (value: Date, zone?: string) =>
  new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(zone ? { timeZone: zone } : {}),
  }).format(value);
export default function EventCalendar() {
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [selected, setSelected] = useState(() => dayKey(new Date()));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [agenda, setAgenda] = useState(false);
  const [week, setWeek] = useState(false);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<CalendarEvent | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => setLoading(true), 0);
    const from = new Date(
      month.getFullYear(),
      month.getMonth(),
      1 - month.getDay() - 1,
    ).toISOString();
    const to = new Date(
      month.getFullYear(),
      month.getMonth(),
      1 - month.getDay() + 43,
    ).toISOString();
    void fetch(
      `/api/workspace/events?limit=100&page=${page}&from=${from}&to=${to}`,
      { signal: controller.signal },
    )
      .then(async (response) => {
        if (!response.ok) throw new Error("Calendar unavailable.");
        return response.json();
      })
      .then((data) => {
        setEvents(data.events);
        setPages(data.pages);
        setError("");
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [month, page]);
  const onDay = (event: CalendarEvent, key: string) =>
    dayKey(new Date(event.startsAt), event.timeZone) <= key &&
    dayKey(new Date(event.endsAt), event.timeZone) >= key;
  const days = Array.from(
    { length: 42 },
    (_, index) =>
      new Date(
        month.getFullYear(),
        month.getMonth(),
        index - month.getDay() + 1,
      ),
  );
  const visible = agenda
    ? events.filter(
        (event) =>
          onDay(event, dayKey(month)) ||
          dayKey(new Date(event.startsAt), event.timeZone).slice(0, 7) ===
            dayKey(month).slice(0, 7),
      )
    : events.filter((event) => onDay(event, selected));
  const selectedIndex = days.findIndex((day) => dayKey(day) === selected);
  const visibleDays = week
    ? days.slice(
        Math.max(0, Math.floor(selectedIndex / 7) * 7),
        Math.max(0, Math.floor(selectedIndex / 7) * 7) + 7,
      )
    : days;
  return (
    <main className="ws-page">
      <header>
        <p>EVENT CALENDAR</p>
        <h1>Your next moments.</h1>
        <p>
          Dates follow each event’s timezone. Select a date to view its
          gatherings.
        </p>
      </header>
      <div className="ws-filters">
        <button
          aria-label="Previous month"
          onClick={() => {
            setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1));
            setPage(1);
          }}
        >
          ←
        </button>
        <h2>
          {month.toLocaleDateString("en", { month: "long", year: "numeric" })}
        </h2>
        <button
          aria-label="Next month"
          onClick={() => {
            setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1));
            setPage(1);
          }}
        >
          →
        </button>
        <button
          onClick={() => {
            setMonth(
              new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            );
            setSelected(dayKey(new Date()));
            setPage(1);
          }}
        >
          Today
        </button>
        <button
          aria-pressed={!agenda && !week}
          onClick={() => {
            setAgenda(false);
            setWeek(false);
          }}
        >
          Month
        </button>
        <button
          aria-pressed={!agenda && week}
          onClick={() => {
            setAgenda(false);
            setWeek(true);
          }}
        >
          Week
        </button>
        <button aria-pressed={agenda} onClick={() => setAgenda(true)}>
          Agenda view
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {loading && <p role="status">Loading calendar…</p>}
      {!agenda && (
        <div
          className="ws-calendar"
          key={`${month.toISOString()}-${week}`}
          onKeyDown={(event) => {
            const directions: Record<string, number> = {
              ArrowRight: 1,
              ArrowLeft: -1,
              ArrowDown: 7,
              ArrowUp: -7,
            };
            if (!(event.key in directions)) return;
            const buttons = Array.from(
              event.currentTarget.querySelectorAll("button"),
            );
            const index = buttons.indexOf(
              document.activeElement as HTMLButtonElement,
            );
            const next = buttons[index + directions[event.key]];
            if (next) {
              next.focus();
              event.preventDefault();
            }
          }}
        >
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <b key={day}>{day}</b>
          ))}
          {visibleDays.map((day) => {
            const key = dayKey(day);
            const count = events.filter((event) => onDay(event, key)).length;
            return (
              <button
                key={key}
                aria-label={`${key}, ${count} events`}
                aria-pressed={selected === key}
                className={
                  day.getMonth() !== month.getMonth() ? "ws-other-month" : ""
                }
                onClick={() => setSelected(key)}
              >
                <span>{day.getDate()}</span>
                {count > 0 && (
                  <small>
                    {count} event{count > 1 ? "s" : ""}
                  </small>
                )}
              </button>
            );
          })}
        </div>
      )}
      <h2>{agenda ? "Month agenda" : selected}</h2>
      {visible.length ? (
        visible.map((event) => (
          <article key={event.id} className="ws-agenda-row">
            <button
              className="text-button"
              onClick={() => {
                setPreview(event);
                dialog.current?.showModal();
              }}
            >
              {event.name}
            </button>
            <p>
              {new Intl.DateTimeFormat("en", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: event.timeZone,
              }).format(new Date(event.startsAt))}{" "}
              · {event.timeZone}
              {event.isCancelled ? " · Cancelled" : ""}
            </p>
          </article>
        ))
      ) : !loading && !error ? (
        <div className="ws-empty">
          No events on this date.{" "}
          <Link href="/events/new">Create an event →</Link>
        </div>
      ) : null}
      <dialog
        className="ws-confirm"
        ref={dialog}
        aria-labelledby="calendar-event-title"
      >
        <button onClick={() => dialog.current?.close()}>Close · Esc</button>
        {preview && (
          <>
            <h2 id="calendar-event-title">{preview.name}</h2>
            <p>
              {new Intl.DateTimeFormat("en", {
                dateStyle: "full",
                timeStyle: "short",
                timeZone: preview.timeZone,
              }).format(new Date(preview.startsAt))}
            </p>
            <p>
              Through{" "}
              {new Intl.DateTimeFormat("en", {
                dateStyle: "full",
                timeStyle: "short",
                timeZone: preview.timeZone,
              }).format(new Date(preview.endsAt))}{" "}
              · {preview.timeZone}
            </p>
            {preview.isCancelled && <p>Cancelled</p>}
            <Link
              href={`/events/${preview.id}`}
              onClick={() => dialog.current?.close()}
            >
              Manage event →
            </Link>
          </>
        )}
      </dialog>
      {pages > 1 && (
        <div className="ws-filters">
          <p>
            Showing event page {page} of {pages} for this month.
          </p>
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous events
          </button>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)}>
            More events
          </button>
        </div>
      )}
    </main>
  );
}
