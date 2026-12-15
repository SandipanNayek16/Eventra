"use client";

import { useState } from "react";
import { Check, Copy, Download, Printer } from "lucide-react";

export default function TicketActions({
  reference,
  downloadToken,
  unavailableReason,
}: {
  reference: string;
  downloadToken: string | null;
  unavailableReason: string | null;
}) {
  const [copied, setCopied] = useState(false);
  const [downloadRequested, setDownloadRequested] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="ticket-actions">
      {downloadToken && !unavailableReason ? (
        <a
          className="button-primary"
          href={"/api/tickets/download/" + encodeURIComponent(downloadToken)}
          onClick={() => setDownloadRequested(true)}
        >
          <Download size={15} /> Download ticket
        </a>
      ) : (
        <span className="button-primary" aria-disabled="true">
          <Download size={15} /> Ticket unavailable
        </span>
      )}
      <button className="button-secondary" type="button" onClick={() => window.print()}>
        <Printer size={15} /> Print
      </button>
      <button className="ticket-copy" type="button" onClick={copy}>
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? "Copied" : "Copy reference"}
      </button>
      <span className="sr-only" role="status" aria-live="polite">{copied ? "Registration reference copied." : downloadRequested ? "Ticket download requested." : ""}</span>
      {unavailableReason && (
        <p className="help" role="status">
          Ticket download is unavailable: {unavailableReason}
        </p>
      )}
    </div>
  );
}
