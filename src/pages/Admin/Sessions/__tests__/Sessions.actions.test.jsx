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

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/admin/sessions']}>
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

  it('assessors get no QC button (the /admin/qc route would 403 them), other actions stay', async () => {
    authState.user = { role: 'assessor' };
    renderPage();
    await waitFor(() => expect(screen.getByText('Haneen')).toBeInTheDocument());
    const row = within(screen.getByText('Haneen').closest('tr'));
    expect(row.queryByRole('button', { name: /^qc$/i })).toBeNull();
    expect(row.getByRole('button', { name: /admin report/i })).toBeInTheDocument();
    expect(row.getByRole('button', { name: /^score$/i })).toBeInTheDocument();
    expect(row.getByRole('button', { name: /reopen/i })).toBeInTheDocument();
  });
});
