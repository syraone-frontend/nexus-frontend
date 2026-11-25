import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { vi, describe, test, expect, beforeAll, beforeEach } from "vitest";
import i18n from "@/i18n";

beforeAll(() => {
  i18n.changeLanguage("en");
});

// Mock the API module before importing the component
// The role-contexts panel loads its own data; keep it off the network
vi.mock("@/api/insightFeed", async (importOriginal) => ({ ...(await importOriginal()), getSessionInsightFeed: vi.fn(() => Promise.resolve({ feed: [] })) }));
vi.mock("@/api/contexts", () => ({ listContextsForSession: vi.fn(() => Promise.resolve([])), getContext: vi.fn(), completenessPct: () => 0, CONTEXT_SCALE_FIELDS: [] }));
vi.mock("@/api/sessions", () => ({
  getPipelineStatus: vi.fn(),
  getAssessmentBundle: vi.fn(),
  getSessionDetail: vi.fn(),
}));

import { getPipelineStatus, getAssessmentBundle, getSessionDetail } from "@/api/sessions";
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
  session_id: "abc-123",
  pipeline_run: {
    id: "run-pipeline-1",
    status: "complete",
    started_at: "2024-01-01T00:00:00Z",
    completed_at: "2024-01-01T00:01:00Z",
    skipped_stages: [],
  },
  person_profile: {
    scoring_run_id: "run-scoring-1",
    domains: [
      { domain_id: "D1", score: 72.4, confidence: 0.88 },
    ],
    dimensions: [
      { dimension_id: "D1-INT", domain_id: "D1", score: 75.2, sem: 4.1, flags: [] },
    ],
    governance: { dif_flags: [], quarantined_dimensions: [] },
  },
  domain6: {
    run_id: "run-d6-1",
    context_source: "existing",
    primary: { cai: 82.1, dii: 74.6 },
    secondary: { afi: 3.1, ecfi: 2.8, sii: 3.0, ddi: 2.5, pdri: 2.9, ecsi: 3.2 },
    confidence: "high",
  },
  role_fit: {
    run_id: "run-rf-1",
    blueprint_id: "bp-senior-eng",
    blueprint_title: "Senior Engineer",
    validity_tier: "selection_ready",
    overall_fit_score: 0.84,
    fit_band: "strong",
    dimensions: [
      { dimension_id: "D1-INT", candidate: 0.75, target: 0.85, fit: 0.90, weight: 1.4 },
    ],
  },
  governance_flags: { validity_tier: null, latest_gate_report_id: null },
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
    // status kept as not_started so the overview badge text never collides
    // with the pipeline pill's "COMPLETE" that these tests assert on.
    getSessionDetail.mockResolvedValue({
      status: "not_started",
      use_case: "developmental",
      candidate_name: "Test Candidate",
      candidate_email: "cand@example.com",
      form_name: "Test Form",
      form_version: "1.0.0",
      total_items: 10,
      answered_items: 0,
      started_at: null,
      completed_at: null,
      last_activity: null,
    });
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
