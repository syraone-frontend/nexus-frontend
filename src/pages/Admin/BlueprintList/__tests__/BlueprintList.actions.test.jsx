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

vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));
import { confirmDialog } from '@/store/confirmStore';

vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
import { useAuth } from '@/hooks/useAuth';

const ROWS = [
  { id: '1', role_title: 'Approved Role', blueprint_code: 'AR-01', role_level: 'Manager', approval_status: 'approved', blueprint_version: 1, dimensions: [] },
];
const getMock = vi.fn(() => Promise.resolve({ data: ROWS }));
const deleteMock = vi.fn();
vi.mock('@/lib/http', () => ({
  default: { get: (...a) => getMock(...a), post: vi.fn(), delete: (...a) => deleteMock(...a) },
  translateError: (e) => e?.message || 'error',
}));

import userEvent from '@testing-library/user-event';
import BlueprintList from '../BlueprintList';

function renderAs(role) {
  useAuth.mockReturnValue({ user: { role }, token: 't' });
  return render(<MemoryRouter initialEntries={['/admin/blueprints']}><BlueprintList /></MemoryRouter>);
}

describe('BlueprintList action RBAC', () => {
  beforeEach(() => { confirmDialog.mockReset(); getMock.mockClear(); deleteMock.mockReset(); useAuth.mockReset(); });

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

  it('on a 409 "in use" it asks a second time and force-deletes on confirm', async () => {
    // First delete is blocked (in use); the forced second delete succeeds.
    deleteMock
      .mockRejectedValueOnce({ response: { status: 409, data: { detail: { error: 'blueprint_in_use', session_count: 2 } } } })
      .mockResolvedValueOnce({});
    const confirmSpy = confirmDialog.mockResolvedValue(true);

    renderAs('governance');
    await waitFor(() => expect(screen.getByText('Approved Role')).toBeInTheDocument());
    const row = screen.getByText('Approved Role').closest('tr');
    await userEvent.click(within(row).getByRole('button', { name: /delete/i }));

    // Two confirms: the initial one + the "this will also delete sessions" warning.
    await waitFor(() => expect(confirmSpy).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(2));
    // The retry passes force=true.
    expect(deleteMock).toHaveBeenLastCalledWith('/blueprints/1', { params: { force: true } });
    confirmSpy.mockReset();
  });

  it('does not force-delete if the user cancels the second confirm', async () => {
    deleteMock.mockRejectedValueOnce({ response: { status: 409, data: { detail: { error: 'blueprint_in_use', session_count: 2 } } } });
    // First confirm true (proceed), second confirm false (cancel the cascade).
    const confirmSpy = confirmDialog.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    renderAs('governance');
    await waitFor(() => expect(screen.getByText('Approved Role')).toBeInTheDocument());
    const row = screen.getByText('Approved Role').closest('tr');
    await userEvent.click(within(row).getByRole('button', { name: /delete/i }));

    await waitFor(() => expect(confirmSpy).toHaveBeenCalledTimes(2));
    // Only the initial (blocked) delete fired — no forced retry.
    expect(deleteMock).toHaveBeenCalledTimes(1);
    confirmSpy.mockReset();
  });
});
