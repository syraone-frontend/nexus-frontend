import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

const navigateSpy = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateSpy };
});
vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(() => Promise.resolve({ data: [
    { id: 's1', status: 'completed', use_case: 'developmental', form_name: 'Alpha Form', completion_ratio: 1, started_at: '2026-06-01T00:00:00Z' },
  ] })) },
}));

import CandidateDashboard from '../CandidateDashboard';

describe('CandidateDashboard report navigation', () => {
  beforeEach(() => vi.clearAllMocks());

  it('opens the full report at a valid audience route for a completed session', async () => {
    render(<MemoryRouter initialEntries={['/assessments']}><CandidateDashboard /></MemoryRouter>);
    const viewBtn = await screen.findByRole('button', { name: 'View Report' });
    fireEvent.click(viewBtn);
    // Must include the :audience segment — a bare /reports/s1 hits the SPA 404.
    await waitFor(() =>
      expect(navigateSpy).toHaveBeenCalledWith('/reports/s1/candidate'));
  });
});
