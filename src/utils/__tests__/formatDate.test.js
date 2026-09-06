import { describe, it, expect } from "vitest";
import { formatDate, formatDateTime } from "../formatDate";

// User management formatted every row with a hardcoded 'en-US' locale, so the
// Users table showed "Jul 13, 2026" in Arabic while other pages showed
// "١٣ يوليو ٢٠٢٦".
const ISO = "2026-07-13T09:40:00Z";

describe("formatDate", () => {
  it("formats in Arabic when the language is ar", () => {
    const out = formatDate(ISO, "ar");
    expect(out).toMatch(/[؀-ۿ]/); // contains Arabic script
    expect(out).not.toMatch(/Jul/);
  });

  it("formats in English when the language is en", () => {
    expect(formatDate(ISO, "en")).toMatch(/Jul/);
  });

  it("treats regional Arabic tags as Arabic", () => {
    expect(formatDate(ISO, "ar-EG")).toMatch(/[؀-ۿ]/);
  });

  it("returns the placeholder for a missing value", () => {
    expect(formatDate(null, "ar")).toBe("--");
    expect(formatDate(undefined, "en")).toBe("--");
  });

  it("returns the placeholder for an unparseable value", () => {
    expect(formatDate("not-a-date", "en")).toBe("--");
  });
});

describe("formatDateTime", () => {
  it("includes a time component", () => {
    expect(formatDateTime(ISO, "en")).toMatch(/\d{1,2}:\d{2}/);
  });

  it("returns null for a missing value so callers can hide the row", () => {
    expect(formatDateTime(null, "en")).toBeNull();
  });
});
