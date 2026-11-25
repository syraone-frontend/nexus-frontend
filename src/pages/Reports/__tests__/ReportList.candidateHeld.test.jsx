import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n';

const navigateSpy = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateSpy };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'candidate', full_name: 'Cand' } }) }));
const row = (id, extra) => ({ id, audience_type: 'candidate', report_language: 'en', ...extra });
vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn((url) => {
      if (url === '/sessions/my/sessions') {
        const at = (d) => new Date(Date.UTC(2026, 10, d)).toISOString();
        return Promise.resolve({ data: [
          { id: 'held', status: 'completed', use_case: 'developmental', completed_at: at(1) },
          { id: 'invalid', status: 'completed', use_case: 'developmental', completed_at: at(2) },
          { id: 'released', status: 'completed', use_case: 'developmental', completed_at: at(3) },
        ] });
      }
      const data = {
        '/reports/session/held': [row('rH', {
          validity_state: 'PASS_WITH_LIMITS', release_decision: 'restricted_pending_review', human_review_required: true,
        })],
        '/reports/session/invalid': [row('rI', { validity_state: 'VALID_BUT_UNINTERPRETABLE', release_decision: 'auto_release' })],
        '/reports/session/released': [row('rR', { validity_state: 'PASS_WITH_LIMITS', release_decision: 'auto_release' })],
      }[url];
      return Promise.resolve({ data: data || [] });
    }),
    post: vi.fn(),
  },
}));

import ReportList from '../ReportList';

const cardFor = async (sessionId) => {
  const cards = await screen.findAllByRole('button', { name: /assessment report/i });
  expect(cards).toHaveLength(3);
  // Cards render in session order: held, invalid, released.
  return cards[{ held: 0, invalid: 1, released: 2 }[sessionId]];
};

// BUG-51: a held report looked released (validity badge + "View Report").
describe('CandidateReports list: held and unavailable reports', () => {
  beforeEach(() => { vi.clearAllMocks(); i18n.changeLanguage('en'); });

  it('shows "Under review" and no validity badge for a held report', async () => {
    render(<MemoryRouter><ReportList /></MemoryRouter>);
    const card = await cardFor('held');
    expect(within(card).getByTestId('candidate-report-status')).toHaveTextContent('Under review');
    expect(within(card).queryByText(/pass with limits/i)).not.toBeInTheDocument();
    expect(within(card).queryByText('View Report')).not.toBeInTheDocument();
    expect(within(card).getByText('View status')).toBeInTheDocument();
    fireEvent.click(card);
    await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith('/reports/held/candidate'));
  });

  it('shows "Results unavailable" for an uninterpretable report', async () => {
    render(<MemoryRouter><ReportList /></MemoryRouter>);
    const card = await cardFor('invalid');
    expect(within(card).getByTestId('candidate-report-status')).toHaveTextContent('Results unavailable');
    expect(within(card).queryByText('View Report')).not.toBeInTheDocument();
  });

  it('leaves a released report unchanged', async () => {
    render(<MemoryRouter><ReportList /></MemoryRouter>);
    const card = await cardFor('released');
    expect(within(card).queryByTestId('candidate-report-status')).not.toBeInTheDocument();
    expect(within(card).getByText('View Report')).toBeInTheDocument();
  });

  it('labels the held card in Arabic', async () => {
    await i18n.changeLanguage('ar');
    render(<MemoryRouter><ReportList /></MemoryRouter>);
    const card = (await screen.findAllByRole('button', { name: /تقرير التقييم/ }))[0];
    expect(within(card).getByTestId('candidate-report-status')).toHaveTextContent('قيد المراجعة');
    expect(within(card).getByText('عرض الحالة')).toBeInTheDocument();
  });
});
