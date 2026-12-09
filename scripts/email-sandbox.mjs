import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SMTPServer } from "smtp-server";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const captureDirectory = path.join(root, "work", "email-captures");
await mkdir(captureDirectory, { recursive: true });

const server = new SMTPServer({
  name: "eventra-local-sandbox",
  authOptional: true,
  disabledCommands: ["STARTTLS", "AUTH"],
  size: 1_000_000,
  onConnect(session, callback) {
    const address = session.remoteAddress.replace(/^::ffff:/, "");
    if (!address.startsWith("127.") && address !== "::1")
      return callback(new Error("This email sandbox accepts loopback connections only."));
    callback();
  },
  onData(stream, _session, callback) {
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on("error", () => callback(new Error("Could not capture email.")));
    stream.on("end", async () => {
      try {
        const id = randomUUID();
        const filename = `${new Date().toISOString().replace(/[:.]/g, "-")}-${id}.eml`;
        await writeFile(path.join(captureDirectory, filename), Buffer.concat(chunks), { flag: "wx" });
        console.info(`Captured message: ${path.join(captureDirectory, filename)}`);
        callback(null, `Captured as ${id}`);
      } catch {
        callback(new Error("Could not capture email."));
      }
    });
  },
});

server.listen(2525, "127.0.0.1", () => {
  console.info("EVENTRA local SMTP capture listening at 127.0.0.1:2525 (no external delivery).");
  console.info(`Captured .eml messages are stored in ${captureDirectory}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
