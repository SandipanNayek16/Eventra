"use client";
import LoadingSurface from "@/components/LoadingSurface";
import { useEffect, useState } from "react";
import Link from "@/components/AppLink";
import { useRouter } from "next/navigation";
import AppNav from "@/components/AppNav";
type Registration = {
  id: string;
  publicId: string;
  fullName: string;
  email: string;
  phone: string;
  createdAt: string;
  ticketId: string;
  emailStatus: string;
  needsSecureLink: boolean;
  ticket: { name: string };
  answers: Array<{ id: string; label: string; value: string }>;
};
export default function Participants({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  const [id, setId] = useState(""),
    [name, setName] = useState(""),
    [data, setData] = useState<Registration[]>([]),
    [tickets, setTickets] = useState<Array<{ id: string; name: string }>>([]),
    [q, setQ] = useState(""),
    [ticket, setTicket] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [page, setPage] = useState(1),
    [totalPages, setTotalPages] = useState(1),
    [error, setError] = useState("");
  const [exporting,setExporting]=useState(false);
  const [pending, setPending] = useState(true);
  const [retryingId, setRetryingId] = useState("");
  useEffect(() => {
    params.then((p) => setId(p.id));
  }, [params]);
  useEffect(() => {
    if (!id) return;
    fetch(`/api/events/${id}`).then(async (r) => {
      if (r.status === 401) {
        router.push("/login");
        return;
      }
      const x = await r.json();
      if (r.ok) {
        setName(x.event.name);
        setTickets(x.event.tickets);
      } else setError(x.error);
    });
    fetch(`/api/session`)
      .then((r) => r.json())
      .then((x) => setName((n) => n || x.organization?.name || ""));
  }, [id, router]);
  useEffect(() => {
    if (!id) return;
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (ticket) p.set("ticket", ticket);
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    p.set("page", String(page));
    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(async () => {
      setPending(true);
      setError("");
      try {
        const result = await fetch(`/api/events/${id}/registrations?${p}`, { signal });
        if (result.status === 401) {
          router.replace("/login");
          return;
        }
        const payload = await result.json();
        if (signal.aborted) return;
        if (!result.ok) {
          setError(payload.error || "Could not load registrations.");
          return;
        }
        setData(payload.registrations);
        setTotalPages(payload.totalPages);
      } catch {
        if (!signal.aborted) setError("Could not load registrations.");
      } finally {
        if (!signal.aborted) setPending(false);
      }
    }, q ? 180 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, q, ticket, from, to, page, router]);
  async function retryConfirmation(registration: Registration) {
    setError("");
    setRetryingId(registration.id);
    try {
      const response = await fetch(
        `/api/events/${id}/registrations/${registration.id}/retry-email`,
        { method: "POST" },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(result.error ?? "Could not retry this confirmation email.");
        return;
      }
      setData((current) =>
        current.map((item) =>
          item.id === registration.id
            ? {
                ...item,
                emailStatus: result.status ?? "accepted",
                needsSecureLink: result.status === "accepted" ? false : item.needsSecureLink,
              }
            : item,
        ),
      );
    } catch {
      setError("Email retry could not reach the server. Try again.");
    } finally {
      setRetryingId("");
    }
  }
  return (
    <div className="app-shell">
      <AppNav name={name} />
      <main className="app-wrap">
        <div className="page-head">
          <div>
            <Link href={id ? `/events/${id}` : "/dashboard"} className="muted">
              ← Back to event
            </Link>
            <h1 style={{ marginTop: 12 }}>People coming along.</h1>
            <p>{name}</p>
          </div>
          {id && (
            <a className="button-primary" onClick={()=>{setExporting(true);window.setTimeout(()=>setExporting(false),2500)}} href={`/api/events/${id}/export`}>
              <span aria-live="polite">{exporting?"Requesting CSV…":"Download CSV ↓"}</span>
            </a>
          )}
        </div>
        {error && <div className="error">{error}</div>}
        <section className="panel">
          <div className="panel-title">
            <h2>
              Attendees <span role="status" className="muted">{pending ? "Searching…" : data.length + " shown"}</span>
            </h2>
          </div>
          <div className="toolbar">
            <input
              aria-label="Search attendees"
              placeholder="Search name, email, phone"
              value={q}
              onChange={(e) => {
                setPage(1);
                setQ(e.target.value);
              }}
            />
            <select
              aria-label="Filter by ticket category"
              value={ticket}
              onChange={(e) => {
                setPage(1);
                setTicket(e.target.value);
              }}
            >
              <option value="">All ticket types</option>
              {tickets.map((t) => (
                <option value={t.id} key={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <input
              aria-label="From registration date"
              type="date"
              value={from}
              onChange={(e) => {
                setPage(1);
                setFrom(e.target.value);
              }}
            />
            <input
              aria-label="To registration date"
              type="date"
              value={to}
              onChange={(e) => {
                setPage(1);
                setTo(e.target.value);
              }}
            />
          </div>
          <div className="toolbar" aria-label="Attendee pages">
            <span className="muted">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              className="button-secondary"
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              Previous
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={page >= totalPages}
              onClick={() =>
                setPage((value) => Math.min(totalPages, value + 1))
              }
            >
              Next
            </button>
          </div>
          <div className="table-scroll" aria-busy={pending}>
            <table className="participant-table">
              <thead>
                <tr>
                  <th>PERSON</th>
                  <th>EMAIL</th>
                  <th>PHONE</th>
                  <th>TICKET</th>
                  <th>REGISTERED</th>
                  <th>DETAILS</th>
                </tr>
              </thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Person">
                      {r.fullName}
                      <small className="muted">{r.publicId}</small>
                    </td>
                    <td data-label="Email">{r.email}</td>
                    <td data-label="Phone">{r.phone || "—"}</td>
                    <td data-label="Ticket">{r.ticket.name}</td>
                    <td data-label="Registered">
                      {new Date(r.createdAt).toLocaleDateString("en", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                    <td data-label="Details">
                      <details>
                        <summary>View</summary>
                        <div className="panel">
                          <p>
                            <strong>Confirmation email:</strong>{" "}
                            {r.emailStatus === "accepted"
                              ? "Accepted by provider; delivery unconfirmed"
                              : r.emailStatus === "delivered"
                                ? "Delivered"
                                : r.emailStatus === "sending"
                                  ? "Sending"
                                  : r.emailStatus === "skipped"
                                    ? "Skipped in development"
                                    : r.emailStatus === "pending"
                                      ? "Pending"
                                      : "Failed"}
                          </p>
                          {(r.needsSecureLink || ["failed", "skipped"].includes(r.emailStatus)) && (
                            <button
                              className="button-secondary"
                              type="button"
                              disabled={retryingId === r.id}
                              onClick={() => retryConfirmation(r)}
                            >
                              {retryingId === r.id
                                ? "Retrying…"
                                : r.needsSecureLink
                                  ? "Send secure confirmation link"
                                  : "Retry confirmation email"}
                            </button>
                          )}
                          {r.answers.map((a) => (
                            <p key={a.id}>
                              <strong>{a.label}:</strong> {a.value}
                            </p>
                          ))}
                        </div>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pending && data.length === 0 && <LoadingSurface kind="attendees" />}
            {!pending && !error && data.length === 0 && (
              <div className="empty">No registrations match those filters.</div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
