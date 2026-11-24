import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import UserManagement from '../UserManagement';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { full_name: 'Admin', email: 'a@x.io', role: 'admin' } }) }));
vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || 'error',
  default: {
    get: vi.fn((url) => url === '/auth/users'
      // Paginated page object, as GET /auth/users returns on dev
      ? Promise.resolve({ data: { users: [
          { id: '1', full_name: 'Layla Hassan', email: 'layla@acme.io', role: 'assessor', created_at: '2026-06-01T00:00:00Z' },
          { id: '2', full_name: 'Omar Farouk', email: 'omar@nw.co', role: 'candidate', created_at: '2026-06-05T00:00:00Z' },
        ], total: 2, page: 1, limit: 500, pages: 1 } })
      : Promise.resolve({ data: [] })),
    post: vi.fn(),
  },
}));

function renderPage(entry = '/admin/users') {
  return render(<MemoryRouter initialEntries={[entry]}><UserManagement /></MemoryRouter>);
}

describe('UserManagement filtering', () => {
  beforeEach(() => vi.clearAllMocks());
  it('shows all users, then narrows by role from the URL', async () => {
    renderPage('/admin/users?role=candidate');
    await waitFor(() => expect(screen.getByText('Omar Farouk')).toBeInTheDocument());
    expect(screen.queryByText('Layla Hassan')).not.toBeInTheDocument();
  });
  it('search narrows the list', async () => {
    renderPage('/admin/users');
    await waitFor(() => expect(screen.getByText('Layla Hassan')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: 'omar' } });
    await waitFor(() => expect(screen.queryByText('Layla Hassan')).not.toBeInTheDocument());
    expect(screen.getByText('Omar Farouk')).toBeInTheDocument();
  });
});
