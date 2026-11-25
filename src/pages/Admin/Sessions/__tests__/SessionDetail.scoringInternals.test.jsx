import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { vi, describe, test, expect, beforeEach } from "vitest";
import "@/i18n";

vi.mock("@/api/sessions", () => ({
  getPipelineStatus: vi.fn(),
  getAssessmentBundle: vi.fn(() => Promise.resolve(null)),
  getSessionDetail: vi.fn(() => Promise.resolve({ status: "completed", candidate_name: "Test Candidate" })),
  voidSession: vi.fn(),
  resetSession: vi.fn(),
  reopenSession: vi.fn(),
  updateSession: vi.fn(),
  updateCandidate: vi.fn(),
}));
vi.mock("@/api/scoring", async (orig) => {
  const real = await orig();
  return {
    ...real,
    getScoringRun: vi.fn(() => Promise.resolve({ id: "r1", status: "completed" })),
    listExceptionFlags: vi.fn(() => Promise.resolve([])),
    getDomain6Scores: vi.fn(),
    rerunPipeline: vi.fn(() => Promise.resolve({ status: "complete", skipped_stages: [] })),
  };
});
vi.mock("@/store/confirmStore", () => ({ confirmDialog: vi.fn(() => Promise.resolve(true)) }));

import useAuthStore from "@/store/authStore";
import { getPipelineStatus } from "@/api/sessions";
import { rerunPipeline } from "@/api/scoring";
import SessionDetail from "../SessionDetail";

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: { role: "assessor" } });
  getPipelineStatus.mockResolvedValue({ status: "complete", scoring_run_id: "r1" });
});

describe("SessionDetail scoring internals", () => {
  test("re-running the pipeline refreshes the pipeline status", async () => {
    render(
      <MemoryRouter initialEntries={["/admin/sessions/s1"]}>
        <Routes>
          <Route path="/admin/sessions/:sessionId" element={<SessionDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: /re-run pipeline/i }));
    await waitFor(() => expect(rerunPipeline).toHaveBeenCalledWith("s1"));
    await waitFor(() => expect(getPipelineStatus).toHaveBeenCalledTimes(2));
  });
});
