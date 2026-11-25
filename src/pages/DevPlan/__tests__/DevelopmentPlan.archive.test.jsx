import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '@/i18n';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me', role: 'assessor' } }) }));
vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn(() => Promise.resolve(true)) }));
vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
  translateError: () => null,
}));
vi.mock('@/api/sessionReport', () => ({
  getBestSessionReport: vi.fn(),
  dedupeReportsBySession: (r) => r,
}));

import api from '@/lib/http';
import { getBestSessionReport } from '@/api/sessionReport';
import DevelopmentPlan from '../DevelopmentPlan';

const PLAN = { id: 'pA', session_id: 'A', author_id: 'me', horizon_days: 90, entries: { 'D1-CE': { actions: [], notes: 'notes for A' } }, updated_at: '2026-11-01T10:00:00Z' };

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => {
  vi.clearAllMocks();
  getBestSessionReport.mockResolvedValue({
    layer_a: { subject_name: 'Sam' },
    layer_b: { dimensions: [{ dimension_id: 'D1-CE', standardized_score: 40 }] },
  });
  api.get.mockImplementation((url) => {
    if (url === '/dev-plans/mine/A') return Promise.resolve({ data: PLAN });
    if (url === '/dev-plans/session/A') return Promise.resolve({ data: [PLAN] });
    return Promise.reject({ response: { status: 404 } });
  });
  api.delete.mockResolvedValue({ data: { ok: true } });
});

describe('DevelopmentPlan + session plan list', () => {
  it('clears the editor when the user archives their own plan, so it is not re-created', async () => {
    render(
      <MemoryRouter initialEntries={['/dev-plan/A']}>
        <Routes><Route path="/dev-plan/:sessionId" element={<DevelopmentPlan />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByDisplayValue('notes for A')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/dev-plans/pA'));
    await waitFor(() => expect(screen.queryByDisplayValue('notes for A')).not.toBeInTheDocument());
    expect(api.post).not.toHaveBeenCalled();
  });
});
