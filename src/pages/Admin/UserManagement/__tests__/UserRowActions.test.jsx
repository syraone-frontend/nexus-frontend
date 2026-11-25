import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@/i18n';
import UserRowActions from '../UserRowActions';
import { canAssignOwner, activeAssessors, isActiveUser } from '../userActions';
import api from '@/lib/http';
import { confirmDialog } from '@/store/confirmStore';

vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));
vi.mock('@/store/toastStore', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || 'error',
  default: { get: vi.fn(), patch: vi.fn(() => Promise.resolve({ data: {} })), post: vi.fn() },
}));

const ASSESSORS = [{ id: 'a1', full_name: 'Layla Hassan', role: 'assessor', is_active: true }];

beforeEach(() => { vi.clearAllMocks(); confirmDialog.mockReset(); });

describe('helpers', () => {
  it('canAssignOwner only for unowned candidates', () => {
    expect(canAssignOwner({ role: 'candidate', created_by: null })).toBe(true);
    expect(canAssignOwner({ role: 'candidate', created_by: 'a1' })).toBe(false);
    expect(canAssignOwner({ role: 'user', created_by: null })).toBe(false);
    expect(canAssignOwner({ role: 'assessor' })).toBe(false);
  });
  it('activeAssessors drops inactive and non-assessors; null is_active counts as active', () => {
    const out = activeAssessors([
      { id: '1', role: 'assessor', is_active: false, full_name: 'B' },
      { id: '2', role: 'assessor', is_active: null, full_name: 'Z' },
      { id: '3', role: 'assessor', full_name: 'A' },
      { id: '4', role: 'candidate' },
    ]);
    expect(out.map((u) => u.id)).toEqual(['3', '2']);
    expect(isActiveUser({ is_active: null })).toBe(true);
  });
});

describe('UserRowActions', () => {
  it('does not deactivate when the confirm is declined', async () => {
    confirmDialog.mockResolvedValue(false);
    render(<UserRowActions user={{ id: 'u2', full_name: 'Omar', role: 'manager', is_active: true }} currentUserId="u1" assessors={ASSESSORS} />);
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => expect(confirmDialog).toHaveBeenCalledTimes(1));
    expect(confirmDialog.mock.calls[0][1]).toMatchObject({ destructive: true });
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('deactivates after confirm and reloads', async () => {
    confirmDialog.mockResolvedValue(true);
    const onChanged = vi.fn();
    render(<UserRowActions user={{ id: 'u2', full_name: 'Omar', role: 'manager', is_active: true }} currentUserId="u1" assessors={ASSESSORS} onChanged={onChanged} />);
    fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/admin/users/u2/status', { is_active: false }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it('offers Activate for an inactive user', async () => {
    confirmDialog.mockResolvedValue(true);
    render(<UserRowActions user={{ id: 'u2', full_name: 'Omar', role: 'manager', is_active: false }} currentUserId="u1" assessors={ASSESSORS} />);
    fireEvent.click(screen.getByRole('button', { name: 'Activate' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/admin/users/u2/status', { is_active: true }));
  });

  it('hides the status action on the admin\'s own row', () => {
    render(<UserRowActions user={{ id: 'u1', full_name: 'Me', role: 'admin', is_active: true }} currentUserId="u1" assessors={ASSESSORS} />);
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
  });

  it('assigns an unowned candidate after confirm', async () => {
    confirmDialog.mockResolvedValue(true);
    render(<UserRowActions user={{ id: 'c1', full_name: 'Sara', role: 'candidate', is_active: true, created_by: null }} currentUserId="u1" assessors={ASSESSORS} />);
    fireEvent.click(screen.getByRole('button', { name: 'Assign owner…' }));
    const assign = screen.getByRole('button', { name: 'Assign' });
    expect(assign).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Assign to assessor'), { target: { value: 'a1' } });
    fireEvent.click(assign);
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/admin/users/c1/owner', { assessor_id: 'a1' }));
  });

  it('shows the owner instead of the assign picker for an owned candidate', () => {
    render(<UserRowActions user={{ id: 'c1', full_name: 'Sara', role: 'candidate', created_by: 'a1' }} currentUserId="u1" assessors={ASSESSORS} ownerName="Layla Hassan" />);
    expect(screen.queryByRole('button', { name: 'Assign owner…' })).not.toBeInTheDocument();
    expect(screen.getByText('Owner: Layla Hassan')).toBeInTheDocument();
  });

  it('shows the API error when assignment is refused', async () => {
    const { toast } = await import('@/store/toastStore');
    confirmDialog.mockResolvedValue(true);
    api.patch.mockRejectedValueOnce(new Error('already owned'));
    render(<UserRowActions user={{ id: 'c1', full_name: 'Sara', role: 'candidate', created_by: null }} currentUserId="u1" assessors={ASSESSORS} />);
    fireEvent.click(screen.getByRole('button', { name: 'Assign owner…' }));
    fireEvent.change(screen.getByLabelText('Assign to assessor'), { target: { value: 'a1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('already owned'));
  });
});
