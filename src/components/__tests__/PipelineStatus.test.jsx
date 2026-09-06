import { render, screen } from "@testing-library/react";
import { beforeEach } from "vitest";

import i18n from "@/i18n";
import { PipelineStatus } from "../PipelineStatus";

beforeEach(() => {
  i18n.changeLanguage("en");
});

const complete = {
  status: "complete",
  scoring_run_id: "s1",
  domain6_run_id: "d1",
  role_fit_run_id: "r1",
  skipped_stages: [],
};

const partial = {
  status: "partial",
  scoring_run_id: "s1",
  domain6_run_id: null,
  role_fit_run_id: null,
  skipped_stages: [
    { stage: "domain6", reason: "no_blueprint_no_context" },
    { stage: "role_fit", reason: "no_blueprint" },
  ],
};

test("complete: shows COMPLETE pill", () => {
  render(<PipelineStatus status={complete} />);
  expect(screen.getByText(/COMPLETE/i)).toBeInTheDocument();
});

test("complete: all three stages show done state", () => {
  const { container } = render(<PipelineStatus status={complete} />);
  // The three checks should each be present in the rendered output
  expect(container.querySelectorAll(".ps-stage--done").length).toBe(3);
});

test("partial: shows PARTIAL pill and skipped reasons", () => {
  render(<PipelineStatus status={partial} />);
  expect(screen.getByText(/PARTIAL/i)).toBeInTheDocument();
  // Reasons are translated, not the raw backend codes.
  expect(screen.getByText("No blueprint or context form")).toBeInTheDocument();
  expect(screen.getByText("No blueprint linked")).toBeInTheDocument();
  expect(screen.queryByText(/no_blueprint/)).not.toBeInTheDocument();
});

test("null status renders nothing", () => {
  const { container } = render(<PipelineStatus status={null} />);
  expect(container).toBeEmptyDOMElement();
});
