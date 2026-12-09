import { describe, expect, it } from "vitest";
import path from "node:path";
import { assertAllowedDatabase, assertUniqueTestDatabase, resolveSQLiteUrl } from "./database-safety.mjs";

describe("database safety guards", () => {
  it("accepts only the exact development and demo paths for migration commands", () => {
    const development = assertAllowedDatabase("file:./dev.db", ["dev.db"]);
    const demo = assertAllowedDatabase("file:./demo.db", ["demo.db"]);
    expect(path.basename(development)).toBe("dev.db");
    expect(path.basename(demo)).toBe("demo.db");
    expect(path.basename(path.dirname(development))).toBe("prisma");
  });

  it("rejects remote databases, unapproved paths, and paths outside prisma", () => {
    expect(() => resolveSQLiteUrl("postgresql://example.invalid/database")).toThrow(/only explicitly identified SQLite/);
    expect(() => assertAllowedDatabase("file:./test.db", ["dev.db"])).toThrow(/unapproved database target/);
    expect(() => resolveSQLiteUrl("file:../../important.db")).toThrow(/must stay under prisma/);
  });

  it("requires a unique dedicated E2E database instead of a shared test file", () => {
    expect(() => assertUniqueTestDatabase("file:./test.db", "eventra-e2e-")).toThrow(/unique/);
    expect(() => assertUniqueTestDatabase("file:./eventra-e2e-01234567-89ab-cdef-0123-456789abcdef.db", "eventra-e2e-")).not.toThrow();
  });
});
