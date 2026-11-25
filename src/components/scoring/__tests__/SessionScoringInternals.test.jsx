import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import '@/i18n';

vi.mock('@/api/scoring', async (orig) => {
  const real = await orig();
  return {
    ...real,
    getScoringRun: vi.fn(),
    listExceptionFlags: vi.fn(),
    rerunPipeline: vi.fn(),
    getDomain6Scores: vi.fn(),
  };
});
vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));

import useAuthStore from '@/store/authStore';
import { getScoringRun, listExceptionFlags, rerunPipeline, getDomain6Scores } from '@/api/scoring';
import { confirmDialog } from '@/store/confirmStore';
import SessionScoringInternals from '../SessionScoringInternals';

const STATUS = { status: 'complete', scoring_run_id: 'run-1', domain6_run_id: 'd6-1' };

function setRole(role) {
  useAuthStore.setState({ user: role ? { role } : null });
}

beforeEach(() => {
  vi.clearAllMocks();
  getScoringRun.mockResolvedValue({
    id: 'run-1', status: 'completed', scoring_version: 'v3', synthesis_weight_version: 'w2',
    governance_results: { validity_state: 'VALID', qc_flag_count: 2 },
  });
  listExceptionFlags.mockResolvedValue([
    { id: 'f1', construct_family: 'personality', dimension_id: 'D1.3', trigger: 'low_precision', severity: 'warning', details: { se: 0.512 } },
  ]);
  getDomain6Scores.mockResolvedValue({
    run: { confidence: 'High', formula_version: 'd6-v1', computed_at: '2026-11-20T10:00:00' },
    scores: [
      { id: 's1', index_code: 'CAI', score_value: 71.2, governance_state: 'VISIBLE' },
      { id: 's2', index_code: 'PDRI', score_value: 40, governance_state: 'BLOCKED', blocked_reason: 'thin inputs' },
    ],
    cai_band: 'Good fit with manageable stretch',
  });
});

describe('SessionScoringInternals', () => {
  test('admin sees the run, its exception flags and Domain 6 indices', async () => {
    setRole('admin');
    render(<SessionScoringInternals sessionId="s1" pipelineStatus={STATUS} />);

    expect(await screen.findByText('Low precision')).toBeInTheDocument();
    expect(screen.getByText('D1.3')).toBeInTheDocument();
    expect(screen.getByText(/se: 0.512/)).toBeInTheDocument();
    expect(getScoringRun).toHaveBeenCalledWith('run-1');
    expect(listExceptionFlags).toHaveBeenCalledWith('run-1');

    expect(await screen.findByText('Contextual Alignment Index')).toBeInTheDocument();
    expect(screen.getByText('Good fit with manageable stretch')).toBeInTheDocument();
    expect(screen.getByText('thin inputs')).toBeInTheDocument();
    expect(getDomain6Scores).toHaveBeenCalledWith('s1');
  });

  test('cancelling the re-run confirm does not call the backend', async () => {
    setRole('assessor');
    confirmDialog.mockResolvedValue(false);
    render(<SessionScoringInternals sessionId="s1" pipelineStatus={STATUS} />);

    fireEvent.click(await screen.findByRole('button', { name: /re-run pipeline/i }));
    await waitFor(() => expect(confirmDialog).toHaveBeenCalled());
    expect(rerunPipeline).not.toHaveBeenCalled();
  });

  test('confirming the re-run calls the backend and refreshes pipeline status', async () => {
    setRole('assessor');
    confirmDialog.mockResolvedValue(true);
    rerunPipeline.mockResolvedValue({ status: 'complete', skipped_stages: [] });
    const onPipelineChanged = vi.fn().mockResolvedValue(undefined);
    render(<SessionScoringInternals sessionId="s1" pipelineStatus={STATUS} onPipelineChanged={onPipelineChanged} />);

    fireEvent.click(await screen.findByRole('button', { name: /re-run pipeline/i }));
    await waitFor(() => expect(rerunPipeline).toHaveBeenCalledWith('s1'));
    expect(onPipelineChanged).toHaveBeenCalled();
    expect(await screen.findByRole('status')).toHaveTextContent(/status: Complete/);
  });

  test('governance sees the run but not the re-run action or Domain 6', async () => {
    setRole('governance');
    render(<SessionScoringInternals sessionId="s1" pipelineStatus={STATUS} />);

    expect(await screen.findByText('Low precision')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /re-run pipeline/i })).not.toBeInTheDocument();
    expect(getDomain6Scores).not.toHaveBeenCalled();
  });

  test.each(['manager', 'analytics', 'candidate'])('%s sees nothing and triggers no calls', (role) => {
    setRole(role);
    const { container } = render(<SessionScoringInternals sessionId="s1" pipelineStatus={STATUS} />);
    expect(container).toBeEmptyDOMElement();
    expect(getScoringRun).not.toHaveBeenCalled();
    expect(getDomain6Scores).not.toHaveBeenCalled();
  });

  test('an unscored session makes no calls', () => {
    setRole('admin');
    const { container } = render(<SessionScoringInternals sessionId="s1" pipelineStatus={{ status: 'pending' }} />);
    expect(container).toBeEmptyDOMElement();
    expect(getScoringRun).not.toHaveBeenCalled();
  });

  test('shows a translated error when the run cannot be loaded', async () => {
    setRole('admin');
    getScoringRun.mockRejectedValue({ response: { status: 404, data: { error_code: 'SCORING_RUN_NOT_FOUND' } } });
    render(<SessionScoringInternals sessionId="s1" pipelineStatus={{ scoring_run_id: 'run-1' }} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be found/i);
  });
});
