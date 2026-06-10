/**
 * BlueprintList per-row action RBAC.
 *
 * The lifecycle actions (Submit/Approve/Validate/Deprecate) require admin or
 * governance on the backend, so an assessor clicking them got a 403 "not
 * authorized" toast. They must be hidden for assessors, who should see only the
 * actions they can use — Assign (on approved/validated) + History.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
import { useAuth } from '@/hooks/useAuth';

const ROWS = [
  { id: '1', role_title: 'Approved Role', blueprint_code: 'AR-01', role_level: 'Manager', approval_status: 'approved', blueprint_version: 1, dimensions: [] },
];
const getMock = vi.fn(() => Promise.resolve({ data: ROWS }));
vi.mock('@/lib/http', () => ({
  default: { get: (...a) => getMock(...a), post: vi.fn(), delete: vi.fn() },
  translateError: (e) => e?.message || 'error',
}));

import BlueprintList from '../BlueprintList';

function renderAs(role) {
  useAuth.mockReturnValue({ user: { role }, token: 't' });
  return render(<MemoryRouter initialEntries={['/admin/blueprints']}><BlueprintList /></MemoryRouter>);
}

describe('BlueprintList action RBAC', () => {
  beforeEach(() => { getMock.mockClear(); useAuth.mockReset(); });

  it('hides governance-only lifecycle actions from an assessor but keeps Assign', async () => {
    renderAs('assessor');
    await waitFor(() => expect(screen.getByText('Approved Role')).toBeInTheDocument());
    const row = screen.getByText('Approved Role').closest('tr');
    expect(within(row).queryByRole('button', { name: /validate/i })).not.toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /deprecate/i })).not.toBeInTheDocument();
    // the action the assessor actually needs is present
    expect(within(row).getByRole('button', { name: /assign/i })).toBeInTheDocument();
  });

  it('still shows lifecycle actions to governance', async () => {
    renderAs('governance');
    await waitFor(() => expect(screen.getByText('Approved Role')).toBeInTheDocument());
    const row = screen.getByText('Approved Role').closest('tr');
    expect(within(row).getByRole('button', { name: /validate/i })).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: /deprecate/i })).toBeInTheDocument();
  });
});
