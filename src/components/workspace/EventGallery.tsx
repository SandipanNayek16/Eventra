"use client";
import { useEffect, useState } from "react";
import Link from "@/components/AppLink";
import WorkspaceIllustration from "./WorkspaceIllustration";
import EventPoster from "./EventPoster";
import { motion } from "motion/react";
import { useWorkspacePreferences } from "./preferences";
type Event = {
  id: string;
  slug: string;
  name: string;
  category: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  timeZone: string;
  bannerUrl: string | null;
  capacity: number;
  registrationsCount: number;
  isPublished: boolean;
  isClosed: boolean;
  isCancelled: boolean;
};
export default function EventGallery({
  calendar = false,
  initialStatus,
}: {
  calendar?: boolean;
  initialStatus?: string;
}) {
  const [events, setEvents] = useState<Event[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(initialStatus && ["draft", "published", "upcoming", "completed", "cancelled", "closed", "live"].includes(initialStatus) ? initialStatus : "all");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [list, setList] = useState(calendar);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const preferences = useWorkspacePreferences();
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      void fetch(
        `/api/workspace/events?${new URLSearchParams({ q: query, page: String(page), status, category, sort })}`,
        { signal: controller.signal },
      )
        .then(async (response) => {
          if (!response.ok) throw new Error("Events could not be loaded.");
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
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, page, status, category, sort, retry]);
  return (
    <main className="ws-page">
      <header>
        <p>EVENTRA / WORKSPACE</p>
        <h1>{calendar ? "Your event agenda." : "My events."}</h1>
        <p>
          {calendar
            ? "Your schedule, shown in each event’s local timezone."
            : "Build, publish and manage every gathering."}
        </p>
      </header>
      <div className="ws-filters">
        <input
          aria-label="Search events"
          placeholder="Search your events…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(1);
          }}
        />
        <select
          aria-label="Event status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          {[
            "all",
            "draft",
            "published",
            "upcoming",
            "live",
            "completed",
            "cancelled",
            "closed",
          ].map((value) => (
            <option key={value} value={value}>
              {value === "all" ? "All statuses" : value}
            </option>
          ))}
        </select>
        <input
          aria-label="Filter by category"
          placeholder="Category…"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
        />
        <select
          aria-label="Sort events"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
        >
          <option value="newest">Recently created</option>
          <option value="date">Event date</option>
          <option value="name">Name A–Z</option>
        </select>
        <Link href="/calendar">Calendar view</Link>
        <button onClick={() => setList(!list)}>
          {list ? "Grid view" : "List view"}
        </button>
        <Link className="ws-create" href="/events/new">
          Create event
        </Link>
      </div>
      {error && (
        <p role="alert">
          {error} <button onClick={() => setRetry(retry + 1)}>Try again</button>
        </p>
      )}
      {loading && <p role="status">{events.length ? "Updating events…" : "Loading events…"}</p>}
      {loading && !events.length && <div className="ws-event-grid" aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => <div className="ws-event-card ws-event-skeleton" key={index}>
          <div className="ws-event-cover" /><div className="ws-skeleton-copy"><i /><i /><i /></div>
        </div>)}
      </div>}
      {!loading && !error && !events.length && (
        <div className="ws-empty">
          <WorkspaceIllustration kind={query || category ? "search" : "calendar"} />
          <h2>
            {query || category || status !== "all"
              ? "No matching events."
              : "Your next gathering starts here."}
          </h2>
          <p>
            {query || category || status !== "all"
              ? "Try another search or clear the filters."
              : "Create an event to begin customizing your page and tickets."}
          </p>
          {(query || category || status !== "all") && (
            <button
              onClick={() => {
                setQuery("");
                setCategory("");
                setStatus("all");
                setPage(1);
              }}
            >
              Clear filters
            </button>
          )}
          <Link href="/events/new">Create your first event →</Link>
        </div>
      )}
      <div
        className={`ws-event-grid ${list ? "ws-events-list" : ""}`}
        aria-busy={loading}
      >
        {events.map((event) => (
          <motion.article
            layout={preferences.motion !== "reduced"}
            transition={{ type: "spring", stiffness: 380, damping: 35 }}
            className="ws-event-card"
            data-surface-light
            key={event.id}
          >
            <span className="surface-light" aria-hidden="true" />
            <div
              className="ws-event-cover"
              data-card-art
              style={
                event.bannerUrl
                  ? { backgroundImage: `url(${event.bannerUrl})` }
                  : undefined
              }
            >
              {event.bannerUrl ? null : <EventPoster id={event.id} category={event.category} name={event.name} />}
            </div>
            <div>
              <small>
                {event.category} ·{" "}
                {event.isCancelled
                  ? "Cancelled"
                  : new Date(event.endsAt) < new Date()
                    ? "Completed"
                    : event.isClosed
                      ? "Closed"
                      : event.isPublished
                        ? "Published"
                        : "Draft"}
              </small>
              <h2>{event.name}</h2>
              <p>
                {new Intl.DateTimeFormat("en", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: event.timeZone,
                }).format(new Date(event.startsAt))}{" "}
                · {event.timeZone}
              </p>
              <small>{event.venue}</small>
              <progress
                aria-label="Capacity used"
                max={event.capacity || 1}
                value={event.registrationsCount}
              />
              <small>
                {event.registrationsCount} / {event.capacity} registered
              </small>
              <div className="ws-event-actions">
                <Link href={`/events/${event.id}`}>Manage event</Link>
                <Link href={`/events/${event.id}/participants`}>
                  Participants
                </Link>
                <Link href={`/events/${event.id}/analytics`}>Analytics</Link>
                {event.isPublished && !event.isCancelled && (
                  <Link href={`/event/${event.slug}`}>Public page ↗</Link>
                )}
              </div>
            </div>
          </motion.article>
        ))}
      </div>
      <div className="ws-filters">
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <span>
          Page {page} of {Math.max(1, pages)}
        </span>
        <button disabled={page >= pages} onClick={() => setPage(page + 1)}>
          Next
        </button>
      </div>
    </main>
  );
}
