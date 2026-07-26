import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import CandidateDashboard from '../CandidateDashboard';

vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(() => Promise.resolve({ data: [
    { id: 's1', status: 'completed', use_case: 'developmental', form_name: 'Alpha Form', completion_ratio: 1, started_at: '2026-06-01T00:00:00Z' },
    { id: 's2', status: 'in_progress', use_case: 'coaching', form_name: 'Beta Form', completion_ratio: 0.5, started_at: '2026-06-05T00:00:00Z' },
    { id: 's3', status: 'expired', use_case: 'developmental', form_name: 'Gamma Form', completion_ratio: 1, started_at: '2026-06-03T00:00:00Z' },
  ] })) },
}));

function renderPage(entry = '/assessments') {
  return render(<MemoryRouter initialEntries={[entry]}><CandidateDashboard /></MemoryRouter>);
}

describe('CandidateDashboard filtering', () => {
  beforeEach(() => vi.clearAllMocks());
  it('shows all sessions, then narrows by status from URL', async () => {
    renderPage('/assessments?status=completed');
    await waitFor(() => expect(screen.getByText('Alpha Form')).toBeInTheDocument());
    expect(screen.queryByText('Beta Form')).not.toBeInTheDocument();
  });

  it('offers report access for expired terminal sessions', async () => {
    renderPage('/assessments?status=expired');
    await waitFor(() => expect(screen.getByText('Gamma Form')).toBeInTheDocument());
    expect(screen.getByText('View Report')).toBeInTheDocument();
  });
});
