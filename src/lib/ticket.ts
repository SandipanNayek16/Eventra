import QRCode from "qrcode";
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
} from "pdf-lib";
import type { RegistrationPresentation } from "@/lib/publication";

export function verificationUrl(publicId: string) {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!configured) throw new Error("EVENTRA app URL is not configured.");
  const base = new URL(configured);
  if (base.protocol !== "https:" && process.env.NODE_ENV === "production")
    throw new Error("EVENTRA production URL must use HTTPS.");
  if (base.username || base.password || base.search || base.hash)
    throw new Error("EVENTRA app URL is invalid.");
  return new URL(`/api/tickets/verify/${encodeURIComponent(publicId)}`, base).toString();
}

export async function ticketQrDataUrl(publicId: string) {
  return QRCode.toDataURL(verificationUrl(publicId), {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 256,
    color: { dark: "#141610", light: "#ffffff" },
  });
}

export async function renderRegistrationTicket(input: {
  publicId: string;
  fullName: string;
  presentation: RegistrationPresentation;
}) {
  const { publicId, fullName, presentation } = input;
  const doc = await PDFDocument.create();
  doc.setTitle(`${presentation.eventName} — EVENTRA ticket`);
  doc.setSubject("Event registration ticket");
  doc.setCreator("EVENTRA");
  const page = doc.addPage([720, 340]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const dark = rgb(0.055, 0.063, 0.055);
  const pale = rgb(0.94, 0.95, 0.91);
  const lime = rgb(0.72, 0.99, 0.40);
  page.drawRectangle({ x: 0, y: 0, width: 720, height: 340, color: dark });
  page.drawRectangle({ x: 22, y: 22, width: 676, height: 296, borderColor: rgb(0.23, 0.27, 0.22), borderWidth: 1 });
  page.drawRectangle({ x: 22, y: 22, width: 7, height: 296, color: lime });
  page.drawText("eventra", { x: 50, y: 279, size: 18, font: bold, color: pale });
  page.drawText("TICKET / 01", { x: 50, y: 252, size: 8, font: regular, color: lime });
  page.drawText("YOU'RE ON THE LIST", { x: 50, y: 215, size: 8, font: regular, color: rgb(0.63, 0.67, 0.61) });
  drawFit(page, printableText(presentation.eventName), { x: 50, y: 177, maxWidth: 410, maxSize: 28, minSize: 18, font: serif, color: pale });
  page.drawText("ATTENDEE", { x: 50, y: 132, size: 7, font: regular, color: rgb(0.63, 0.67, 0.61) });
  drawFit(page, printableText(fullName), { x: 50, y: 111, maxWidth: 190, maxSize: 15, minSize: 10, font: bold, color: pale });
  page.drawText("PASS", { x: 270, y: 132, size: 7, font: regular, color: rgb(0.63, 0.67, 0.61) });
  drawFit(page, printableText(presentation.ticketName), { x: 270, y: 111, maxWidth: 185, maxSize: 13, minSize: 9, font: bold, color: pale });
  page.drawText("WHEN / WHERE", { x: 50, y: 76, size: 7, font: regular, color: rgb(0.63, 0.67, 0.61) });
  const date = printableText(new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: presentation.timeZone, timeZoneName: "short" }).format(new Date(presentation.startsAt)));
  drawFit(page, date, { x: 50, y: 55, maxWidth: 280, maxSize: 11, minSize: 8, font: regular, color: pale });
  drawFit(page, printableText(presentation.venue || "Venue details on event page"), { x: 50, y: 39, maxWidth: 350, maxSize: 9, minSize: 7, font: regular, color: pale });
  page.drawLine({ start: { x: 495, y: 32 }, end: { x: 495, y: 308 }, color: rgb(0.42, 0.46, 0.41), thickness: 1, dashArray: [3, 5] });
  for (let y = 42; y <= 298; y += 12) {
    page.drawCircle({ x: 495, y, size: 2.5, color: rgb(0.055, 0.063, 0.055) });
  }
  const qr = await QRCode.toBuffer(verificationUrl(publicId), { errorCorrectionLevel: "M", margin: 1, width: 280, color: { dark: "#141610", light: "#ffffff" } });
  const png = await doc.embedPng(qr);
  page.drawRectangle({ x: 532, y: 89, width: 132, height: 132, color: rgb(1, 1, 1) });
  page.drawImage(png, { x: 542, y: 99, width: 112, height: 112 });
  page.drawText("SCAN TO VERIFY", { x: 550, y: 75, size: 7, font: regular, color: lime });
  page.drawText("REFERENCE", { x: 548, y: 54, size: 6, font: regular, color: rgb(0.63, 0.67, 0.61) });
  page.drawText(printableText(publicId), { x: 548, y: 40, size: 8, font: bold, color: pale, maxWidth: 135 });
  return doc.save();
}

function printableText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E]/g, " ");
}

function drawFit(page: ReturnType<PDFDocument["addPage"]>, text: string, options: {
  x: number; y: number; maxWidth: number; maxSize: number; minSize: number; font: PDFFont; color: ReturnType<typeof rgb>;
}) {
  let size = options.maxSize;
  while (size > options.minSize && options.font.widthOfTextAtSize(text, size) > options.maxWidth) size -= 0.5;
  const safe = text.slice(0, 240);
  page.drawText(safe, { x: options.x, y: options.y, size, font: options.font, color: options.color, maxWidth: options.maxWidth });
}
