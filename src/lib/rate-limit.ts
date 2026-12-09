import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { withSqliteWriteQueue } from "@/lib/sqlite-write-queue";
import { clientAddress, trustedAddressUnavailable } from "./trusted-client-address";

export { clientAddress } from "./trusted-client-address";

let lastCleanup = Date.now();
let warnedAboutTrustedProxy = false;

export async function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
) {
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);
  const keyHash = createHash("sha256").update(key).digest("hex");
  try {
    const rows = await withSqliteWriteQueue("database", async () => {
      const result = await db.$queryRaw<
        Array<{ count: number; resetAt: Date | string }>
      >(Prisma.sql`
        INSERT INTO "RateLimitBucket" ("keyHash", "count", "resetAt")
        VALUES (${keyHash}, 1, ${resetAt})
        ON CONFLICT ("keyHash") DO UPDATE SET
          "count" = CASE WHEN "RateLimitBucket"."resetAt" <= ${now} THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
          "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" <= ${now} THEN ${resetAt} ELSE "RateLimitBucket"."resetAt" END
        RETURNING "count", "resetAt"
      `);
      if (now.getTime() - lastCleanup > 60_000) {
        lastCleanup = now.getTime();
        await db.rateLimitBucket.deleteMany({ where: { resetAt: { lte: now } } });
      }
      return result;
    });
    const row = rows[0];
    if (!row)
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil(windowMs / 1000)),
      };
    const bucketReset =
      row.resetAt instanceof Date ? row.resetAt : new Date(row.resetAt);
    return row.count <= limit
      ? { allowed: true, retryAfterSeconds: 0 }
      : {
          allowed: false,
          retryAfterSeconds: Math.max(
            1,
            Math.ceil((bucketReset.getTime() - now.getTime()) / 1000),
          ),
        };
  } catch {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(windowMs / 1000)),
    };
  }
}

export async function consumeTrustedAddressLimit(
  key: string,
  request: Request,
  limit: number,
  windowMs: number,
) {
  const address = clientAddress(request);
  if (address) return consumeRateLimit(`${key}:${address}`, limit, windowMs);
  if (trustedAddressUnavailable(request)) {
    if (!warnedAboutTrustedProxy) {
      warnedAboutTrustedProxy = true;
      console.error(
        "Trusted proxy IP configuration is missing or invalid; address-limited request denied.",
      );
    }
    return {
      allowed: false,
      retryAfterSeconds: 0,
      unavailable: true as const,
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}
