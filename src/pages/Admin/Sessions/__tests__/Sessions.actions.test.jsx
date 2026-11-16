import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import Sessions from '../Sessions';

const navigateSpy = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateSpy };
});

// Role drives which row actions render (QC is admin-only, see routeAccess).
const authState = { user: { role: 'admin' } };
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => authState }));

vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || 'error',
  default: {
    get: vi.fn((url) => {
      if (url === '/sessions/admin/all?include_voided=true') {
        return Promise.resolve({
          data: [
            {
              id: 'sess-1',
              candidate_name: 'Jane',
              candidate_email: 'jane@x.com',
              use_case: 'developmental',
              status: 'in_progress',
              completion_ratio: 0.3,
              started_at: new Date().toISOString(),
            },
            {
              id: 'sess-2',
              candidate_name: 'Haneen',
              candidate_email: 'haneen@x.com',
              use_case: 'developmental',
              status: 'completed',
              completion_ratio: 1,
              started_at: new Date().toISOString(),
            },
            {
              id: 'sess-3',
              candidate_name: 'Rami',
              candidate_email: 'rami@x.com',
              use_case: 'developmental',
              status: 'expired',
              completion_ratio: 1,
              started_at: new Date().toISOString(),
            },
            {
              id: 'sess-4',
              candidate_name: 'Mona',
              candidate_email: 'mona@x.com',
              use_case: 'developmental',
              status: 'voided',
              completion_ratio: 1,
              started_at: new Date().toISOString(),
            },
          ],
        });
      }
      return Promise.resolve({ data: [] });
    }),
    post: vi.fn(),
    delete: vi.fn(() => Promise.resolve({ data: { status: 'voided' } })),
    patch: vi.fn(),
  },
}));

function renderPage(entry = '/admin/sessions') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Sessions />
    </MemoryRouter>
  );
}

describe('Sessions row actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.user = { role: 'admin' };
  });

  it('clicking Delete opens confirm dialog and Confirm calls api.delete', async () => {
    const { default: api } = await import('@/lib/http');

    renderPage();

    // Wait for the session row to appear
    await waitFor(() => expect(screen.getByText('Jane')).toBeInTheDocument());

    // Click the Delete button
    const deleteBtn = within(screen.getByText('Jane').closest('tr')).getByRole('button', { name: /delete/i });
    fireEvent.click(deleteBtn);

    // Wait for confirm dialog to appear
    const confirmBtn = await screen.findByRole('button', { name: /confirm/i });

    // Click Confirm
    fireEvent.click(confirmBtn);

    // Assert api.delete was called with the correct URL
    await waitFor(() =>
      expect(api.delete).toHaveBeenCalledWith('/sessions/sess-1')
    );
  });

  it('QC opens the QC Review page for that session, not the blank form', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('Haneen')).toBeInTheDocument());
    fireEvent.click(within(screen.getByText('Haneen').closest('tr')).getByRole('button', { name: /^qc$/i }));
    expect(navigateSpy).toHaveBeenCalledWith('/admin/qc?session=sess-2');
  });

  it('assessors get QC on completed sessions and it opens that session, other actions stay', async () => {
    authState.user = { role: 'assessor' };
    renderPage();
    await waitFor(() => expect(screen.getByText('Haneen')).toBeInTheDocument());
    const row = within(screen.getByText('Haneen').closest('tr'));
    expect(row.getByRole('button', { name: /admin report/i })).toBeInTheDocument();
    expect(row.getByRole('button', { name: /^score$/i })).toBeInTheDocument();
    expect(row.getByRole('button', { name: /reopen/i })).toBeInTheDocument();
    fireEvent.click(row.getByRole('button', { name: /^qc$/i }));
    expect(navigateSpy).toHaveBeenCalledWith('/admin/qc?session=sess-2');
  });

  it.each(['admin', 'assessor'])('%s sees QC only on Completed sessions', async (role) => {
    authState.user = { role };
    renderPage();
    await waitFor(() => expect(screen.getByText('Haneen')).toBeInTheDocument());
    const qcIn = (name) => within(screen.getByText(name).closest('tr')).queryByRole('button', { name: /^qc$/i });
    expect(qcIn('Haneen')).not.toBeNull(); // completed
    expect(qcIn('Jane')).toBeNull();       // in_progress
    expect(qcIn('Rami')).toBeNull();       // expired (still has reports)
    // Expired keeps its other report actions.
    expect(within(screen.getByText('Rami').closest('tr')).getByRole('button', { name: /admin report/i })).toBeInTheDocument();
  });

  it('voided sessions get no QC button (voided rows show under the Voided filter)', async () => {
    renderPage('/admin/sessions?status=voided');
    await waitFor(() => expect(screen.getByText('Mona')).toBeInTheDocument());
    const row = within(screen.getByText('Mona').closest('tr'));
    expect(row.queryByRole('button', { name: /^qc$/i })).toBeNull();
    expect(row.getByRole('button', { name: /admin report/i })).toBeInTheDocument();
  });
});
