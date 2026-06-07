import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import AnalyticsDashboard from '../AnalyticsDashboard';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn((url) => {
  if (url === '/analytics/items/stats') return Promise.resolve({ data: [
    { item_code: 'Q1', domain_id: 'D1', dimension_id: 'reasoning', method_family: 'likert', response_count: 10, mean_score: 3.2, score_sd: 0.5 },
    { item_code: 'Q2', domain_id: 'D2', dimension_id: 'empathy', method_family: 'sjt', response_count: 8, mean_score: 4.0, score_sd: 0.3 },
  ] });
  return Promise.resolve({ data: {} });
}) } }));

function renderPage(entry = '/analytics?items.search=empathy') {
  return render(<MemoryRouter initialEntries={[entry]}><AnalyticsDashboard /></MemoryRouter>);
}

describe('AnalyticsDashboard items filtering', () => {
  beforeEach(() => vi.clearAllMocks());
  it('hydrates the prefixed search from the URL and narrows the items table', async () => {
    renderPage('/analytics?items.search=empathy');
    // open the items tab — TabsTrigger renders as role="tab"
    await waitFor(() => expect(screen.getByRole('tab', { name: /items/i })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('tab', { name: /items/i }));
    await waitFor(() => expect(screen.getByText('Q2')).toBeInTheDocument());
    expect(screen.queryByText('Q1')).not.toBeInTheDocument();
  });
});
