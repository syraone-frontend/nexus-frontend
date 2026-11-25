import { describe, it, expect } from "vitest";
import { domainPercent } from "../domainScore";

describe("domainPercent", () => {
  it("maps the 1-5 rating domains linearly", () => {
    expect(domainPercent("D1", 2.5)).toBe(50);
    expect(domainPercent("D5", 5)).toBe(100);
  });

  it("maps D2 thetas through the normal CDF, never negative", () => {
    expect(domainPercent("D2", 0)).toBe(50);
    expect(domainPercent("D2", -0.05)).toBe(48);
    expect(domainPercent("D2", 1)).toBe(84);
    expect(domainPercent("D2", -3)).toBe(0);
  });

  it("clamps out-of-range and missing values", () => {
    expect(domainPercent("D3", -0.4)).toBe(0);
    expect(domainPercent("D4", null)).toBe(0);
  });
});
