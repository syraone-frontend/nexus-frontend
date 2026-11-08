import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import Sessions from '../Sessions';

// Sessions reads the role to decide which row actions render
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));

vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || 'error',
  default: {
    get: vi.fn((url) => {
      if (url === '/sessions/admin/all?include_voided=true') {
        return Promise.resolve({ data: [
          { id: 'a1', candidate_name: 'Layla Hassan', candidate_email: 'layla@acme.io', use_case: 'developmental', status: 'completed', completion_ratio: 1, started_at: new Date().toISOString() },
          { id: 'b2', candidate_name: 'Omar Farouk', candidate_email: 'omar@nw.co', use_case: 'hiring', status: 'in_progress', completion_ratio: 0.6, started_at: new Date().toISOString() },
        ] });
      }
      return Promise.resolve({ data: [] });
    }),
    post: vi.fn(),
  },
}));

function renderPage(entry = '/admin/sessions') {
  return render(<MemoryRouter initialEntries={[entry]}><Sessions /></MemoryRouter>);
}

describe('Sessions filtering', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows all sessions initially', async () => {
    renderPage('/admin/sessions');
    await waitFor(() => expect(screen.getByText('Layla Hassan')).toBeInTheDocument());
    expect(screen.getByText('Omar Farouk')).toBeInTheDocument();
  });

  it('renders the FilterBar chrome translated, not as raw common: keys', async () => {
    renderPage('/admin/sessions');
    await waitFor(() => expect(screen.getByText('Layla Hassan')).toBeInTheDocument());
    const body = document.body.textContent;
    // The page t() is bound to ['admin','glossary']; common-namespace chrome must
    // still resolve because FilterBar prefixes those keys with `common:`.
    expect(body).not.toContain('filters.showing');
    expect(body).not.toContain('filters.clearAll');
    expect(body).toMatch(/Showing\s+\d+\s+of\s+\d+/);
  });

  it('hydrates a status filter from the URL and hides non-matching rows', async () => {
    renderPage('/admin/sessions?status=completed');
    await waitFor(() => expect(screen.getByText('Layla Hassan')).toBeInTheDocument());
    expect(screen.queryByText('Omar Farouk')).not.toBeInTheDocument();
  });

  it('typing in search narrows the rows', async () => {
    renderPage('/admin/sessions');
    await waitFor(() => expect(screen.getByText('Omar Farouk')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'layla' } });
    await waitFor(() => expect(screen.queryByText('Omar Farouk')).not.toBeInTheDocument());
    expect(screen.getByText('Layla Hassan')).toBeInTheDocument();
  });
});
