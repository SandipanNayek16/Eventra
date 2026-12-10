import fontkit from "@pdf-lib/fontkit";
import "regenerator-runtime/runtime.js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import type { RegistrationPresentation } from "@/lib/publication";

type IndicFontName =
  | "NotoSans"
  | "NotoSansBengali"
  | "NotoSansDevanagari"
  | "NotoSansGujarati"
  | "NotoSansGurmukhi"
  | "NotoSansKannada"
  | "NotoSansMalayalam"
  | "NotoSansOriya"
  | "NotoSansTamil"
  | "NotoSansTelugu";
type TicketFonts = {
  regular: PDFFont;
  bold: PDFFont;
  shapers: TicketShapers;
} & Partial<Record<IndicFontName, PDFFont>>;
type TicketShapers = Partial<
  Record<IndicFontName, ReturnType<typeof fontkit.create>>
>;

const fontNames: IndicFontName[] = [
  "NotoSans",
  "NotoSansBengali",
  "NotoSansDevanagari",
  "NotoSansGujarati",
  "NotoSansGurmukhi",
  "NotoSansKannada",
  "NotoSansMalayalam",
  "NotoSansOriya",
  "NotoSansTamil",
  "NotoSansTelugu",
];
const fontBytesCache = new Map<IndicFontName, Promise<Uint8Array>>();

function loadFontBytes(names: Iterable<IndicFontName>) {
  return Promise.all([...new Set(names)].map(async (name) => {
    let cached = fontBytesCache.get(name);
    if (!cached) {
      cached = readFile(path.join(process.cwd(), "public", "ticket-fonts", name + ".ttf"))
        .then((bytes) => new Uint8Array(bytes));
      fontBytesCache.set(name, cached);
    }
    return [name, await cached] as const;
  })).then((entries) => Object.fromEntries(entries) as Partial<Record<IndicFontName, Uint8Array>>);
}

function fontSupports(font: PDFFont | undefined, text: string) {
  if (!font) return false;
  try {
    font.encodeText(text);
    return true;
  } catch {
    return false;
  }
}

async function embedTicketFonts(
  doc: PDFDocument,
  textValues: string[],
): Promise<TicketFonts> {
  doc.registerFontkit(fontkit);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const needed = new Set<IndicFontName>();
  for (const value of textValues) {
    for (const { segment } of new Intl.Segmenter("und", {
      granularity: "grapheme",
    }).segment(value)) {
      const script = scriptForCluster(segment);
      if (script !== "NotoSans") needed.add(script);
      else if (!fontSupports(regular, segment)) needed.add("NotoSans");
    }
  }
  const bytes = await loadFontBytes(needed);
  const embedded = await Promise.all(
    [...needed].map(
      async (name) => [name, await doc.embedFont(bytes[name]!)] as const,
    ),
  );
  const shapers = Object.fromEntries(
    [...needed].map((name) => [name, fontkit.create(bytes[name]!)]),
  ) as TicketShapers;
  return {
    regular,
    bold,
    shapers,
    ...Object.fromEntries(embedded),
  } as TicketFonts;
}

const scriptRanges: Array<[IndicFontName, number, number]> = [
  ["NotoSansBengali", 0x0980, 0x09ff],
  ["NotoSansDevanagari", 0x0900, 0x097f],
  ["NotoSansGujarati", 0x0a80, 0x0aff],
  ["NotoSansGurmukhi", 0x0a00, 0x0a7f],
  ["NotoSansKannada", 0x0c80, 0x0cff],
  ["NotoSansMalayalam", 0x0d00, 0x0d7f],
  ["NotoSansOriya", 0x0b00, 0x0b7f],
  ["NotoSansTamil", 0x0b80, 0x0bff],
  ["NotoSansTelugu", 0x0c00, 0x0c7f],
];

function scriptForCluster(cluster: string): IndicFontName {
  for (const character of cluster) {
    const codePoint = character.codePointAt(0) ?? 0;
    const script = scriptRanges.find(
      ([, start, end]) => codePoint >= start && codePoint <= end,
    );
    if (script) return script[0];
  }
  return "NotoSans";
}

type FontRun = {
  font: PDFFont;
  text: string;
  shapingFont?: ReturnType<typeof fontkit.create>;
};

function fontRuns(text: string, fonts: TicketFonts) {
  const segmenter = new Intl.Segmenter("und", { granularity: "grapheme" });
  const runs: FontRun[] = [];
  let unsupported = false;
  for (const { segment } of segmenter.segment(text)) {
    const preferred = fonts[scriptForCluster(segment)];
    const preferredName = fontNames.find((name) => fonts[name] === preferred);
    const fallbackName: IndicFontName | undefined =
      fonts.NotoSans ? "NotoSans" : undefined;
    const candidates = [
      { font: preferred, name: preferredName },
      { font: fonts.NotoSans, name: fallbackName },
      { font: fonts.regular, name: undefined },
    ];
    const selected = candidates.find(({ font }) => fontSupports(font, segment));
    const resolvedFont = selected?.font ?? fonts.regular;
    const shapingFont = selected?.name
      ? fonts.shapers?.[selected.name]
      : undefined;
    const visible = selected ? segment : "?";
    if (!selected) unsupported = true;
    const previous = runs.at(-1);
    if (
      previous?.font === resolvedFont &&
      previous.shapingFont === shapingFont
    )
      previous.text += visible;
    else runs.push({ font: resolvedFont, text: visible, shapingFont });
  }
  return { runs, unsupported };
}

function textWidth(text: string, size: number, fonts: TicketFonts) {
  return fontRuns(text, fonts).runs.reduce(
    (width, run) => width + run.font.widthOfTextAtSize(run.text, size),
    0,
  );
}

function graphemes(value: string) {
  return Array.from(
    new Intl.Segmenter("und", { granularity: "grapheme" }).segment(value),
    (item) => item.segment,
  );
}

function wrapText(
  value: string,
  maxWidth: number,
  size: number,
  fonts: TicketFonts,
  maxLines: number,
) {
  const lines: string[] = [];
  let line = "";
  let truncated = false;
  for (const cluster of graphemes(value.trim())) {
    if (line && textWidth(line + cluster, size, fonts) > maxWidth) {
      lines.push(line.trimEnd());
      if (lines.length === maxLines) {
        truncated = true;
        line = "";
        break;
      }
      line = cluster.trimStart();
    } else {
      line += cluster;
    }
  }
  if (line) lines.push(line.trimEnd());
  if (lines.length > maxLines) {
    lines.length = maxLines;
    truncated = true;
  }
  if (truncated && lines.length) {
    let last = lines[lines.length - 1].trimEnd();
    while (last && textWidth(last + "…", size, fonts) > maxWidth)
      last = graphemes(last).slice(0, -1).join("");
    lines[lines.length - 1] = last + "…";
  }
  return { lines, truncated };
}

function drawUnicodeLines(
  page: PDFPage,
  lines: string[],
  options: {
    x: number;
    y: number;
    maxWidth: number;
    size: number;
    lineHeight: number;
    fonts: TicketFonts;
    color: ReturnType<typeof rgb>;
  },
) {
  let unsupported = false;
  let outlined = false;
  for (const [lineIndex, line] of lines.entries()) {
    const { runs, unsupported: missingGlyph } = fontRuns(line, options.fonts);
    unsupported ||= missingGlyph;
    let x = options.x;
    const y = options.y - lineIndex * options.lineHeight;
    for (const run of runs) {
      if (run.shapingFont) {
        outlined = true;
        const layout = run.shapingFont.layout(run.text);
        const scale = options.size / run.shapingFont.unitsPerEm;
        let penX = 0;
        let penY = 0;
        for (const [glyphIndex, glyph] of layout.glyphs.entries()) {
          const position = layout.positions[glyphIndex];
          const commands: string[] = [];
          const number = (value: number) =>
            Number(value.toFixed(3)).toString();
          const pathContext = {
            moveTo(glyphX: number, glyphY: number) {
              commands.push(
                "M" +
                  number(penX + position.xOffset + glyphX) +
                  " " +
                  number(-(penY + position.yOffset + glyphY)),
              );
            },
            lineTo(glyphX: number, glyphY: number) {
              commands.push(
                "L" +
                  number(penX + position.xOffset + glyphX) +
                  " " +
                  number(-(penY + position.yOffset + glyphY)),
              );
            },
            quadraticCurveTo(
              controlX: number,
              controlY: number,
              glyphX: number,
              glyphY: number,
            ) {
              commands.push(
                "Q" +
                  number(penX + position.xOffset + controlX) +
                  " " +
                  number(-(penY + position.yOffset + controlY)) +
                  " " +
                  number(penX + position.xOffset + glyphX) +
                  " " +
                  number(-(penY + position.yOffset + glyphY)),
              );
            },
            bezierCurveTo(
              firstControlX: number,
              firstControlY: number,
              secondControlX: number,
              secondControlY: number,
              glyphX: number,
              glyphY: number,
            ) {
              commands.push(
                "C" +
                  number(penX + position.xOffset + firstControlX) +
                  " " +
                  number(-(penY + position.yOffset + firstControlY)) +
                  " " +
                  number(penX + position.xOffset + secondControlX) +
                  " " +
                  number(-(penY + position.yOffset + secondControlY)) +
                  " " +
                  number(penX + position.xOffset + glyphX) +
                  " " +
                  number(-(penY + position.yOffset + glyphY)),
              );
            },
            closePath() {
              commands.push("Z");
            },
          };
          glyph.path.toFunction()(pathContext);
          if (commands.length)
            page.drawSvgPath(commands.join(" "), {
              x,
              y,
              scale,
              color: options.color,
            });
          penX += position.xAdvance;
          penY += position.yAdvance;
        }
      } else {
        page.drawText(run.text, {
          x,
          y,
          size: options.size,
          font: run.font,
          color: options.color,
        });
      }
      x += run.font.widthOfTextAtSize(run.text, options.size);
    }
  }
  return { unsupported, outlined };
}

function drawUnicodeBlock(
  page: PDFPage,
  value: string,
  options: {
    x: number;
    y: number;
    maxWidth: number;
    maxSize: number;
    minSize: number;
    lineHeight: number;
    maxLines: number;
    fonts: TicketFonts;
    color: ReturnType<typeof rgb>;
  },
) {
  let size = options.maxSize;
  let result = wrapText(value, options.maxWidth, size, options.fonts, options.maxLines);
  while (
    size > options.minSize &&
    result.lines.some((line) => textWidth(line, size, options.fonts) > options.maxWidth)
  ) {
    size = Math.max(options.minSize, size - 0.5);
    result = wrapText(value, options.maxWidth, size, options.fonts, options.maxLines);
  }
  const drawing = drawUnicodeLines(page, result.lines, { ...options, size });
  return { truncated: result.truncated, ...drawing };
}

export function verificationUrl(verificationToken: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(verificationToken))
    throw new Error("Ticket verification token is invalid.");
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!configured) throw new Error("EVENTRA app URL is not configured.");
  let base: URL;
  try {
    base = new URL(configured);
  } catch {
    throw new Error("EVENTRA app URL is invalid.");
  }
  if (
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    base.pathname !== "/"
  )
    throw new Error("EVENTRA app URL must be a canonical origin.");

  const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
  const loopback = loopbackHosts.has(base.hostname.toLowerCase());
  if (base.protocol !== "https:") {
    if (base.protocol !== "http:" || !loopback)
      throw new Error("EVENTRA public URLs must use HTTPS.");
    const localProductionAllowed =
      process.env.NODE_ENV !== "production" ||
      process.env.EVENTRA_ALLOW_INSECURE_LOCAL_TICKETS === "1";
    if (!localProductionAllowed)
      throw new Error("Enable the loopback ticket-test exception to use HTTP in production.");
  }
  return new URL(
    "/api/tickets/verify/" + encodeURIComponent(verificationToken),
    base.origin,
  ).toString();
}

export async function ticketQrDataUrl(verificationToken: string) {
  return QRCode.toDataURL(verificationUrl(verificationToken), {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 256,
    color: { dark: "#141610", light: "#ffffff" },
  });
}

export async function renderRegistrationTicket(input: {
  verificationToken: string;
  publicId: string;
  fullName: string;
  presentation: RegistrationPresentation;
  isCancelled?: boolean;
}) {
  const { verificationToken, publicId, fullName, presentation } = input;
  const doc = await PDFDocument.create();
  const fonts = await embedTicketFonts(doc, [
    fullName,
    presentation.eventName,
    presentation.ticketName,
    presentation.venue,
  ]);
  doc.setTitle(presentation.eventName + " — EVENTRA ticket");
  doc.setSubject("Event registration ticket for " + fullName);
  doc.setCreator("EVENTRA");
  doc.setKeywords([fullName, presentation.eventName, presentation.ticketName]);
  const page = doc.addPage([720, 340]);
  const regular = fonts.regular;
  const bold = fonts.bold;
  const dark = rgb(0.055, 0.063, 0.055);
  const pale = rgb(0.94, 0.95, 0.91);
  const lime = rgb(0.72, 0.99, 0.40);
  const muted = rgb(0.63, 0.67, 0.61);
  page.drawRectangle({ x: 0, y: 0, width: 720, height: 340, color: dark });
  page.drawRectangle({
    x: 22,
    y: 22,
    width: 676,
    height: 296,
    borderColor: rgb(0.23, 0.27, 0.22),
    borderWidth: 1,
  });
  page.drawRectangle({ x: 22, y: 22, width: 7, height: 296, color: lime });
  page.drawText("eventra", { x: 50, y: 279, size: 18, font: bold, color: pale });
  page.drawText("TICKET / 01", { x: 50, y: 252, size: 8, font: regular, color: lime });
  page.drawText(
    input.isCancelled ? "EVENT CANCELLED · NOT VALID FOR ADMISSION" : "YOU'RE ON THE LIST",
    { x: 50, y: 215, size: 8, font: regular, color: input.isCancelled ? rgb(1, 0.52, 0.34) : muted },
  );

  const detailsNeedAttachment: string[] = [];
  const eventTitle = drawUnicodeBlock(page, presentation.eventName, {
    x: 50, y: 177, maxWidth: 410, maxSize: 25, minSize: 14,
    lineHeight: 20, maxLines: 2, fonts, color: pale,
  });
  if (eventTitle.truncated || eventTitle.unsupported || eventTitle.outlined) detailsNeedAttachment.push("Event: " + presentation.eventName);

  page.drawText("ATTENDEE", { x: 50, y: 129, size: 7, font: regular, color: muted });
  const attendee = drawUnicodeBlock(page, fullName, {
    x: 50, y: 107, maxWidth: 190, maxSize: 14, minSize: 9,
    lineHeight: 12, maxLines: 1, fonts, color: pale,
  });
  if (attendee.truncated || attendee.unsupported || attendee.outlined) detailsNeedAttachment.push("Attendee: " + fullName);

  page.drawText("PASS", { x: 270, y: 129, size: 7, font: regular, color: muted });
  const ticketName = drawUnicodeBlock(page, presentation.ticketName, {
    x: 270, y: 107, maxWidth: 185, maxSize: 12, minSize: 8,
    lineHeight: 11, maxLines: 2, fonts, color: pale,
  });
  if (ticketName.truncated || ticketName.unsupported || ticketName.outlined) detailsNeedAttachment.push("Ticket: " + presentation.ticketName);

  page.drawText("WHEN / WHERE", { x: 50, y: 70, size: 7, font: regular, color: muted });
  let date: string;
  try {
    date = new Intl.DateTimeFormat("en", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: presentation.timeZone,
      timeZoneName: "short",
    }).format(new Date(presentation.startsAt));
  } catch {
    date = new Date(presentation.startsAt).toISOString();
  }
  page.drawText(date, { x: 50, y: 52, size: 9, font: regular, color: pale, maxWidth: 330 });
  const venue = drawUnicodeBlock(page, presentation.venue || "Venue details on event page", {
    x: 50, y: 37, maxWidth: 350, maxSize: 8, minSize: 7,
    lineHeight: 9, maxLines: 2, fonts, color: pale,
  });
  if (venue.truncated || venue.unsupported || venue.outlined) detailsNeedAttachment.push("Venue: " + presentation.venue);

  page.drawLine({
    start: { x: 495, y: 32 },
    end: { x: 495, y: 308 },
    color: rgb(0.42, 0.46, 0.41),
    thickness: 1,
    dashArray: [3, 5],
  });
  for (let y = 42; y <= 298; y += 12)
    page.drawCircle({ x: 495, y, size: 2.5, color: dark });

  const qr = await QRCode.toBuffer(verificationUrl(verificationToken), {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 280,
    color: { dark: "#141610", light: "#ffffff" },
  });
  const png = await doc.embedPng(qr);
  page.drawRectangle({ x: 532, y: 89, width: 132, height: 132, color: rgb(1, 1, 1) });
  page.drawImage(png, { x: 542, y: 99, width: 112, height: 112 });
  page.drawText("SCAN TO VERIFY", { x: 550, y: 75, size: 7, font: regular, color: lime });
  page.drawText("REFERENCE", { x: 548, y: 54, size: 6, font: regular, color: muted });
  const reference = drawUnicodeBlock(page, publicId, {
    x: 548,
    y: 42,
    maxWidth: 140,
    maxSize: 6,
    minSize: 4.5,
    lineHeight: 7,
    maxLines: 2,
    fonts,
    color: pale,
  });
  if (reference.truncated) detailsNeedAttachment.push("Registration reference: " + publicId);
  if (detailsNeedAttachment.length) {
    page.drawText("Full original text in attached details.", {
      x: 520, y: 24, size: 6, font: regular, color: muted, maxWidth: 160,
    });
    const allDetails = [
      "EVENTRA ticket details",
      "Registration reference: " + publicId,
      "Attendee: " + fullName,
      "Event: " + presentation.eventName,
      "Ticket: " + presentation.ticketName,
      "Venue: " + presentation.venue,
      "",
      "The ticket shows a shortened value when text is too long for its printed field.",
      "This UTF-8 file preserves the original text exactly.",
    ].join("\n");
    await doc.attach(new TextEncoder().encode(allDetails), "eventra-ticket-details.txt", {
      mimeType: "text/plain",
      description: "Original Unicode attendee and event details",
    });
  }
  return doc.save();
}
