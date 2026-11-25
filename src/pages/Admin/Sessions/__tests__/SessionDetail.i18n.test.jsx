import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { vi, describe, test, expect, beforeEach, afterAll } from "vitest";
import i18n from "@/i18n";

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

function renderSessionDetail() {
  return render(
    <MemoryRouter initialEntries={["/admin/sessions/abc-123"]}>
      <Routes>
        <Route path="/admin/sessions/:sessionId" element={<SessionDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("SessionDetail — Arabic", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getPipelineStatus.mockRejectedValue({ response: { status: 404 } });
    getAssessmentBundle.mockRejectedValue({ response: { status: 404 } });
    getSessionDetail.mockResolvedValue({
      status: "in_progress",
      use_case: "developmental",
      candidate_name: "Test Candidate",
      candidate_email: "cand@example.com",
      form_name: "Test Form",
      form_version: "1.0.0",
      total_items: 33,
      answered_items: 33,
      started_at: null,
      completed_at: null,
      last_activity: null,
    });
  });

  afterAll(async () => { await i18n.changeLanguage("en"); });

  test("renders the overview labels in Arabic, not the English defaultValue", async () => {
    await i18n.changeLanguage("ar");
    renderSessionDetail();

    // "المرشّح" labels both the overview cell and the Manage panel field.
    await waitFor(() => expect(screen.getAllByText("المرشّح").length).toBeGreaterThanOrEqual(1));
    expect(screen.getByText("التقييم")).toBeInTheDocument();
    expect(screen.getAllByText("حالة الاستخدام").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("التقدّم")).toBeInTheDocument();
    expect(screen.getByText("كل الجلسات")).toBeInTheDocument();

    // The English fallbacks must be gone.
    expect(screen.queryByText("Candidate")).not.toBeInTheDocument();
    expect(screen.queryByText("Use case")).not.toBeInTheDocument();
    expect(screen.queryByText("All sessions")).not.toBeInTheDocument();
  });

  test("renders the answered-items count as Arabic text, not a bidi-scrambled English string", async () => {
    await i18n.changeLanguage("ar");
    renderSessionDetail();

    // Was "33 of 33 items", which RTL reordering rendered as "of 33 items 33".
    await waitFor(() =>
      expect(screen.getByText("33 من 33 عنصرًا")).toBeInTheDocument(),
    );
  });

  test("translates the pipeline skip reason instead of showing the raw code", async () => {
    getPipelineStatus.mockReset();
    getPipelineStatus.mockResolvedValue({
      status: "partial",
      scoring_run_id: "run-1",
      domain6_run_id: "run-2",
      role_fit_run_id: null,
      skipped_stages: [{ stage: "role_fit", reason: "blueprint_not_approved" }],
    });

    await i18n.changeLanguage("ar");
    renderSessionDetail();

    await waitFor(() =>
      expect(screen.getByText("مواصفات الدور غير معتمدة")).toBeInTheDocument(),
    );
    expect(screen.queryByText("blueprint_not_approved")).not.toBeInTheDocument();
  });

  test("translates the role-fit confidence band instead of leaving it English", async () => {
    getAssessmentBundle.mockReset();
    getAssessmentBundle.mockResolvedValue({
      session_id: "abc-123",
      role_fit: {
        run_id: "run-rf-1",
        blueprint_id: "bp-1",
        blueprint_title: "Senior Engineer",
        validity_tier: "selection_ready",
        overall_fit_score: 0.84,
        fit_band: "strong",
        confidence: "High", // the API capitalises this
        dimensions: [],
      },
    });

    await i18n.changeLanguage("ar");
    renderSessionDetail();

    await waitFor(() =>
      expect(screen.getByText(/الثقة: عالٍ/)).toBeInTheDocument(),
    );
  });

  test("translates the domain-6 confidence band too", async () => {
    getAssessmentBundle.mockReset();
    getAssessmentBundle.mockResolvedValue({
      session_id: "abc-123",
      domain6: {
        run_id: "run-d6-1",
        context_source: "existing",
        primary: { cai: 82.1, dii: 74.6 },
        secondary: { afi: 3.1, ecfi: 2.8, sii: 3.0, ddi: 2.5, pdri: 2.9, ecsi: 3.2 },
        confidence: "High",
      },
    });

    await i18n.changeLanguage("ar");
    renderSessionDetail();

    await waitFor(() => expect(screen.getByText(/الثقة: عالٍ/)).toBeInTheDocument());
    expect(screen.queryByText(/الثقة: High/)).not.toBeInTheDocument();
  });

  test("translates the use-case dropdown options instead of showing raw enums", async () => {
    await i18n.changeLanguage("ar");
    renderSessionDetail();

    await waitFor(() => expect(screen.getAllByText("المرشّح").length).toBeGreaterThanOrEqual(1));

    const options = Array.from(document.querySelectorAll("option")).map((o) => o.textContent);
    expect(options).toContain("تطوير");
    expect(options).not.toContain("developmental");
    expect(options).not.toContain("hiring support validated blueprint");
  });
});
