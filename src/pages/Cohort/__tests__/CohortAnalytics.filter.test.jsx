import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import CohortAnalytics from '../CohortAnalytics';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn((url) => {
  if (url === '/reports') return Promise.resolve({ data: [
    { session_id: 's1', subject_name: 'Omar Farouk', use_case: 'coaching' },
    { session_id: 's2', subject_name: 'Layla Hassan', use_case: 'developmental' },
  ] });
  return Promise.resolve({ data: { layer_a: {}, layer_b: { dimensions: [] } } });
}) } }));

function renderPage(entry = '/cohort') {
  return render(<MemoryRouter initialEntries={[entry]}><CohortAnalytics /></MemoryRouter>);
}

describe('CohortAnalytics filtering', () => {
  beforeEach(() => vi.clearAllMocks());
  it('renders the FilterBar use-case control', async () => {
    renderPage();
    expect(await screen.findByRole('button', { name: /use case/i })).toBeInTheDocument();
  });

  // BUG-23 / PRD Key Decision #4: no single composite score, and no ranking of
  // named candidates by one.
  it('shows no composite ranking and no composite tiles', async () => {
    renderPage();
    await screen.findByRole('button', { name: /use case/i });
    expect(screen.queryByRole('region', { name: /composite ranking/i })).toBeNull();
    expect(screen.queryByText(/composite/i)).toBeNull();
  });
});
