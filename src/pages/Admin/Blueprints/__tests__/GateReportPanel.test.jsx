import { beforeAll } from "vitest";
import { render, screen } from "@testing-library/react";
import i18n from "@/i18n";
import { GateReportPanel } from "../GateReportPanel";

beforeAll(() => {
  i18n.changeLanguage("en");
});

const report = {
  overall_passed: false,
  validity_tier: "blocked",
  checks: [
    { name: "relevance",        passed: true,  severity: "blocking",      details: { mean: 0.8 }, remediation: null },
    { name: "two_source",       passed: true,  severity: "blocking",      details: { count: 2 }, remediation: null },
    { name: "rationale",        passed: false, severity: "blocking",      details: { missing: ["D2"] }, remediation: "Fill rationale for D2." },
    { name: "agreement",        passed: false, severity: "blocking",      details: { mean_A: 0.3 }, remediation: "Add reviewers." },
    { name: "evidence_quality", passed: true,  severity: "downgrade",     details: { E: 0.42 }, remediation: "Below operational threshold." },
  ],
  relevance_mean: 0.8,
  agreement_mean: 0.3,
  evidence_quality_e: 0.42,
  evidence_source_count: 2,
  rationale_coverage: 0.5,
};

test("renders a PASS/FAIL badge for each check", () => {
  render(<GateReportPanel report={report} />);
  expect(screen.getAllByText(/\bFAIL\b/i)).toHaveLength(2);
  // 3 checks passed; one of those (evidence_quality) should show WARN when E < 0.5 and severity=downgrade
  expect(screen.getAllByText(/\bPASS\b/i)).toHaveLength(2);
  expect(screen.getByText(/\bWARN\b/i)).toBeInTheDocument();
});

test("shows remediation text for failing checks", () => {
  render(<GateReportPanel report={report} />);
  expect(screen.getByText(/Fill rationale for D2/)).toBeInTheDocument();
  expect(screen.getByText(/Add reviewers/)).toBeInTheDocument();
});

test("shows the validity tier pill", () => {
  render(<GateReportPanel report={report} />);
  expect(screen.getByText(/NOT SELECTION-READY/i)).toBeInTheDocument();
});

test("shows loading state", () => {
  render(<GateReportPanel loading />);
  expect(screen.getByText(/running gate check/i)).toBeInTheDocument();
});

test("renders nothing significant without a report or loading", () => {
  const { container } = render(<GateReportPanel />);
  // Should still render the header "Verification Gates" but no check rows
  expect(container.textContent).toMatch(/Verification Gates/);
  expect(screen.queryByText(/\bPASS\b|\bFAIL\b|\bWARN\b/i)).toBeNull();
});
