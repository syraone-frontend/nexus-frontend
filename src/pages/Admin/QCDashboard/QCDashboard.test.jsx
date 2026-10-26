import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import QCDashboard from './QCDashboard';

const GOV = {
  validity_state: 'PASS_WITH_LIMITS',
  qc_flag_count: 3,
  output_states: { 'D1-CE': 'NOT_RELIABLY_MEASURED', 'D3-LD': 'HIDDEN' },
  dimension_rq_levels: { 'D1-CE': 'RQ-2', 'D3-LD': 'RQ-3' },
  qc_flags: [
    { severity: 'moderate', flag_type: 'reverse_inconsistency', dimension_id: 'D1-CE' },
    { severity: 'severe', flag_type: 'straightlining', dimension_id: 'D3-LD' },
    { severity: 'moderate', flag_type: 'fatigue', dimension_id: null },
  ],
};

vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || 'error',
  default: { get: vi.fn() },
}));

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QCDashboard />
    </MemoryRouter>
  );
}

describe('QCDashboard deep link', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads the session from ?session= automatically and lists every QC flag', async () => {
    const { default: api } = await import('@/lib/http');
    api.get.mockResolvedValue({ data: GOV });

    renderAt('/admin/qc?session=e06e2f84-46ff-4be5-ace7-3802023166e4');

    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith('/scoring/sessions/e06e2f84-46ff-4be5-ace7-3802023166e4/governance')
    );
    expect(await screen.findByText('PASS_WITH_LIMITS')).toBeInTheDocument();
    expect(screen.getByDisplayValue('e06e2f84-46ff-4be5-ace7-3802023166e4')).toBeInTheDocument();

    const card = screen.getByTestId('qc-flags-card');
    expect(card).toHaveTextContent('Reverse-item inconsistency');
    expect(card).toHaveTextContent('Straightlining');
    expect(card).toHaveTextContent('Fatigue');
    expect(card).toHaveTextContent('Severe');
    expect(card).toHaveTextContent('D3-LD');
    expect(card).toHaveTextContent('Session-wide');
    expect(screen.queryByText('No session loaded')).not.toBeInTheDocument();
  });

  it('shows the translated error instead of a blank page when the load fails', async () => {
    const { default: api } = await import('@/lib/http');
    api.get.mockRejectedValue(new Error('This session has not been scored yet.'));

    renderAt('/admin/qc?session=abc');

    expect(await screen.findByText('This session has not been scored yet.')).toBeInTheDocument();
    expect(screen.queryByText('No session loaded')).not.toBeInTheDocument();
  });

  it('without a session param stays on the manual form and calls nothing', async () => {
    const { default: api } = await import('@/lib/http');
    renderAt('/admin/qc');
    expect(await screen.findByText('No session loaded')).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });
});
