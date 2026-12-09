import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "docs", "screenshots");
await mkdir(output, { recursive: true });
const captures = [
  {
    input: "outputs/eventra-production-audit/screenshots/marketing-1440.png",
    output: "marketing.webp",
    height: 880,
  },
  {
    input: "outputs/eventra-production-audit/screenshots/dashboard-1440.png",
    output: "dashboard.webp",
    height: 820,
  },
  {
    input: "outputs/eventra-builder-review/desktop-page-builder.png",
    output: "page-builder.webp",
    height: 820,
  },
  {
    input: "outputs/eventra-production-audit/screenshots/public-event-1440.png",
    output: "public-event.webp",
    height: 880,
  },
  {
    input: "outputs/eventra-builder-review/analytics-desktop.png",
    output: "analytics.webp",
    height: 820,
  },
];

for (const capture of captures) {
  await sharp(path.join(root, capture.input))
    .resize({ width: 1200, height: capture.height, fit: "cover", position: "top" })
    .webp({ quality: 78, effort: 5 })
    .toFile(path.join(output, capture.output));
}
console.info(`Prepared ${captures.length} compressed README screenshots in ${output}.`);
