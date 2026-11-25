import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const navigateSpy = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateSpy };
});
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k) => k, i18n: { language: 'en' } }) }));
vi.mock('@/lib/http', () => ({ default: { get: vi.fn() } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'candidate' } }) }));

import api from '@/lib/http';
import CompletionScreen from '../CompletionScreen';

describe('CompletionScreen', () => {
  beforeEach(() => { vi.clearAllMocks(); vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  // F-02: the candidate used to get the full admin report and its PDF
  it('opens the candidate report and its PDF after completion', async () => {
    api.get
      .mockResolvedValueOnce({ data: [
        { id: 'rC', audience_type: 'candidate' },
        { id: 'rA', audience_type: 'admin' },
      ] })
      .mockResolvedValueOnce({ data: new Uint8Array([37, 80, 68, 70]) });

    render(<MemoryRouter><CompletionScreen sessionId="s1" /></MemoryRouter>);

    // Advance 2s initial delay then flush promises so checkReport runs
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });

    expect(api.get).toHaveBeenCalledWith('/reports/rC/pdf', { responseType: 'blob' });
    expect(api.get).not.toHaveBeenCalledWith('/reports/rA/pdf', expect.anything());

    const viewBtn = screen.getByText('completion.viewReport');
    fireEvent.click(viewBtn);
    expect(navigateSpy).toHaveBeenCalledWith('/reports/s1/candidate');
  });

  // F-10: the 2s retry kept polling after the candidate left the page.
  it('stops polling for the report once unmounted', async () => {
    api.get.mockResolvedValue({ data: [] });

    const { unmount } = render(<MemoryRouter><CompletionScreen sessionId="s1" /></MemoryRouter>);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });
    expect(api.get).toHaveBeenCalledTimes(1);

    unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  // A report the release gate holds can't be downloaded (409) until approved:
  // say it is being reviewed instead of polling for a minute.
  it('shows the under-review state for a held candidate report and fetches no PDF', async () => {
    api.get.mockResolvedValue({ data: [
      { id: 'rC', audience_type: 'candidate', release_decision: 'restricted_pending_review', human_review_required: true },
    ] });

    render(<MemoryRouter><CompletionScreen sessionId="s1" /></MemoryRouter>);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });

    expect(screen.getByTestId('report-under-review')).toBeInTheDocument();
    expect(screen.getByText('reports:viewer.candidateHeld.underReview.title')).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith('/reports/rC/pdf', expect.anything());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('completion.reportProcessing')).not.toBeInTheDocument();
  });
});
