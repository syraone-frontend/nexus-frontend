// src/pages/Reports/__tests__/ReportList.filter.test.jsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import ReportList from '../ReportList';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'admin', full_name: 'Admin' } }) }));
vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn((url) => url === '/reports'
      ? Promise.resolve({ data: [
          { id: 'r1', session_id: 's1', subject_name: 'Layla Hassan', subject_email: 'layla@acme.io', audience_type: 'admin', use_case: 'coaching', validity_state: 'VALID', generated_at: new Date().toISOString() },
          { id: 'r2', session_id: 's2', subject_name: 'Omar Farouk', subject_email: 'omar@nw.co', audience_type: 'candidate', use_case: 'developmental', validity_state: 'CAUTION', generated_at: new Date().toISOString() },
        ] })
      : Promise.resolve({ data: [] })),
    post: vi.fn(),
  },
}));

function renderPage(entry = '/reports') {
  return render(<MemoryRouter initialEntries={[entry]}><ReportList /></MemoryRouter>);
}

describe('AdminReports browse-all', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists all reports with candidate names', async () => {
    renderPage('/reports');
    await waitFor(() => expect(screen.getByText('Layla Hassan')).toBeInTheDocument());
    expect(screen.getByText('Omar Farouk')).toBeInTheDocument();
  });

  it('hydrates an audience filter from the URL and narrows the rows', async () => {
    renderPage('/reports?audience=admin');
    await waitFor(() => expect(screen.getByText('Layla Hassan')).toBeInTheDocument());
    expect(screen.queryByText('Omar Farouk')).not.toBeInTheDocument();
  });

  it('search narrows by candidate name', async () => {
    renderPage('/reports');
    await waitFor(() => expect(screen.getByText('Omar Farouk')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText(/search candidate/i), { target: { value: 'layla' } });
    await waitFor(() => expect(screen.queryByText('Omar Farouk')).not.toBeInTheDocument());
    expect(screen.getByText('Layla Hassan')).toBeInTheDocument();
  });
});
