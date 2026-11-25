import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

const navigateSpy = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateSpy };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'manager', full_name: 'Manager' } }) }));
vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn((url) => url === '/reports'
      ? Promise.resolve({ data: [
          { id: 'rA', session_id: 's2', subject_name: 'Omar Farouk', subject_email: 'omar@nw.co', audience_type: 'admin', use_case: 'selection', validity_state: 'VALID', generated_at: new Date().toISOString() },
        ] })
      : Promise.resolve({ data: [] })),
    post: vi.fn(),
  },
}));

import api from '@/lib/http';
import ReportList from '../ReportList';

// O-1: managers fell into the candidate list (/sessions/my/sessions) and,
// from other pages, opened the admin report. Plan Part 8a (Q1e): managers get
// hiring_manager reports only.
describe('ReportList for managers', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists reports like staff and opens the hiring manager report', async () => {
    render(<MemoryRouter initialEntries={['/reports']}><ReportList /></MemoryRouter>);
    fireEvent.click(await screen.findByText('Omar Farouk'));

    await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith('/reports/s2/hiring_manager'));
    expect(api.get).not.toHaveBeenCalledWith('/sessions/my/sessions');
  });

  it('does not offer report generation', async () => {
    render(<MemoryRouter initialEntries={['/reports']}><ReportList /></MemoryRouter>);
    await screen.findByText('Omar Farouk');
    expect(screen.queryByRole('tab', { name: /generate/i })).not.toBeInTheDocument();
  });

  it('describes the list as hiring-manager reports, not every report', async () => {
    render(<MemoryRouter initialEntries={['/reports']}><ReportList /></MemoryRouter>);
    await screen.findByText('Omar Farouk');
    expect(screen.getByText('Hiring-manager reports for assessed candidates.')).toBeInTheDocument();
    expect(screen.queryByText(/across the platform/i)).not.toBeInTheDocument();
  });
});
