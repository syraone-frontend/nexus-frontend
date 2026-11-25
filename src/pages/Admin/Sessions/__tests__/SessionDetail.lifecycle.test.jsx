import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { vi, describe, test, expect, beforeEach } from "vitest";
import "@/i18n";

// The role-contexts panel loads its own data; keep it off the network
vi.mock("@/api/contexts", () => ({ listContextsForSession: vi.fn(() => Promise.resolve([])), getContext: vi.fn(), completenessPct: () => 0, CONTEXT_SCALE_FIELDS: [] }));
vi.mock("@/api/sessions", () => ({
  getPipelineStatus: vi.fn(() => Promise.resolve({ stages: [] })),
  getAssessmentBundle: vi.fn(() => Promise.resolve(null)),
  getSessionDetail: vi.fn(),
  voidSession: vi.fn(() => Promise.resolve({})),
  resetSession: vi.fn(() => Promise.resolve({})),
  reopenSession: vi.fn(() => Promise.resolve({})),
  updateSession: vi.fn(),
  updateCandidate: vi.fn(),
}));
vi.mock("@/store/confirmStore", () => ({ confirmDialog: vi.fn() }));

import { getSessionDetail, voidSession, resetSession } from "@/api/sessions";
import { confirmDialog } from "@/store/confirmStore";
import SessionDetail from "../SessionDetail";

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={["/admin/sessions/s1"]}>
      <Routes>
        <Route path="/admin/sessions/:sessionId" element={<SessionDetail />} />
        <Route path="/admin/sessions" element={<div>SESSIONS LIST</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  getSessionDetail.mockResolvedValue({ status: "in_progress", candidate_name: "Test Candidate" });
});

// F-23: Delete and Reset used window.confirm; they now ask through the in-app dialog.
describe("SessionDetail destructive actions", () => {
  test("Delete asks first and only deletes after confirming", async () => {
    confirmDialog.mockResolvedValue(true);
    renderDetail();

    fireEvent.click(await screen.findByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(voidSession).toHaveBeenCalledWith("s1"));
    expect(confirmDialog).toHaveBeenCalledWith(expect.stringMatching(/delete/i), { destructive: true });
    expect(await screen.findByText("SESSIONS LIST")).toBeInTheDocument();
  });

  test("cancelling Reset keeps the session's responses", async () => {
    confirmDialog.mockResolvedValue(false);
    renderDetail();

    fireEvent.click(await screen.findByRole("button", { name: /^reset$/i }));

    await waitFor(() => expect(confirmDialog).toHaveBeenCalled());
    expect(resetSession).not.toHaveBeenCalled();
  });
});
