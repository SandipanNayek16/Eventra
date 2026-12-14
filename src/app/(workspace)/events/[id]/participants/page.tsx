"use client";
import LoadingSurface from "@/components/LoadingSurface";
import { useEffect, useState, useRef } from "react";
import { workspaceNotice } from "@/components/workspace/preferences";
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
  const [exporting, setExporting] = useState(false);
  const [pending, setPending] = useState(true);
  const [retryingId, setRetryingId] = useState("");
  const [status, setStatus] = useState("all");
  const [selectedId, setSelectedId] = useState("");
  const selected = data.find((item) => item.id === selectedId);
  const drawer = useRef<HTMLDialogElement>(null);
  const [total, setTotal] = useState(0);
  async function exportCsv() {
    setExporting(true);
    try {
      const response = await fetch(`/api/events/${id}/export`);
      if (!response.ok) throw new Error("Could not export registrations.");
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "eventra-registrations.csv";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      workspaceNotice("CSV ready. Your download has started.");
    } catch {
      setError("Could not export registrations. Please try again.");
    } finally {
      setExporting(false);
    }
  }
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
  }, [id, router]);
  useEffect(() => {
    if (!id) return;
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (ticket) p.set("ticket", ticket);
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    p.set("page", String(page));
    p.set("status", status);
    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(
      async () => {
        setPending(true);
        setError("");
        try {
          const result = await fetch(`/api/events/${id}/registrations?${p}`, {
            signal,
          });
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
          setTotal(payload.total);
        } catch {
          if (!signal.aborted) setError("Could not load registrations.");
        } finally {
          if (!signal.aborted) setPending(false);
        }
      },
      q ? 180 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id, q, ticket, from, to, page, status, router]);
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
                needsSecureLink:
                  result.status === "accepted" ? false : item.needsSecureLink,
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
            <button
              className="button-primary"
              onClick={exportCsv}
              disabled={exporting}
            >
              <span aria-live="polite">
                {exporting ? "Requesting CSV…" : "Download CSV ↓"}
              </span>
            </button>
          )}
        </div>
        {error && <div className="error">{error}</div>}
        <section className="panel">
          <div className="panel-title">
            <h2>
              Attendees{" "}
              <span role="status" className="muted">
                {pending
                  ? "Searching…"
                  : `${data.length} shown · ${total} matching registrations`}
              </span>
            </h2>
          </div>
          <div className="toolbar">
            <select
              aria-label="Confirmation email status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              {[
                "all",
                "pending",
                "sending",
                "accepted",
                "delivered",
                "failed",
                "skipped",
              ].map((value) => (
                <option key={value} value={value}>
                  {value === "all" ? "All email statuses" : value}
                </option>
              ))}
            </select>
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
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(r.id);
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
            {pending && data.length === 0 && (
              <LoadingSurface kind="attendees" />
            )}
            {!pending && !error && data.length === 0 && (
              <div className="empty">No registrations match those filters.</div>
            )}
          </div>
        </section>
        <dialog
          ref={drawer}
          className="ws-attendee-drawer"
          aria-labelledby="participant-title"
        >
          <form method="dialog">
            <button aria-label="Close participant details">Close</button>
          </form>
          {selected && (
            <>
              <h2 id="participant-title">{selected.fullName}</h2>
              <p>{selected.email}</p>
              <p>{selected.phone || "No phone provided"}</p>
              <p>
                {selected.ticket.name} · {selected.publicId}
              </p>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(selected.email);
                    workspaceNotice("Email address copied.");
                  } catch {
                    setError(
                      "Copy was unavailable. Select and copy the address manually.",
                    );
                  }
                }}
              >
                Copy email
              </button>
              <div className="panel">
                <p>
                  <strong>Confirmation email:</strong>{" "}
                  {selected.emailStatus === "accepted"
                    ? "Accepted by provider; delivery unconfirmed"
                    : selected.emailStatus === "delivered"
                      ? "Delivered"
                      : selected.emailStatus === "sending"
                        ? "Sending"
                        : selected.emailStatus === "skipped"
                          ? "Skipped in development"
                          : selected.emailStatus === "pending"
                            ? "Pending"
                            : "Failed"}
                </p>
                {(selected.needsSecureLink ||
                  ["failed", "skipped"].includes(selected.emailStatus)) && (
                  <button
                    className="button-secondary"
                    type="button"
                    disabled={retryingId === selected.id}
                    onClick={() => retryConfirmation(selected)}
                  >
                    {retryingId === selected.id
                      ? "Retrying…"
                      : selected.needsSecureLink
                        ? "Send secure confirmation link"
                        : "Retry confirmation email"}
                  </button>
                )}
                {selected.answers.map((a) => (
                  <p key={a.id}>
                    <strong>{a.label}:</strong> {a.value}
                  </p>
                ))}
              </div>
            </>
          )}
        </dialog>
      </main>
    </div>
  );
}
