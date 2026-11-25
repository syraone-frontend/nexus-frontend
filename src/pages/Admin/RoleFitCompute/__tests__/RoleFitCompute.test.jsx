import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import '@/i18n';

vi.mock('@/lib/http', async (orig) => {
  const real = await orig();
  return { ...real, default: { get: vi.fn(() => Promise.resolve({ data: [] })) } };
});
vi.mock('@/api/scoring', () => ({ computeRoleFit: vi.fn() }));
vi.mock('@/components/ManualOverrideBanner', () => ({ ManualOverrideBanner: () => null }));

import { computeRoleFit } from '@/api/scoring';
import RoleFitCompute from '../RoleFitCompute';

beforeEach(() => vi.clearAllMocks());

describe('RoleFitCompute', () => {
  test('posts session + blueprint and shows band and per-dimension fit, never an overall score', async () => {
    computeRoleFit.mockResolvedValue({
      id: 'rf1', overall_fit_score: 0.8765, fit_band: 'Good Fit', confidence: 'High',
      governance_state: 'advisory_only', coverage_ratio: 0.9, dimensions_above_target: 3, dimensions_below_target: 1,
      blueprint_version: '1.2',
      dimension_fits: [{ id: 'd1', dimension_id: 'D2.1', person_score: 61, target_score: 55, weight: 0.4, fit_value: 0.9, gap: 0.06 }],
    });
    render(<RoleFitCompute />);
    fireEvent.change(screen.getByLabelText(/session id/i), { target: { value: 's1' } });
    fireEvent.change(await screen.findByPlaceholderText(/blueprint id/i), { target: { value: 'b1' } });
    fireEvent.click(screen.getByRole('button', { name: /compute role-fit/i }));

    await waitFor(() => expect(computeRoleFit).toHaveBeenCalledWith('s1', 'b1'));
    const result = await screen.findByTestId('role-fit-result');
    expect(result).toHaveTextContent('Good Fit');
    expect(result).toHaveTextContent('90%');
    expect(result).toHaveTextContent('Advisory only');
    expect(result).toHaveTextContent('D2.1');
    expect(result).not.toHaveTextContent('0.88');
    expect(result).not.toHaveTextContent('87');
  });
});
