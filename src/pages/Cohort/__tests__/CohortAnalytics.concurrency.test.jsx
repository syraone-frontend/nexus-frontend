import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn(() => Promise.resolve({ data: [
      { session_id: 's1', use_case: 'coaching' },
      { session_id: 's2', use_case: 'coaching' },
      { session_id: 's3', use_case: 'coaching' },
    ] })),
  },
  translateError: () => null,
}));
// Reports that never come back: a sequential loop would ask for only the first
vi.mock('@/api/sessionReport', () => ({
  getBestSessionReport: vi.fn(() => new Promise(() => {})),
  dedupeReportsBySession: (r) => r,
}));

import { getBestSessionReport } from '@/api/sessionReport';
import CohortAnalytics from '../CohortAnalytics';

// F-13: up to 50 sessions × 2 requests were fetched one after another.
describe('CohortAnalytics loading', () => {
  beforeEach(() => vi.clearAllMocks());

  it('requests the session reports concurrently', async () => {
    render(<MemoryRouter initialEntries={['/cohort']}><CohortAnalytics /></MemoryRouter>);
    await waitFor(() => expect(getBestSessionReport).toHaveBeenCalledTimes(3));
  });
});
