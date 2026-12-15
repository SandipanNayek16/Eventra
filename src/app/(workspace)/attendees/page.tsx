"use client";
import { useEffect, useRef, useState } from "react";
import Link from "@/components/AppLink";
import WorkspaceIllustration from "@/components/workspace/WorkspaceIllustration";
type Attendee = {
  id: string;
  publicId: string;
  fullName: string;
  email: string;
  phone: string;
  createdAt: string;
  emailStatus: string;
  event: { id: string; name: string };
  ticket: { name: string };
  answers: Array<{ id: string; label: string; value: string }>;
};
export default function Attendees() {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [rows, setRows] = useState<Attendee[]>([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<Attendee | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      void fetch(
        `/api/workspace/attendees?${new URLSearchParams({ q: query, page: String(page) })}`,
        { signal: controller.signal },
      )
        .then(async (response) => {
          if (!response.ok) throw new Error("Attendees could not be loaded.");
          return response.json();
        })
        .then((data) => {
          setRows(data.attendees);
          setPages(data.pages);
          setTotal(data.total);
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
  }, [query, page, retry]);
  return (
    <main className="ws-page">
      <header>
        <p>THE PEOPLE BEHIND THE MOMENTS</p>
        <h1>Attendees.</h1>
        <p>
          Search registrations across your organization. Export and email
          recovery are available in each event’s participant workspace.
        </p>
      </header>
      <div className="ws-filters">
        <input
          aria-label="Search attendees"
          placeholder="Name, email or event…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
        <span>{total.toLocaleString()} registrations</span>
      </div>
      {error && (
        <p role="alert">
          {error} <button onClick={() => setRetry(retry + 1)}>Retry</button>
        </p>
      )}
      {loading && <p role="status">Loading attendees…</p>}
      <div className="table-scroll" aria-busy={loading}>
        <table className="participant-table">
          <caption>Organization registrations</caption>
          <thead>
            <tr>
              <th>Person</th>
              <th>Event</th>
              <th>Ticket</th>
              <th>Registered</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td data-label="Person">
                  <b>{row.fullName}</b>
                  <small>{row.email}</small>
                </td>
                <td data-label="Event">
                  <Link href={`/events/${row.event.id}/participants`}>
                    {row.event.name}
                  </Link>
                </td>
                <td data-label="Ticket">{row.ticket.name}</td>
                <td data-label="Registered">
                  {new Date(row.createdAt).toLocaleDateString()}
                </td>
                <td data-label="Details">
                  <button
                    onClick={() => {
                      setSelected(row);
                      drawer.current?.showModal();
                    }}
                  >
                    View details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!loading && !error && !rows.length && (
        <div className="ws-empty">
          <WorkspaceIllustration kind={query ? "search" : "people"} />
          <h2>
            {query ? "No matching attendees." : "Your people will be here."}
          </h2>
          <p>
            {query
              ? "Try a different name, email or event."
              : "Publish an event and share its registration page to welcome your first attendee."}
          </p>
          <Link href="/events">Explore your events →</Link>
        </div>
      )}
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
      <dialog
        ref={drawer}
        className="ws-attendee-drawer"
        aria-labelledby="attendee-title"
      >
        <button onClick={() => drawer.current?.close()}>Close · Esc</button>
        {selected && (
          <>
            <p>REGISTRATION DETAILS</p>
            <h2 id="attendee-title">{selected.fullName}</h2>
            <p>{selected.publicId}</p>
            <dl>
              <dt>Email</dt>
              <dd>{selected.email}</dd>
              <dt>Phone</dt>
              <dd>{selected.phone || "Not provided"}</dd>
              <dt>Event</dt>
              <dd>{selected.event.name}</dd>
              <dt>Ticket</dt>
              <dd>{selected.ticket.name}</dd>
              <dt>Email status</dt>
              <dd>
                {selected.emailStatus === "accepted"
                  ? "Accepted by provider; delivery unconfirmed"
                  : selected.emailStatus}
              </dd>
            </dl>
            {selected.answers.map((answer) => (
              <div key={answer.id}>
                <h3>{answer.label}</h3>
                <p>{answer.value}</p>
              </div>
            ))}
            <Link
              href={`/events/${selected.event.id}/participants`}
              onClick={() => drawer.current?.close()}
            >
              Manage this event’s participants →
            </Link>
          </>
        )}
      </dialog>
    </main>
  );
}
