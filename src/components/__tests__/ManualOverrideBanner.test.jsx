import { render, screen } from "@testing-library/react";
import { beforeEach } from "vitest";

import i18n from "@/i18n";
import { ManualOverrideBanner } from "../ManualOverrideBanner";

beforeEach(() => {
  i18n.changeLanguage("en");
});

test("renders engine-specific label", () => {
  render(<ManualOverrideBanner engine="domain6" />);
  expect(screen.getByText(/Domain 6 compute is a manual override/)).toBeInTheDocument();
});

test("falls back to generic label for unknown engine", () => {
  render(<ManualOverrideBanner engine="nonsense" />);
  expect(screen.getByText(/This page is a manual override/)).toBeInTheDocument();
});

test("falls back to generic label when no engine prop", () => {
  render(<ManualOverrideBanner />);
  expect(screen.getByText(/This page is a manual override/)).toBeInTheDocument();
});
