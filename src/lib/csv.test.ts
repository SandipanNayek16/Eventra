import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";

describe("CSV output", () => {
  it("quotes cells and doubles embedded quotes", () => {
    expect(csvCell('A "quoted" name')).toBe('"A ""quoted"" name"');
  });

  it("neutralizes spreadsheet formula prefixes", () => {
    expect(csvCell("=HYPERLINK(\"https://example.test\")")).toBe(
      "\"'=HYPERLINK(\"\"https://example.test\"\")\"",
    );
    expect(csvCell("  @SUM(A1:A2)")).toBe('"\'  @SUM(A1:A2)"');
  });

  it("uses CRLF between rows", () => {
    expect(toCsv([["Name", "Email"], ["Ada", "ada@example.test"]])).toBe(
      '"Name","Email"\r\n"Ada","ada@example.test"',
    );
  });
});
