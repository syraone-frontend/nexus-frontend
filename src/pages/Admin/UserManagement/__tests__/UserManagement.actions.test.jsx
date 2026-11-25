import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import UserManagement from '../UserManagement';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me', full_name: 'Admin Me', email: 'me@x.io', role: 'admin' } }) }));
vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));
vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || 'error',
  default: {
    get: vi.fn((url) => url === '/auth/users'
      ? Promise.resolve({ data: { users: [
          { id: 'me', full_name: 'Admin Me', email: 'me@x.io', role: 'admin', is_active: true },
          { id: 'a1', full_name: 'Layla Hassan', email: 'layla@acme.io', role: 'assessor', is_active: true },
          { id: 'c1', full_name: 'Omar Farouk', email: 'omar@nw.co', role: 'candidate', is_active: false, created_by: 'a1' },
          { id: 'c2', full_name: 'Sara Nabil', email: 'sara@nw.co', role: 'candidate', is_active: true, created_by: null },
        ], total: 4, page: 1, limit: 500, pages: 1 } })
      : Promise.resolve({ data: [] })),
    patch: vi.fn(),
    post: vi.fn(),
  },
}));

const rowOf = (name) => screen.getByText(name, { selector: 'td' }).closest('tr');

describe('UserManagement row actions', () => {
  it('shows real status, hides self-deactivate, and offers owner assignment only to unowned candidates', async () => {
    render(<MemoryRouter initialEntries={['/admin/users']}><UserManagement /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText('Omar Farouk', { selector: 'td' })).toBeInTheDocument());

    const omar = within(rowOf('Omar Farouk'));
    expect(omar.getByText('Inactive')).toBeInTheDocument();
    expect(omar.getByRole('button', { name: 'Activate' })).toBeInTheDocument();
    expect(omar.getByText('Owner: Layla Hassan')).toBeInTheDocument();
    expect(omar.queryByRole('button', { name: 'Assign owner…' })).not.toBeInTheDocument();

    const sara = within(rowOf('Sara Nabil'));
    expect(sara.getByRole('button', { name: 'Assign owner…' })).toBeInTheDocument();
    expect(sara.getByRole('button', { name: 'Deactivate' })).toBeInTheDocument();

    const me = within(rowOf('Admin Me'));
    expect(me.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
  });
});
