import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import '@/i18n';

vi.mock('@/api/scoring', async (orig) => {
  const real = await orig();
  return {
    ...real,
    getScoringRun: vi.fn(() => Promise.resolve({ id: 'run-9', status: 'completed' })),
    listExceptionFlags: vi.fn(() => Promise.resolve([])),
    rerunPipeline: vi.fn(),
    reloadCalibration: vi.fn(),
    getCalibrationMeta: vi.fn(),
  };
});
vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));

import useAuthStore from '@/store/authStore';
import { getScoringRun, rerunPipeline, reloadCalibration } from '@/api/scoring';
import { confirmDialog } from '@/store/confirmStore';
import ScoringInternalsPanel from '../ScoringInternalsPanel';

const META = {
  irt_2pl: { loaded: true, items_calibrated: 120 },
  ggum: { loaded: false, items_calibrated: 0 },
  gaussian_ip: { loaded: false, items_calibrated: 0 },
};

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: { role: 'admin' } });
});

describe('ScoringInternalsPanel', () => {
  test('inspects a run by id', async () => {
    render(<ScoringInternalsPanel />);
    fireEvent.change(screen.getByLabelText(/scoring run id/i), { target: { value: ' run-9 ' } });
    fireEvent.click(screen.getByRole('button', { name: /inspect run/i }));
    await waitFor(() => expect(getScoringRun).toHaveBeenCalledWith('run-9'));
    expect(await screen.findByText(/no exception flags/i)).toBeInTheDocument();
  });

  test('calibration reload asks first and does nothing when cancelled', async () => {
    confirmDialog.mockResolvedValue(false);
    render(<ScoringInternalsPanel />);
    fireEvent.click(screen.getByRole('button', { name: /reload calibrations/i }));
    await waitFor(() => expect(confirmDialog).toHaveBeenCalled());
    expect(reloadCalibration).not.toHaveBeenCalled();
  });

  test('confirmed calibration reload shows the fresh metadata', async () => {
    confirmDialog.mockResolvedValue(true);
    reloadCalibration.mockResolvedValue(META);
    render(<ScoringInternalsPanel />);
    fireEvent.click(screen.getByRole('button', { name: /reload calibrations/i }));
    expect(await screen.findByTestId('calibration-meta')).toHaveTextContent('120');
    expect(screen.getByText(/calibrations reloaded/i)).toBeInTheDocument();
  });

  test('pipeline rerun by session id goes through the confirm', async () => {
    confirmDialog.mockResolvedValue(true);
    rerunPipeline.mockResolvedValue({ status: 'partial', skipped_stages: [{ stage: 'role_fit', reason: 'NO_BLUEPRINT' }], domain6_run_id: 'd6-2', role_fit_run_id: null });
    render(<ScoringInternalsPanel />);
    fireEvent.change(screen.getByLabelText(/^session id$/i), { target: { value: 's7' } });
    fireEvent.click(screen.getByRole('button', { name: /re-run pipeline/i }));
    await waitFor(() => expect(rerunPipeline).toHaveBeenCalledWith('s7'));
    expect(await screen.findByText('d6-2')).toBeInTheDocument();
    expect(screen.getByText('Role fit')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('status: Partial');
  });

  test('an assessor gets no calibration reload', () => {
    useAuthStore.setState({ user: { role: 'assessor' } });
    render(<ScoringInternalsPanel />);
    expect(screen.queryByRole('button', { name: /reload calibrations/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /re-run pipeline/i })).toBeInTheDocument();
  });
});
