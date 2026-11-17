/**
 * BlueprintList Delete action.
 *
 * A Delete button hard-deletes the blueprint via DELETE /blueprints/:id after a
 * window.confirm, then refetches the list. Cancelling the confirm does nothing.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));
import { confirmDialog } from '@/store/confirmStore';

vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
import { useAuth } from '@/hooks/useAuth';

vi.mock('@/store/toastStore', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
import { toast } from '@/store/toastStore';

const ROWS = [
  { id: 'bp-1', role_title: 'Doomed Role', blueprint_code: 'DR-01', role_level: 'Manager', approval_status: 'draft', blueprint_version: 1, dimensions: [] },
];
const getMock = vi.fn(() => Promise.resolve({ data: ROWS }));
const deleteMock = vi.fn(() => Promise.resolve({}));
vi.mock('@/lib/http', () => ({
  default: { get: (...a) => getMock(...a), post: vi.fn(), delete: (...a) => deleteMock(...a) },
  translateError: (e) => e?.message || 'error',
}));

import BlueprintList from '../BlueprintList';

function renderAs(role) {
  useAuth.mockReturnValue({ user: { role }, token: 't' });
  return render(<MemoryRouter initialEntries={['/admin/blueprints']}><BlueprintList /></MemoryRouter>);
}

describe('BlueprintList delete', () => {
  beforeEach(() => { confirmDialog.mockReset(); getMock.mockClear(); deleteMock.mockClear(); toast.success.mockClear(); toast.error.mockClear(); useAuth.mockReset(); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('deletes and refetches when confirmed', async () => {
    confirmDialog.mockResolvedValue(true);
    renderAs('assessor');
    await waitFor(() => expect(screen.getByText('Doomed Role')).toBeInTheDocument());
    expect(getMock).toHaveBeenCalledTimes(1);

    const row = screen.getByText('Doomed Role').closest('tr');
    fireEvent.click(within(row).getByRole('button', { name: /actions for/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /delete/i }));

    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith('/blueprints/bp-1'));
    await waitFor(() => expect(getMock).toHaveBeenCalledTimes(2)); // refetch
    expect(toast.success).toHaveBeenCalled();
  });

  it('does nothing when the confirm is cancelled', async () => {
    confirmDialog.mockResolvedValue(false);
    renderAs('assessor');
    await waitFor(() => expect(screen.getByText('Doomed Role')).toBeInTheDocument());

    const row = screen.getByText('Doomed Role').closest('tr');
    fireEvent.click(within(row).getByRole('button', { name: /actions for/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /delete/i }));

    expect(deleteMock).not.toHaveBeenCalled();
  });
});
