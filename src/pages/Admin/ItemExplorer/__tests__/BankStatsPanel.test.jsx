import { render, screen } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import i18n from '@/i18n';

const mockGet = vi.fn();
vi.mock('@/lib/http', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, default: { get: (...a) => mockGet(...a) } };
});

import BankStatsPanel from '../BankStatsPanel';

beforeEach(async () => {
  mockGet.mockReset();
  await i18n.changeLanguage('en');
});

describe('BankStatsPanel', () => {
  test('shows the aggregate counts for the bank', async () => {
    mockGet.mockResolvedValue({ data: {
      by_domain: { D1: 40, D2: 12 },
      by_method: { likert: 30 },
      by_governance_state: { production: 45, pilot: 7 },
      dif_flagged_count: 3,
    } });
    render(<BankStatsPanel bankId="b1" />);
    expect(await screen.findByTestId('bank-stats-dif')).toHaveTextContent('3');
    expect(screen.getByTestId('bank-stats-domain')).toHaveTextContent('40');
    expect(screen.getByTestId('bank-stats-state')).toHaveTextContent('45');
    expect(mockGet).toHaveBeenCalledWith('/item-banks/b1/stats');
  });

  test('shows the error when stats fail', async () => {
    mockGet.mockRejectedValue({ response: { status: 404, data: { detail: 'Bank not found' } } });
    render(<BankStatsPanel bankId="b1" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Bank not found');
  });
});
