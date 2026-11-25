import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import '@/i18n';

vi.mock('@/api/scoring', () => ({ computeDomain6: vi.fn(), getDomain6Scores: vi.fn() }));
vi.mock('@/components/ManualOverrideBanner', () => ({ ManualOverrideBanner: () => null }));

import { computeDomain6, getDomain6Scores } from '@/api/scoring';
import DomainSixCompute from '../DomainSixCompute';

const RESULT = {
  run: { confidence: 'Moderate', formula_version: 'v1', computed_at: null },
  scores: [{ id: 'a', index_code: 'DII', score_value: 55.5, governance_state: 'DEGRADED' }],
  cai_band: null,
};

function renderPage() {
  return render(<MemoryRouter><DomainSixCompute /></MemoryRouter>);
}

beforeEach(() => vi.clearAllMocks());

describe('DomainSixCompute', () => {
  test('compute needs a context and posts session + context', async () => {
    computeDomain6.mockResolvedValue(RESULT);
    renderPage();
    const compute = screen.getByRole('button', { name: /compute domain 6/i });
    fireEvent.change(screen.getByLabelText(/session id/i), { target: { value: 's1' } });
    expect(compute).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/context id/i), { target: { value: 'c1' } });
    fireEvent.click(compute);
    await waitFor(() => expect(computeDomain6).toHaveBeenCalledWith('s1', 'c1'));
    expect(await screen.findByText('Decision Influence Index')).toBeInTheDocument();
    expect(screen.getByText('55.5')).toBeInTheDocument();
  });

  test('shows latest results with only a session id', async () => {
    getDomain6Scores.mockResolvedValue(RESULT);
    renderPage();
    fireEvent.change(screen.getByLabelText(/session id/i), { target: { value: 's2' } });
    fireEvent.click(screen.getByRole('button', { name: /show latest results/i }));
    await waitFor(() => expect(getDomain6Scores).toHaveBeenCalledWith('s2'));
    expect(await screen.findByText('Degraded')).toBeInTheDocument();
  });

  test('renders the backend error code through the error catalogue', async () => {
    getDomain6Scores.mockRejectedValue({ response: { status: 404, data: { error_code: 'DOMAIN6_NOT_COMPUTED' } } });
    renderPage();
    fireEvent.change(screen.getByLabelText(/session id/i), { target: { value: 's3' } });
    fireEvent.click(screen.getByRole('button', { name: /show latest results/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/haven't been computed/i);
  });
});
