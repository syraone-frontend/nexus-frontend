import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

const navigateSpy = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateSpy };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'candidate', full_name: 'Cand' } }) }));
vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn((url) => {
      if (url === '/sessions/my/sessions') {
        return Promise.resolve({ data: [
          { id: 's1', status: 'completed', use_case: 'developmental', completed_at: new Date().toISOString() },
          { id: 's2', status: 'expired', use_case: 'developmental', completed_at: new Date().toISOString() },
        ] });
      }
      if (url === '/reports/session/s1') {
        return Promise.resolve({ data: [
          { id: 'rA', audience_type: 'admin', validity_state: 'VALID' },
          { id: 'rC', audience_type: 'candidate', validity_state: 'VALID', report_language: 'en' },
        ] });
      }
      if (url === '/reports/session/s2') {
        return Promise.resolve({ data: [
          { id: 'rExpiredA', audience_type: 'admin', validity_state: 'VALID' },
          // BUG-28: only an Arabic candidate report exists; the English UI must still list it.
          { id: 'rExpired', audience_type: 'candidate', validity_state: 'VALID', report_language: 'ar' },
        ] });
      }
      return Promise.resolve({ data: [] });
    }),
    post: vi.fn(),
  },
}));

import ReportList from '../ReportList';

describe('CandidateReports list', () => {
  beforeEach(() => vi.clearAllMocks());

  // F-02: candidates used to be sent to the full admin report
  it('opens the candidate report when a session card is clicked', async () => {
    render(<MemoryRouter initialEntries={['/reports']}><ReportList /></MemoryRouter>);
    const cards = await screen.findAllByText('Assessment Report');
    fireEvent.click(cards[0]);
    await waitFor(() =>
      expect(navigateSpy).toHaveBeenCalledWith('/reports/s1/candidate'));
  });

  // F-23: the cards were mouse-only
  it('opens a report card from the keyboard', async () => {
    render(<MemoryRouter initialEntries={['/reports']}><ReportList /></MemoryRouter>);
    const cards = await screen.findAllByRole('button', { name: /assessment report/i });
    cards[0].focus();
    fireEvent.keyDown(cards[0], { key: 'Enter' });
    await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith('/reports/s1/candidate'));
  });

  it('keeps expired sessions visible when they have a persisted report', async () => {
    render(<MemoryRouter initialEntries={['/reports']}><ReportList /></MemoryRouter>);
    await waitFor(() => expect(screen.getAllByText('Assessment Report')).toHaveLength(2));
  });
});
