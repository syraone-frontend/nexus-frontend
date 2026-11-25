/**
 * Blueprint history page: lifecycle actions (POST /transition, /version,
 * /translate), quality score (GET /quality-score), version diff
 * (GET /diff/{other}) and outcome weights (POST /recompute-outcome-weights).
 * Each is gated by the backend's role guard, and every write confirms first.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import '@/i18n';

vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));
import { confirmDialog } from '@/store/confirmStore';

vi.mock('@/store/toastStore', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));
import { toast } from '@/store/toastStore';

vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
import { useAuth } from '@/hooks/useAuth';

let BP;
const getMock = vi.fn();
const postMock = vi.fn();
vi.mock('@/lib/http', () => ({
  default: { get: (...a) => getMock(...a), post: (...a) => postMock(...a) },
  // Like the real one: always a string.
  translateError: (e) => {
    const d = e?.response?.data?.detail;
    return typeof d === 'string' ? d : (e?.response?.data?.error_code || e?.message || 'error');
  },
}));

import BlueprintHistory from '../BlueprintHistory';

function routeGets(extra = {}) {
  getMock.mockImplementation((url) => {
    if (url === '/blueprints/bp1') return Promise.resolve({ data: BP });
    if (url === '/blueprints/bp1/audit') return Promise.resolve({ data: [] });
    if (extra[url]) return extra[url]();
    return Promise.reject(new Error(`unexpected GET ${url}`));
  });
}

function renderAs(role) {
  useAuth.mockReturnValue({ user: { id: 'u1', role }, token: 't' });
  return render(
    <MemoryRouter initialEntries={['/admin/blueprints/bp1/history']}>
      <Routes>
        <Route path="/admin/blueprints/:id/history" element={<BlueprintHistory />} />
        <Route path="/admin/blueprints/:id" element={<div>EDITOR PAGE</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

const lifecycle = () => screen.findByTestId('w3bp-lifecycle');

beforeEach(() => {
  BP = {
    id: 'bp1', role_title: 'Data Analyst', blueprint_code: 'DA-01', blueprint_version: '1.1.0',
    approval_status: 'under_review', prior_version_id: 'bp0', translation_status: 'partial', dimensions: [],
  };
  getMock.mockReset();
  postMock.mockReset();
  confirmDialog.mockReset();
  useAuth.mockReset();
  routeGets();
});

describe('BlueprintHistory lifecycle panel', () => {
  it('governance sees approve + return-to-draft; approve needs a reason', async () => {
    renderAs('governance');
    const panel = await lifecycle();
    expect(within(panel).getByRole('button', { name: 'Approve' })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Return to draft' })).toBeInTheDocument();

    await userEvent.click(within(panel).getByRole('button', { name: 'Approve' }));
    expect(within(panel).getByRole('alert')).toHaveTextContent(/add a reason/i);
    expect(confirmDialog).not.toHaveBeenCalled();
    expect(postMock).not.toHaveBeenCalled();
  });

  it('posts the transition with the reason only after confirming', async () => {
    confirmDialog.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    postMock.mockResolvedValue({ data: { ...BP, approval_status: 'draft' } });
    renderAs('admin');
    const panel = await lifecycle();
    expect(within(panel).queryByRole('button', { name: 'Approve' })).toBeNull();

    await userEvent.type(within(panel).getByLabelText('Reason'), 'needs rework');
    await userEvent.click(within(panel).getByRole('button', { name: 'Return to draft' }));
    await waitFor(() => expect(confirmDialog).toHaveBeenCalledTimes(1));
    expect(postMock).not.toHaveBeenCalled();

    await userEvent.click(within(panel).getByRole('button', { name: 'Return to draft' }));
    await waitFor(() =>
      expect(postMock).toHaveBeenCalledWith('/blueprints/bp1/transition', { to_state: 'draft', reason: 'needs rework' }),
    );
    // Refetches the blueprint and its audit trail after the change.
    await waitFor(() => expect(getMock.mock.calls.filter(([u]) => u === '/blueprints/bp1/audit').length).toBe(2));
  });

  it('shows the gate report when the transition is gate-blocked', async () => {
    confirmDialog.mockResolvedValue(true);
    postMock.mockRejectedValue({
      response: { status: 422, data: { error_code: 'GATE_BLOCKED', detail: {
        error: 'gate_blocked',
        gate_report: { validity_tier: 'blocked', checks: [], failures: [] },
      } } },
    });
    renderAs('governance');
    const panel = await lifecycle();
    await userEvent.type(within(panel).getByLabelText('Reason'), 'ok');
    await userEvent.click(within(panel).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(within(panel).getByText('Verification Gates')).toBeInTheDocument());
  });

  it('creates a new version after confirming and opens it', async () => {
    confirmDialog.mockResolvedValue(true);
    postMock.mockResolvedValue({ data: { id: 'bp2', blueprint_version: '2.0.0' } });
    renderAs('assessor');
    const panel = await lifecycle();
    await userEvent.selectOptions(within(panel).getByLabelText('Change type'), 'major');
    await userEvent.type(within(panel).getByLabelText('Change summary'), 'new dims');
    await userEvent.click(within(panel).getByRole('button', { name: 'Create new version' }));
    await waitFor(() =>
      expect(postMock).toHaveBeenCalledWith('/blueprints/bp1/version', { change_type: 'major', change_summary: 'new dims' }),
    );
    expect(await screen.findByText('EDITOR PAGE')).toBeInTheDocument();
  });

  it('fills in Arabic text after confirming and explains a 503', async () => {
    confirmDialog.mockResolvedValue(true);
    postMock.mockRejectedValueOnce({ response: { status: 503, data: { detail: 'Provider down' } } });
    renderAs('governance');
    const panel = await lifecycle();
    expect(within(panel).getByText('Partly translated')).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole('button', { name: 'Fill in Arabic text' }));
    await waitFor(() => expect(postMock).toHaveBeenCalledWith('/blueprints/bp1/translate'));
    expect(await within(panel).findByRole('alert')).toHaveTextContent(/only sends what is left/);
  });

  it('reports every translated field, excluded-dimension reasons included', async () => {
    confirmDialog.mockResolvedValue(true);
    postMock.mockResolvedValueOnce({ data: {
      blueprint_id: 'bp1', translated: { blueprint_fields: 1, dimensions: 2, excluded: 1 },
      left_untranslated: 0, translation_status: 'done',
    } });
    renderAs('governance');
    const panel = await lifecycle();
    await userEvent.click(within(panel).getByRole('button', { name: 'Fill in Arabic text' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Arabic text filled in (4 fields).'));
  });

  it('gives a manager no lifecycle panel and no outcome weights, but quality + diff', async () => {
    renderAs('manager');
    await screen.findByTestId('w3bp-quality');
    expect(screen.queryByTestId('w3bp-lifecycle')).toBeNull();
    expect(screen.queryByTestId('w3bp-outcome')).toBeNull();
    expect(screen.getByTestId('w3bp-diff')).toBeInTheDocument();
  });
});

describe('BlueprintHistory quality, diff and outcome panels', () => {
  it('loads the quality score with its gate status on demand', async () => {
    routeGets({
      '/blueprints/bp1/quality-score': () => Promise.resolve({ data: {
        blueprint_id: 'bp1', bq_score: 0.8123, gate_status: 'selection_ready',
        components: { E_evidence: 0.9, C_clarity: 0.7, S_sme_agreement: 0.5, W_weight_justification: 0.6, R_role_specificity: 0.4 },
      } }),
    });
    renderAs('assessor');
    const panel = await screen.findByTestId('w3bp-quality');
    expect(getMock).not.toHaveBeenCalledWith('/blueprints/bp1/quality-score');
    await userEvent.click(within(panel).getByRole('button', { name: 'Check quality' }));
    expect(await within(panel).findByText('0.812')).toBeInTheDocument();
    expect(within(panel).getByText('Ready for selection')).toBeInTheDocument();
    expect(within(panel).getByText('0.90')).toBeInTheDocument();
  });

  it('diffs against the prior version', async () => {
    routeGets({
      '/blueprints/bp0/diff/bp1': () => Promise.resolve({ data: {
        a: { blueprint_code: 'DA-01', blueprint_version: '1.0.0', role_title: 'Analyst', dimensions: [] },
        b: { blueprint_code: 'DA-01', blueprint_version: '1.1.0', role_title: 'Data Analyst', dimensions: [] },
      } }),
    });
    renderAs('governance');
    const panel = await screen.findByTestId('w3bp-diff');
    await userEvent.click(within(panel).getByRole('button', { name: 'Compare with previous version' }));
    expect(await within(panel).findByText('Analyst')).toBeInTheDocument();
    expect(within(panel).getByText('Data Analyst')).toBeInTheDocument();
    expect(within(panel).getByText(/Compared with version 1\.0\.0/)).toBeInTheDocument();
  });

  it('treats a 404 on the prior version as not available', async () => {
    routeGets({ '/blueprints/bp0/diff/bp1': () => Promise.reject({ response: { status: 404, data: {} } }) });
    renderAs('assessor');
    const panel = await screen.findByTestId('w3bp-diff');
    await userEvent.click(within(panel).getByRole('button', { name: 'Compare with previous version' }));
    expect(await within(panel).findByText(/not available to you/)).toBeInTheDocument();
  });

  it('hides the diff when there is no prior version', async () => {
    BP.prior_version_id = null;
    renderAs('governance');
    await screen.findByTestId('w3bp-quality');
    expect(screen.queryByTestId('w3bp-diff')).toBeNull();
  });

  it('recomputes outcome weights after confirming and shows the data shortfall', async () => {
    confirmDialog.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    postMock.mockResolvedValue({ data: { status: 'insufficient_data', required_records: 30, current_records: 4, missing_scoring_runs: 1 } });
    renderAs('admin');
    const panel = await screen.findByTestId('w3bp-outcome');
    await userEvent.click(within(panel).getByRole('button', { name: 'Recompute weights' }));
    await waitFor(() => expect(confirmDialog).toHaveBeenCalledTimes(1));
    expect(postMock).not.toHaveBeenCalled();
    await userEvent.click(within(panel).getByRole('button', { name: 'Recompute weights' }));
    await waitFor(() => expect(postMock).toHaveBeenCalledWith('/blueprints/bp1/recompute-outcome-weights'));
    expect(await within(panel).findByText(/4 of 30/)).toBeInTheDocument();
    expect(within(panel).getByText(/1 outcome record has no scoring run/)).toBeInTheDocument();
  });

  it('hides outcome weights from an assessor', async () => {
    renderAs('assessor');
    await screen.findByTestId('w3bp-quality');
    expect(screen.queryByTestId('w3bp-outcome')).toBeNull();
  });
});
