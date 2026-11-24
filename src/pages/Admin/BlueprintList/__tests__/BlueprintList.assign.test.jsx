/**
 * Assign on an approved blueprint that has no live session form yet:
 * latest-session-form answers 404 SESSION_FORM_NOT_FOUND, so build the form
 * (POST /blueprints/{id}/build-form) and go on to the assign flow instead of
 * dead-ending on an error toast.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import '@/i18n';

vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'assessor' }, token: 't' }) }));
vi.mock('@/store/toastStore', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const ROWS = [
  { id: 'bp-1', role_title: 'Approved Role', blueprint_code: 'AR-01', role_level: 'Manager', approval_status: 'approved', blueprint_version: 1, dimensions: [] },
];
const getMock = vi.fn();
const postMock = vi.fn();
vi.mock('@/lib/http', () => ({
  default: { get: (...a) => getMock(...a), post: (...a) => postMock(...a), delete: vi.fn() },
  translateError: (e) => e?.response?.data?.error_code || 'error',
}));

import BlueprintList from '../BlueprintList';
import { toast } from '@/store/toastStore';

function Sessions() {
  const loc = useLocation();
  return <div>SESSIONS {loc.search}</div>;
}

function renderList() {
  return render(
    <MemoryRouter initialEntries={['/admin/blueprints']}>
      <Routes>
        <Route path="/admin/blueprints" element={<BlueprintList />} />
        <Route path="/admin/sessions" element={<Sessions />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function clickAssign() {
  await waitFor(() => expect(screen.getByText('Approved Role')).toBeInTheDocument());
  const row = screen.getByText('Approved Role').closest('tr');
  await userEvent.click(within(row).getByRole('button', { name: /actions for/i }));
  await userEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /assign/i }));
}

describe('BlueprintList Assign', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getMock.mockImplementation((url) => {
      if (String(url).includes('/latest-session-form')) {
        return Promise.reject({ response: { status: 404, data: { error_code: 'SESSION_FORM_NOT_FOUND' } } });
      }
      return Promise.resolve({ data: ROWS });
    });
  });

  it('builds the form when none exists, then opens the assign flow', async () => {
    postMock.mockResolvedValue({ data: { session_form_id: 'sf-9', blueprint_id: 'bp-1', created: true } });
    renderList();
    await clickAssign();
    await screen.findByText(/SESSIONS \?session_form_id=sf-9&blueprint_id=bp-1/);
    expect(postMock).toHaveBeenCalledWith('/blueprints/bp-1/build-form');
    expect(toast.info).toHaveBeenCalledTimes(1);
  });

  it('ignores a second Assign while the form is still being built', async () => {
    let resolveBuild;
    postMock.mockImplementation(() => new Promise((r) => { resolveBuild = r; }));
    renderList();
    await clickAssign();
    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1));
    await clickAssign();
    expect(postMock).toHaveBeenCalledTimes(1);
    resolveBuild({ data: { session_form_id: 'sf-9', blueprint_id: 'bp-1', created: true } });
    await screen.findByText(/SESSIONS \?session_form_id=sf-9/);
  });

  it('surfaces a build failure', async () => {
    postMock.mockRejectedValue({ response: { status: 422, data: { error_code: 'FORM_ASSEMBLY_FAILED' } } });
    renderList();
    await clickAssign();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('FORM_ASSEMBLY_FAILED', expect.anything()));
  });
});
