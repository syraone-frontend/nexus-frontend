import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom';
import '@/i18n';

vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(), post: vi.fn() },
  translateError: () => null,
}));
vi.mock('@/api/sessionReport', () => ({
  getBestSessionReport: vi.fn(),
  dedupeReportsBySession: (r) => r,
}));

import api from '@/lib/http';
import { getBestSessionReport } from '@/api/sessionReport';
import DevelopmentPlan from '../DevelopmentPlan';

const REPORT = {
  layer_a: { subject_name: 'Sam' },
  layer_b: { dimensions: [{ dimension_id: 'D1-CE', standardized_score: 40 }] },
};

function GoToB() {
  const navigate = useNavigate();
  return <button type="button" onClick={() => navigate('/dev-plan/B')}>GO B</button>;
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <GoToB />
      <Routes>
        <Route path="/dev-plan/:sessionId" element={<DevelopmentPlan />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  getBestSessionReport.mockResolvedValue(REPORT);
  api.get.mockImplementation((url) => {
    if (url === '/dev-plans/mine/A') {
      return Promise.resolve({ data: { id: 'pA', horizon_days: 90, entries: { 'D1-CE': { actions: [], notes: 'notes for A' } } } });
    }
    return Promise.reject({ response: { status: 404 } });
  });
  api.post.mockResolvedValue({ data: { id: 'saved' } });
});

// F-09: switching session kept the previous session's plan on screen, and a
// pending autosave was dropped (or, after the next edit, written to the new session).
describe('DevelopmentPlan across sessions', () => {
  it('saves a pending edit to the original session and opens the next one empty', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderAt('/dev-plan/A');
      const notes = await screen.findByDisplayValue('notes for A');

      fireEvent.change(notes, { target: { value: 'edited A' } });
      // Leave before the 800 ms debounce fires
      fireEvent.click(screen.getByText('GO B'));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });

      expect(api.post).toHaveBeenCalledTimes(1);
      expect(api.post).toHaveBeenCalledWith('/dev-plans', expect.objectContaining({
        session_id: 'A',
        entries: { 'D1-CE': { actions: [], notes: 'edited A' } },
      }));
      expect(screen.queryByDisplayValue('edited A')).not.toBeInTheDocument();
      expect(screen.queryByDisplayValue('notes for A')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('autosaves once after the debounce and does not re-post on unmount', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { unmount } = renderAt('/dev-plan/A');
      fireEvent.change(await screen.findByDisplayValue('notes for A'), { target: { value: 'edited A' } });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(900);
      });

      expect(api.post).toHaveBeenCalledTimes(1);
      expect(await screen.findByText(/saved/i)).toBeInTheDocument();

      unmount();
      expect(api.post).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
