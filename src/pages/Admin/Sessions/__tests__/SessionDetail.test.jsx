import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { vi, describe, test, expect, beforeEach } from "vitest";

// Mock the API module before importing the component
vi.mock("@/api/sessions", () => ({
  getPipelineStatus: vi.fn(),
  getAssessmentBundle: vi.fn(),
}));

import { getPipelineStatus, getAssessmentBundle } from "@/api/sessions";
import SessionDetail from "../SessionDetail";

// ── Fixtures ──────────────────────────────────────────────────────────

const mockPipelineStatus = {
  status: "complete",
  scoring_run_id: "run-scoring-1",
  domain6_run_id: "run-d6-1",
  role_fit_run_id: "run-rf-1",
  skipped_stages: [],
};

const mockBundle = {
  pipeline_run: {
    status: "complete",
    skipped_stages: [],
  },
  scoring: {
    domains: [
      { domain_id: "D1", score: 0.72, confidence: 0.88, sem: 0.05 },
    ],
    dimensions: [
      { dimension_id: "D1_1", score: 0.65, confidence: 0.80, sem: 0.06 },
    ],
  },
  domain6: {
    cai: 3.4,
    cai_label: "Moderately Aligned",
    dii: 2.1,
    dii_label: "Developing",
    afi: 3.1,
    ecfi: 2.8,
    sii: 3.0,
    ddi: 2.5,
    pdri: 2.9,
    ecsi: 3.2,
    confidence: 0.91,
  },
  role_fit: {
    blueprint_title: "Senior Engineer",
    overall_fit: 0.78,
    fit_band: "STRONG",
    validity_tier: "HIGH",
    dimensions: [
      { dimension_id: "D1_1", candidate: 0.65, target: 0.70, fit: 0.93, weight: 0.25 },
    ],
  },
};

// ── Helper ────────────────────────────────────────────────────────────

function renderSessionDetail(sessionId = "abc-123") {
  return render(
    <MemoryRouter initialEntries={[`/admin/sessions/${sessionId}`]}>
      <Routes>
        <Route path="/admin/sessions/:sessionId" element={<SessionDetail />} />
      </Routes>
    </MemoryRouter>
  );
}

// ── Tests ──────────────────────────────────────────────────────────────

describe("SessionDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("1. Both loaded — renders pipeline tier and bundle section labels", async () => {
    getPipelineStatus.mockResolvedValue(mockPipelineStatus);
    getAssessmentBundle.mockResolvedValue(mockBundle);

    renderSessionDetail("abc-123");

    // Pipeline status pill should appear
    await waitFor(() =>
      expect(screen.getByText(/COMPLETE/i)).toBeInTheDocument()
    );

    // All three bundle summary labels should be visible.
    // PipelineStatus also renders "DOMAIN 6" and "ROLE-FIT" as stage labels,
    // so use getAllByText to avoid "multiple elements" errors.
    expect(screen.getByText(/Person profile/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Domain 6/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Role-Fit/i).length).toBeGreaterThanOrEqual(1);
  });

  test("2. Pipeline 404 — shows 'not run yet' message; bundle still renders", async () => {
    const err404 = { response: { status: 404 } };
    getPipelineStatus.mockRejectedValue(err404);
    getAssessmentBundle.mockResolvedValue(mockBundle);

    renderSessionDetail("abc-123");

    await waitFor(() =>
      expect(
        screen.getByText(/Pipeline has not run yet/i)
      ).toBeInTheDocument()
    );

    // Bundle section must still render (error isolation)
    expect(screen.getByText(/Person profile/i)).toBeInTheDocument();
    expect(screen.getByText(/Domain 6/i)).toBeInTheDocument();
    expect(screen.getByText(/Role-Fit/i)).toBeInTheDocument();
  });

  test("3. Bundle generic error — pipeline renders; 'Could not load bundle.' visible", async () => {
    getPipelineStatus.mockResolvedValue(mockPipelineStatus);
    const genericErr = new Error("Network error");
    getAssessmentBundle.mockRejectedValue(genericErr);

    renderSessionDetail("abc-123");

    // Pipeline status should render
    await waitFor(() =>
      expect(screen.getByText(/COMPLETE/i)).toBeInTheDocument()
    );

    // Bundle error message must appear
    expect(screen.getByText(/Could not load bundle\./i)).toBeInTheDocument();
  });
});
