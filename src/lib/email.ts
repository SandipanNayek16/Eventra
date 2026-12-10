import { createHash } from "node:crypto";
import { publicAppUrl } from "@/lib/public-links";

type Confirmation = {
  to: string;
  name: string;
  eventName: string;
  startsAt: Date;
  timeZone?: string;
  venue: string;
  ticket: string;
  reference: string;
  confirmationToken: string;
};

export async function withEmailDeadline<T>(
  operation: Promise<T>,
  milliseconds: number,
  onTimeout?: () => void,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          try {
            onTimeout?.();
          } finally {
            reject(new Error("Email execution deadline exceeded."));
          }
        }, milliseconds);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[char];
  });

export async function sendRegistrationConfirmation(input: Confirmation) {
  if (
    process.env.NODE_ENV !== "production" &&
    process.env.EVENTRA_TEST_EMAIL_TRANSPORT === "1"
  )
    return {
      status: "accepted" as const,
      providerMessageId: `test-${input.reference}`,
    };
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const smtpUrl = process.env.SMTP_URL;
  if ((!apiKey && !smtpUrl) || !from) return { status: "skipped" as const };

  const date = new Intl.DateTimeFormat("en", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: input.timeZone ?? "UTC",
    timeZoneName: "short",
  }).format(input.startsAt);
  let confirmationUrl: string;
  try {
    if (!/^[A-Za-z0-9_-]{43}$/.test(input.confirmationToken))
      return { status: "failed" as const, safeError: "Confirmation link credential is invalid." };
    confirmationUrl = publicAppUrl(
      "/confirmation/" + encodeURIComponent(input.confirmationToken),
    );
  } catch {
    return { status: "failed" as const, safeError: "Confirmation link configuration is invalid." };
  }
  const message = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#171717">
      <p style="letter-spacing:2px;font-size:11px;color:#557b2b">EVENTRA · YOU’RE ON THE LIST</p>
      <h1 style="font-size:30px">See you there, ${escapeHtml(input.name.split(" ")[0])}.</h1>
      <p>Your place at <strong>${escapeHtml(input.eventName)}</strong> is confirmed.</p>
      <p>${escapeHtml(date)}${input.venue ? ` · ${escapeHtml(input.venue)}` : ""}</p>
      <p>Pass: ${escapeHtml(input.ticket)}</p>
      <p style="padding:14px;border:1px dashed #999;font-family:monospace">${escapeHtml(input.reference)}</p>
      <p>Keep this registration ID for your records.</p>
      <p><a href="${escapeHtml(confirmationUrl)}" style="display:inline-block;padding:12px 18px;background:#171717;color:#ffffff;text-decoration:none">View private confirmation</a></p>
    </div>`;
  const privateDeliveryKey = createHash("sha256")
    .update(input.reference + ":" + input.confirmationToken)
    .digest("hex");
  const messageId = `<eventra-${createHash("sha256")
    .update(privateDeliveryKey)
    .digest("hex")
    .slice(0, 32)}@eventra.local>`;

  try {
    if (smtpUrl) {
      const endpoint = new URL(smtpUrl);
      if (!["smtp:", "smtps:"].includes(endpoint.protocol))
        return { status: "failed" as const, safeError: "Email sandbox configuration is invalid." };
      const nodemailer = await import("nodemailer");
      const transport = nodemailer.default.createTransport({
        url: smtpUrl,
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 8000,
      });
      let transportClosed = false;
      const closeTransport = () => {
        if (transportClosed) return;
        transportClosed = true;
        transport.close();
      };
      const result = await withEmailDeadline(
        transport.sendMail({
          from,
          to: input.to,
          subject: `You're registered for ${input.eventName}`,
          html: message,
          messageId,
        }),
        7_500,
        closeTransport,
      ).finally(closeTransport);
      return typeof result.messageId === "string" && result.messageId
        ? { status: "accepted" as const, providerMessageId: result.messageId }
        : { status: "failed" as const, safeError: "Email transport accepted no message reference." };
    }
    return await withEmailDeadline(
      (async () => {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key": `eventra-registration-${privateDeliveryKey}`,
          },
          body: JSON.stringify({
            from,
            to: [input.to],
            subject: `You're registered for ${input.eventName}`,
            html: message,
          }),
          signal: AbortSignal.timeout(7_000),
        });
        if (!response.ok) {
          return {
            status: "failed" as const,
            safeError: `Email provider returned HTTP ${response.status}.`,
          };
        }
        const payload: unknown = await response.json().catch(() => null);
        const providerMessageId =
          payload && typeof payload === "object" && "id" in payload
            ? payload.id
            : null;
        if (typeof providerMessageId !== "string" || !providerMessageId)
          return {
            status: "failed" as const,
            safeError: "Email provider accepted no message reference.",
          };
        return { status: "accepted" as const, providerMessageId };
      })(),
      7_500,
    );
  } catch {
    return { status: "failed" as const, safeError: "Email provider timed out or was unreachable." };
  }
}
