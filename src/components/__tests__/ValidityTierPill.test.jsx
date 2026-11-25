import { render, screen } from "@testing-library/react";
import { beforeEach } from "vitest";

import i18n from "@/i18n";
import { ValidityTierPill } from "../ValidityTierPill";

beforeEach(() => {
  i18n.changeLanguage("en");
});

test("selection_ready renders its label", () => {
  render(<ValidityTierPill tier="selection_ready" />);
  expect(screen.getByText(/SELECTION READY/i)).toBeInTheDocument();
});

test("advisory_only renders its label", () => {
  render(<ValidityTierPill tier="advisory_only" />);
  expect(screen.getByText(/ADVISORY ONLY/i)).toBeInTheDocument();
});

test("blocked renders its label", () => {
  render(<ValidityTierPill tier="blocked" />);
  expect(screen.getByText(/NOT SELECTION-READY/i)).toBeInTheDocument();
});

test("null tier renders nothing", () => {
  const { container } = render(<ValidityTierPill tier={null} />);
  expect(container).toBeEmptyDOMElement();
});

test("unknown tier renders nothing", () => {
  const { container } = render(<ValidityTierPill tier="what" />);
  expect(container).toBeEmptyDOMElement();
});
