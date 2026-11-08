import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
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
    await waitFor(() => expect(screen.getByPlaceholderText(/search candidate/i)).toBeInTheDocument());
  });

  it('scopes search + sort to the Composite Ranking section; use case stays page-level', async () => {
    renderPage();
    const ranking = await screen.findByRole('region', { name: /composite ranking/i });
    // Search + sort only affect the ranking table, so they render inside it.
    expect(within(ranking).getByPlaceholderText(/search candidate/i)).toBeInTheDocument();
    expect(within(ranking).getByRole('button', { name: /sort/i })).toBeInTheDocument();
    expect(within(ranking).queryByRole('button', { name: /use case/i })).toBeNull();
    // Use case filters every section, so it sits above the stats, outside the ranking.
    const useCase = screen.getByRole('button', { name: /use case/i });
    expect(ranking.contains(useCase)).toBe(false);
  });
});
