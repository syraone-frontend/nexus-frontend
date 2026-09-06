import { describe, it, expect, afterAll } from "vitest";
import { render, screen } from "@testing-library/react";
import i18n from "@/i18n";
import { OutputStateBadge, ValidityBadge } from "../common/GovernanceChips";

// These chips carried hardcoded English label maps, so the reports list showed
// "Valid" / "Pass with Limits" on all 92 rows regardless of language.
describe("governance chips", () => {
  afterAll(async () => { await i18n.changeLanguage("en"); });

  it("renders validity states in Arabic", async () => {
    await i18n.changeLanguage("ar");
    render(<ValidityBadge state="PASS_WITH_LIMITS" />);
    expect(screen.getByText("مقبول بحدود")).toBeInTheDocument();
    expect(screen.queryByText(/Pass with Limits/i)).not.toBeInTheDocument();
  });

  it("renders output states in Arabic", async () => {
    await i18n.changeLanguage("ar");
    render(<OutputStateBadge state="VISIBLE_WITH_CAUTION" />);
    expect(screen.getByText("ظاهر بحذر")).toBeInTheDocument();
  });

  it("renders English when the language is English", async () => {
    await i18n.changeLanguage("en");
    render(<ValidityBadge state="VALID" />);
    expect(screen.getByText("Valid")).toBeInTheDocument();
  });

  it("falls back to the raw state for an unknown code", async () => {
    await i18n.changeLanguage("ar");
    render(<ValidityBadge state="BRAND_NEW_STATE" />);
    expect(screen.getByText("BRAND NEW STATE")).toBeInTheDocument();
  });
});
