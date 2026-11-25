/**
 * BlueprintList per-row Actions dropdown.
 *
 * Each row has one independent Actions menu. Lifecycle actions
 * (Submit/Approve/Validate/Deprecate/Archive) require admin or governance on
 * the backend, so they're hidden from assessors, who see Edit, History, Assign
 * (on approved/validated) and Delete. Archive and Delete confirm first.
 * Archive is only offered on a deprecated blueprint (the backend's only path to
 * archived) and goes through POST /transition: there is no /archive route.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import '@/i18n';

vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));
import { confirmDialog } from '@/store/confirmStore';

vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
import { useAuth } from '@/hooks/useAuth';

const ROWS = [
  { id: '1', role_title: 'Approved Role', blueprint_code: 'AR-01', role_level: 'Manager', approval_status: 'approved', blueprint_version: 1, dimensions: [] },
  { id: '2', role_title: 'Archived Role', blueprint_code: 'AX-01', role_level: 'Manager', approval_status: 'archived', blueprint_version: 1, dimensions: [] },
  { id: '3', role_title: 'Deprecated Role', blueprint_code: 'DP-01', role_level: 'Manager', approval_status: 'deprecated', blueprint_version: 1, dimensions: [] },
];
const getMock = vi.fn(() => Promise.resolve({ data: ROWS }));
const postMock = vi.fn(() => Promise.resolve({}));
const deleteMock = vi.fn();
vi.mock('@/lib/http', () => ({
  default: { get: (...a) => getMock(...a), post: (...a) => postMock(...a), delete: (...a) => deleteMock(...a) },
  translateError: (e) => e?.message || 'error',
}));

import userEvent from '@testing-library/user-event';
import BlueprintList from '../BlueprintList';

function renderAs(role) {
  useAuth.mockReturnValue({ user: { role }, token: 't' });
  return render(
    <MemoryRouter initialEntries={['/admin/blueprints']}>
      <Routes>
        <Route path="/admin/blueprints" element={<BlueprintList />} />
        <Route path="/admin/blueprints/:id/history" element={<div>HISTORY PAGE</div>} />
        <Route path="/admin/blueprints/:id" element={<div>EDIT PAGE</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function openMenu(title) {
  await waitFor(() => expect(screen.getByText(title)).toBeInTheDocument());
  const row = screen.getByText(title).closest('tr');
  await userEvent.click(within(row).getByRole('button', { name: /actions for/i }));
  return screen.getByRole('menu');
}

const itemNames = (menu) => within(menu).getAllByRole('menuitem').map((el) => el.textContent);

describe('BlueprintList actions dropdown', () => {
  beforeEach(() => {
    confirmDialog.mockReset(); getMock.mockClear(); postMock.mockClear(); deleteMock.mockReset(); useAuth.mockReset();
  });

  it('renders a single Actions trigger per row and no inline action buttons', async () => {
    renderAs('governance');
    await waitFor(() => expect(screen.getByText('Approved Role')).toBeInTheDocument());
    for (const title of ['Approved Role', 'Archived Role']) {
      const row = screen.getByText(title).closest('tr');
      const buttons = within(row).getAllByRole('button');
      expect(buttons).toHaveLength(1);
      expect(buttons[0]).toHaveAttribute('aria-haspopup', 'menu');
    }
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('hides governance-only lifecycle actions from an assessor but keeps Assign', async () => {
    renderAs('assessor');
    const menu = await openMenu('Approved Role');
    expect(itemNames(menu)).toEqual(['Edit', 'History', 'Assign', 'Delete']);
  });

  it('shows lifecycle actions to governance, Archive only once deprecated', async () => {
    renderAs('governance');
    let menu = await openMenu('Approved Role');
    expect(itemNames(menu)).toEqual(['Edit', 'History', 'Assign', 'Validate', 'Deprecate', 'Delete']);
    await userEvent.keyboard('{Escape}');
    menu = await openMenu('Deprecated Role');
    expect(itemNames(menu)).toEqual(['Edit', 'History', 'Archive', 'Delete']);
  });

  it('omits Edit and Archive for an already archived blueprint', async () => {
    renderAs('governance');
    const menu = await openMenu('Archived Role');
    expect(itemNames(menu)).toEqual(['History', 'Delete']);
  });

  it('navigates to History and closes the menu', async () => {
    renderAs('assessor');
    const menu = await openMenu('Approved Role');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'History' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByText('HISTORY PAGE')).toBeInTheDocument();
  });

  it('navigates to the editor on Edit', async () => {
    renderAs('assessor');
    const menu = await openMenu('Approved Role');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Edit' }));
    expect(screen.getByText('EDIT PAGE')).toBeInTheDocument();
  });

  it('closes on outside click and on Escape', async () => {
    renderAs('assessor');
    await openMenu('Approved Role');
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await openMenu('Approved Role');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('archives only after confirmation', async () => {
    confirmDialog.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    renderAs('governance');

    let menu = await openMenu('Deprecated Role');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Archive' }));
    await waitFor(() => expect(confirmDialog).toHaveBeenCalledTimes(1));
    expect(postMock).not.toHaveBeenCalled();

    menu = await openMenu('Deprecated Role');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Archive' }));
    await waitFor(() => expect(postMock).toHaveBeenCalledWith('/blueprints/3/transition', { to_state: 'archived' }));
    expect(confirmDialog.mock.calls[1][1]).toMatchObject({ destructive: true });
  });

  it('deprecates only after confirmation', async () => {
    confirmDialog.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    renderAs('governance');

    let menu = await openMenu('Approved Role');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Deprecate' }));
    await waitFor(() => expect(confirmDialog).toHaveBeenCalledTimes(1));
    expect(postMock).not.toHaveBeenCalled();

    menu = await openMenu('Approved Role');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Deprecate' }));
    await waitFor(() => expect(postMock).toHaveBeenCalledWith('/blueprints/1/deprecate'));
    expect(confirmDialog.mock.calls[1][1]).toMatchObject({ destructive: true });
  });

  it('on a 409 "in use" it asks a second time and force-deletes on confirm', async () => {
    deleteMock
      .mockRejectedValueOnce({ response: { status: 409, data: { detail: { error: 'blueprint_in_use', session_count: 2 } } } })
      .mockResolvedValueOnce({});
    confirmDialog.mockResolvedValue(true);

    renderAs('governance');
    const menu = await openMenu('Approved Role');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Delete' }));

    await waitFor(() => expect(confirmDialog).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(deleteMock).toHaveBeenCalledTimes(2));
    expect(deleteMock).toHaveBeenLastCalledWith('/blueprints/1', { params: { force: true } });
  });

  it('does not force-delete if the user cancels the second confirm', async () => {
    deleteMock.mockRejectedValueOnce({ response: { status: 409, data: { detail: { error: 'blueprint_in_use', session_count: 2 } } } });
    confirmDialog.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    renderAs('governance');
    const menu = await openMenu('Approved Role');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Delete' }));

    await waitFor(() => expect(confirmDialog).toHaveBeenCalledTimes(2));
    expect(deleteMock).toHaveBeenCalledTimes(1);
  });

  // BUG-15: the manager role is read-only (PRD §9.8): History only, no New.
  it('gives a manager History only and no New button', async () => {
    renderAs('manager');
    const menu = await openMenu('Approved Role');
    expect(itemNames(menu)).toEqual(['History']);
    expect(screen.queryByRole('button', { name: /new/i })).toBeNull();
  });
});
