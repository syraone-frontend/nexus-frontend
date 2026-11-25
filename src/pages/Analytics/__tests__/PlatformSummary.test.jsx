import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import '@/i18n';
import PlatformSummary from '../PlatformSummary';
import api from '@/lib/http';

vi.mock('@/lib/http', () => ({
  translateError: () => 'boom',
  default: { get: vi.fn() },
}));

beforeEach(() => vi.clearAllMocks());

describe('PlatformSummary', () => {
  it('renders counts and the blueprint status breakdown from dashboard-summary', async () => {
    api.get.mockResolvedValue({ data: {
      counts: { users: 12, item_banks: 2, items: 340, reports: 7, blueprints: 4, completed_scoring_runs: 9, failed_scoring_runs: 1, role_fit_runs: 3 },
      blueprint_status: { approved: 3, draft: 1, deprecated: 2, archived: 0 },
    } });
    render(<PlatformSummary />);
    await waitFor(() => expect(screen.getByTestId('summary-users')).toHaveTextContent('12'));
    expect(api.get).toHaveBeenCalledWith('/analytics/dashboard-summary');
    expect(screen.getByTestId('summary-items')).toHaveTextContent('340');
    expect(screen.getByTestId('summary-failed_scoring_runs')).toHaveTextContent('1');
    expect(screen.getByText('Approved')).toBeInTheDocument();
    expect(screen.getByText('Draft')).toBeInTheDocument();
    // zero-count statuses are left out
    expect(screen.queryByText('Archived')).not.toBeInTheDocument();
    // every backend status has a label (deprecated/archived were missing from glossary)
    expect(screen.getByText('Deprecated')).toBeInTheDocument();
    // aggregates only: no composite/overall score is shown
    expect(screen.queryByText(/composite|overall/i)).not.toBeInTheDocument();
  });

  it('shows the error when the request fails', async () => {
    api.get.mockRejectedValue(new Error('x'));
    render(<PlatformSummary />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('boom'));
  });
});
