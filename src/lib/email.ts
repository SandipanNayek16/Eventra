type Confirmation = {
  to: string;
  name: string;
  eventName: string;
  startsAt: Date;
  timeZone?: string;
  venue: string;
  ticket: string;
  publicId: string;
};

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
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.info(
      `[email:dev] confirmation not sent for ${input.publicId}; configure RESEND_API_KEY and EMAIL_FROM.`,
    );
    return false;
  }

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
  const message = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#171717">
      <p style="letter-spacing:2px;font-size:11px;color:#557b2b">EVENTRA · YOU’RE ON THE LIST</p>
      <h1 style="font-size:30px">See you there, ${escapeHtml(input.name.split(" ")[0])}.</h1>
      <p>Your place at <strong>${escapeHtml(input.eventName)}</strong> is confirmed.</p>
      <p>${escapeHtml(date)}${input.venue ? ` · ${escapeHtml(input.venue)}` : ""}</p>
      <p>Pass: ${escapeHtml(input.ticket)}</p>
      <p style="padding:14px;border:1px dashed #999;font-family:monospace">${escapeHtml(input.publicId)}</p>
      <p>Keep this registration ID for your records.</p>
    </div>`;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: `You're registered for ${input.eventName}`,
        html: message,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      console.warn(
        `[email] confirmation delivery failed with status ${response.status}.`,
      );
      return false;
    }
    return true;
  } catch {
    console.warn("[email] confirmation delivery could not be reached.");
    return false;
  }
}
