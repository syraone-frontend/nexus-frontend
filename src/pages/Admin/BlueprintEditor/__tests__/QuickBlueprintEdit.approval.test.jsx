/**
 * Blueprint Studio approval workflow (two-step, role-aware), matching the backend:
 *   draft --submit-review--> under_review --approve {reason}--> approved
 *
 * - admin / governance / assessor: "Submit for review" on drafts (gate-check
 *   dry run first, BQ >= 0.70, saved edits only), "Approve" with a required
 *   reason on under_review. Status updates in place from the SERVER response;
 *   a rejected call (e.g. today's governance-only 403) changes nothing.
 * - other roles (manager): no lifecycle actions.
 */
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/http', () => ({
  default: { get: (...a) => mockGet(...a), post: (...a) => mockPost(...a), put: vi.fn() },
}));
vi.mock('@/store/toastStore', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));

import QuickBlueprintEdit from '../QuickBlueprintEdit';
import { toast } from '@/store/toastStore';
import { confirmDialog } from '@/store/confirmStore';
import { useAuth } from '@/hooks/useAuth';

const baseBp = (over = {}) => ({
  id: 'bp-1', role_title: 'Tech Lead', role_level: 'Manager', job_family: 'Technology',
  critical_outcomes: [], critical_tasks: [], context_flags: {},
  blueprint_quality_score: 0.95, approval_status: 'draft',
  dimensions: [{ dimension_id: 'D1-CE', weight: 3.7, required: true, excluded: false, target_level: null, rationale: '' }],
  ...over,
});

let bp;
let posts; // url -> handler

function setup({ role = 'governance', blueprint = {}, handlers = {} } = {}) {
  useAuth.mockReturnValue({ user: { role }, token: 't' });
  bp = baseBp(blueprint);
  posts = {
    '/length-estimate': () => Promise.resolve({ data: { total_items: 40, total_minutes: 45, domains: ['D1'] } }),
    '/gate-check': () => Promise.resolve({ data: { overall_passed: true, checks: [] } }),
    ...handlers,
  };
  mockGet.mockImplementation((url) => {
    if (String(url).includes('/latest-session-form')) return Promise.reject({ response: { status: 404, data: {} } });
    if (String(url).includes('/length-estimate')) return Promise.resolve({ data: {} });
    return Promise.resolve({ data: bp });
  });
  mockPost.mockImplementation((url, body) => {
    const key = Object.keys(posts).find((k) => String(url).endsWith(k) || String(url).includes(k));
    return key ? posts[key](body) : Promise.resolve({ data: {} });
  });
  return render(
    <MemoryRouter initialEntries={['/admin/blueprints/bp-1']}>
      <Routes><Route path="/admin/blueprints/:id" element={<QuickBlueprintEdit />} /></Routes>
    </MemoryRouter>,
  );
}

const transitionCalls = () => mockPost.mock.calls.filter(([u]) => /submit-review|\/approve$/.test(u));

describe('Blueprint Studio approval workflow', () => {
  beforeEach(() => {
    mockGet.mockReset(); mockPost.mockReset();
    toast.success.mockReset(); toast.error.mockReset();
    confirmDialog.mockReset(); useAuth.mockReset();
    i18n.changeLanguage('en');
  });

  test.each(['admin', 'governance', 'assessor'])('%s is offered Submit on drafts', async (role) => {
    setup({ role });
    expect(await screen.findByRole('button', { name: /submit for review/i })).toBeEnabled();
  });

  test('admin is not offered Approve (the backend allows governance and the owning assessor only)', async () => {
    setup({ role: 'admin', blueprint: { approval_status: 'under_review' } });
    await screen.findByRole('heading', { name: 'Tech Lead' });
    expect(screen.queryByRole('button', { name: /approve blueprint/i })).not.toBeInTheDocument();
  });

  test('governance validates an approved blueprint with a reason', async () => {
    setup({
      role: 'governance',
      blueprint: { approval_status: 'approved' },
      handlers: { '/validate': () => Promise.resolve({ data: { ...{ id: 'bp-1' }, approval_status: 'validated' } }) },
    });
    fireEvent.click(await screen.findByRole('button', { name: /validate blueprint/i }));
    fireEvent.change(screen.getByLabelText(/validation reason/i), { target: { value: 'criterion study done' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm validation/i }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith('/blueprints/bp-1/validate', { reason: 'criterion study done' }));
  });

  test.each(['governance', 'assessor'])('%s is offered Submit on drafts and Approve on under-review', async (role) => {
    const { unmount } = setup({ role });
    expect(await screen.findByRole('button', { name: /submit for review/i })).toBeEnabled();
    expect(screen.queryByText(/governance reviewer/i)).not.toBeInTheDocument();
    // Existing owner path is preserved alongside the workflow.
    expect(screen.getByRole('button', { name: /generate assessment form/i })).toBeInTheDocument();
    unmount();

    setup({ role, blueprint: { approval_status: 'under_review' } });
    expect(await screen.findByRole('button', { name: /approve blueprint/i })).toBeEnabled();
  });

  test('other roles (manager) get no lifecycle actions and no governance message', async () => {
    setup({ role: 'manager' });
    await screen.findByRole('heading', { name: 'Tech Lead' });
    expect(screen.queryByRole('button', { name: /submit for review/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/governance reviewer/i)).not.toBeInTheDocument();
  });

  test('assessor completes both steps when the backend allows it', async () => {
    confirmDialog.mockResolvedValue(true);
    setup({
      role: 'assessor',
      handlers: {
        '/submit-review': () => Promise.resolve({ data: { ...bp, approval_status: 'under_review' } }),
        '/approve': () => Promise.resolve({ data: { ...bp, approval_status: 'approved' } }),
      },
    });
    fireEvent.click(await screen.findByRole('button', { name: /submit for review/i }));
    // Drafts also show the assessor's direct approve; wait for under_review first.
    await waitFor(() => expect(screen.queryByRole('button', { name: /submit for review/i })).not.toBeInTheDocument());
    fireEvent.click(await screen.findByRole('button', { name: /approve blueprint/i }));
    fireEvent.change(screen.getByLabelText(/approval reason/i), { target: { value: 'Reviewed with hiring manager' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm approval/i }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith('/blueprints/bp-1/approve', { reason: 'Reviewed with hiring manager' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /approve blueprint/i })).not.toBeInTheDocument());
    expect(screen.getAllByText('approved').length).toBeGreaterThan(0);
  });

  test('assessor can owner-approve a draft directly, even below the submit BQ gate', async () => {
    setup({
      role: 'assessor',
      blueprint: { blueprint_quality_score: 0.4 },
      handlers: { '/approve': () => Promise.resolve({ data: { ...bp, approval_status: 'approved' } }) },
    });
    expect(await screen.findByRole('button', { name: /submit for review/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /approve blueprint/i }));
    fireEvent.change(screen.getByLabelText(/approval reason/i), { target: { value: 'Owner sign-off' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm approval/i }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith('/blueprints/bp-1/approve', { reason: 'Owner sign-off' }));
    expect(mockPost.mock.calls.some(([u]) => /submit-review/.test(u))).toBe(false);
    await waitFor(() => expect(screen.getAllByText('approved').length).toBeGreaterThan(0));
  });

  test.each(['admin', 'governance'])('%s is not offered a direct approve on drafts', async (role) => {
    setup({ role });
    await screen.findByRole('button', { name: /submit for review/i });
    expect(screen.queryByRole('button', { name: /approve blueprint/i })).not.toBeInTheDocument();
  });

  test('assessor rejected by the current backend (403): status is NOT changed locally', async () => {
    setup({
      role: 'assessor',
      blueprint: { approval_status: 'under_review' },
      handlers: { '/approve': () => Promise.reject({ response: { status: 403, data: { detail: 'Governance only' } } }) },
    });
    fireEvent.click(await screen.findByRole('button', { name: /approve blueprint/i }));
    fireEvent.change(screen.getByLabelText(/approval reason/i), { target: { value: 'ok' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm approval/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/status was not changed/i), expect.anything()));
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.queryAllByText('approved')).toHaveLength(0);
    expect(screen.getAllByText('under review').length).toBeGreaterThan(0);
  });

  test('a 2xx without approval_status re-reads the blueprint instead of assuming a status', async () => {
    confirmDialog.mockResolvedValue(true);
    setup({ handlers: { '/submit-review': () => { bp = { ...bp, approval_status: 'under_review' }; return Promise.resolve({ data: { ok: true } }); } } });
    fireEvent.click(await screen.findByRole('button', { name: /submit for review/i }));
    await screen.findByRole('button', { name: /approve blueprint/i });
    expect(mockGet.mock.calls.filter(([u]) => u === '/blueprints/bp-1')).toHaveLength(2);
  });

  test('governance submits a draft: gate-check, confirm, then status flips in place', async () => {
    confirmDialog.mockResolvedValue(true);
    setup({ handlers: { '/submit-review': () => Promise.resolve({ data: { ...bp, approval_status: 'under_review' } }) } });

    fireEvent.click(await screen.findByRole('button', { name: /submit for review/i }));

    await waitFor(() => expect(mockPost).toHaveBeenCalledWith('/blueprints/bp-1/submit-review', expect.objectContaining({ reason: expect.any(String) })));
    expect(mockPost.mock.calls.map(([u]) => u)).toContain('/blueprints/bp-1/gate-check');
    expect(confirmDialog).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith('Blueprint submitted for review');
    // No reload: the status pill/readout reflect the new state and Approve appears.
    expect(await screen.findByRole('button', { name: /approve blueprint/i })).toBeInTheDocument();
    expect(screen.getAllByText('under review').length).toBeGreaterThan(0);
    expect(mockGet.mock.calls.filter(([u]) => u === '/blueprints/bp-1')).toHaveLength(1);
  });

  test('cancelling the confirm submits nothing', async () => {
    confirmDialog.mockResolvedValue(false);
    setup();
    fireEvent.click(await screen.findByRole('button', { name: /submit for review/i }));
    await waitFor(() => expect(confirmDialog).toHaveBeenCalled());
    expect(transitionCalls()).toHaveLength(0);
  });

  test('failing gates are listed and block submission', async () => {
    setup({ handlers: { '/gate-check': () => Promise.resolve({ data: {
      overall_passed: false,
      checks: [
        { name: 'evidence_quality', passed: false, severity: 'block', remediation: 'Add another evidence source.' },
        { name: 'bq', passed: true, severity: 'block' },
      ],
    } }) } });
    fireEvent.click(await screen.findByRole('button', { name: /submit for review/i }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText(/evidence quality/i)).toBeInTheDocument();
    expect(within(alert).getByText(/add another evidence source/i)).toBeInTheDocument();
    expect(within(alert).queryByText(/^bq$/i)).not.toBeInTheDocument();
    expect(confirmDialog).not.toHaveBeenCalled();
    expect(transitionCalls()).toHaveLength(0);
  });

  test('submit is disabled below the 0.70 BQ gate', async () => {
    setup({ blueprint: { blueprint_quality_score: 0.64 } });
    expect(await screen.findByRole('button', { name: /submit for review/i })).toBeDisabled();
    expect(screen.getByText(/at least 70 is required/i)).toBeInTheDocument();
  });

  test('a server-side 422 on submit surfaces its message and keeps Draft', async () => {
    confirmDialog.mockResolvedValue(true);
    setup({ handlers: { '/submit-review': () => Promise.reject({ response: { status: 422, data: { detail: 'BQ 0.68 below 0.70' } } }) } });
    fireEvent.click(await screen.findByRole('button', { name: /submit for review/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('BQ 0.68 below 0.70', expect.anything()));
    expect(screen.getByRole('button', { name: /submit for review/i })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /approve blueprint/i })).not.toBeInTheDocument();
  });

  test('double-clicking submit sends one request', async () => {
    let release;
    confirmDialog.mockResolvedValue(true);
    setup({ handlers: { '/submit-review': () => new Promise((r) => { release = () => r({ data: { ...bp, approval_status: 'under_review' } }); }) } });
    const btn = await screen.findByRole('button', { name: /submit for review/i });
    fireEvent.click(btn);
    fireEvent.click(btn);
    await waitFor(() => expect(transitionCalls()).toHaveLength(1));
    expect(screen.getByRole('button', { name: /checking gates/i })).toBeDisabled();
    release();
    await screen.findByRole('button', { name: /approve blueprint/i });
    expect(transitionCalls()).toHaveLength(1);
  });

  test('governance approves an under-review blueprint with a required reason', async () => {
    setup({
      blueprint: { approval_status: 'under_review' },
      handlers: { '/approve': (body) => Promise.resolve({ data: { ...bp, approval_status: 'approved', reason: body.reason } }) },
    });
    fireEvent.click(await screen.findByRole('button', { name: /approve blueprint/i }));
    const confirmBtn = screen.getByRole('button', { name: /confirm approval/i });
    expect(confirmBtn).toBeDisabled(); // reason required

    fireEvent.change(screen.getByLabelText(/approval reason/i), { target: { value: '  Validated with SMEs  ' } });
    fireEvent.click(confirmBtn);

    await waitFor(() => expect(mockPost).toHaveBeenCalledWith('/blueprints/bp-1/approve', { reason: 'Validated with SMEs' }));
    expect(toast.success).toHaveBeenCalledWith('Blueprint approved');
    // Approved: workflow panel gone, status reflected, form re-resolved (auto-built on approval).
    await waitFor(() => expect(screen.queryByRole('button', { name: /approve blueprint/i })).not.toBeInTheDocument());
    expect(screen.getAllByText('approved').length).toBeGreaterThan(0);
    await waitFor(() => expect(mockGet.mock.calls.filter(([u]) => String(u).includes('/latest-session-form')).length).toBe(2));
  });

  test('a 403 on approve explains the server rejected it and keeps the form open', async () => {
    setup({
      role: 'assessor',
      blueprint: { approval_status: 'under_review' },
      handlers: { '/approve': () => Promise.reject({ response: { status: 403, data: { detail: 'Forbidden' } } }) },
    });
    fireEvent.click(await screen.findByRole('button', { name: /approve blueprint/i }));
    fireEvent.change(screen.getByLabelText(/approval reason/i), { target: { value: 'ok' } });
    fireEvent.click(screen.getByRole('button', { name: /confirm approval/i }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/server rejected this action/i), expect.anything()));
    expect(screen.getByLabelText(/approval reason/i)).toBeInTheDocument(); // still open to retry/cancel
  });

  test('no workflow on already-approved blueprints for non-governance roles', async () => {
    setup({ role: 'assessor', blueprint: { approval_status: 'approved' } });
    await screen.findByRole('heading', { name: 'Tech Lead' });
    expect(screen.queryByRole('button', { name: /submit for review/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approve blueprint/i })).not.toBeInTheDocument();
  });
});
