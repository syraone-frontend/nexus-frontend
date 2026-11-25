import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@/i18n';
import RetentionPurgeCard from '../RetentionPurgeCard';
import api from '@/lib/http';
import { confirmDialog } from '@/store/confirmStore';

vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));
vi.mock('@/store/toastStore', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/http', () => ({
  translateError: (e) => e?.message || 'error',
  default: {
    get: vi.fn(() => Promise.resolve({ data: { retention: { data_months: 18, audit_months: 30, deletion_request_days: 30 } } })),
    post: vi.fn(),
  },
}));

beforeEach(() => { vi.clearAllMocks(); confirmDialog.mockReset(); });

const runButton = () => screen.getByRole('button', { name: 'Run purge' });
const phraseInput = () => screen.getByLabelText(/Type PURGE/);

describe('RetentionPurgeCard', () => {
  it('describes the policy from v1-config and stays disabled until the phrase is typed', async () => {
    render(<RetentionPurgeCard />);
    await waitFor(() => expect(screen.getByText(/older than 18 months/)).toBeInTheDocument());
    expect(screen.getByText(/older than 30 months/)).toBeInTheDocument();
    expect(runButton()).toBeDisabled();
    fireEvent.change(phraseInput(), { target: { value: 'purg' } });
    expect(runButton()).toBeDisabled();
    fireEvent.change(phraseInput(), { target: { value: 'purge' } });
    expect(runButton()).toBeEnabled();
  });

  it('does not purge when the confirm is declined', async () => {
    confirmDialog.mockResolvedValue(false);
    render(<RetentionPurgeCard />);
    fireEvent.change(phraseInput(), { target: { value: 'PURGE' } });
    fireEvent.click(runButton());
    await waitFor(() => expect(confirmDialog).toHaveBeenCalledTimes(1));
    expect(confirmDialog.mock.calls[0][1]).toMatchObject({ destructive: true });
    expect(api.post).not.toHaveBeenCalled();
  });

  it('purges after confirm and lists what was deleted', async () => {
    confirmDialog.mockResolvedValue(true);
    api.post.mockResolvedValue({ data: { status: 'completed', deleted: { audit_events: 4, responses: 10 } } });
    const onPurged = vi.fn();
    render(<RetentionPurgeCard onPurged={onPurged} />);
    fireEvent.change(phraseInput(), { target: { value: 'PURGE' } });
    fireEvent.click(runButton());
    await waitFor(() => expect(screen.getByTestId('purge-result')).toBeInTheDocument());
    expect(api.post).toHaveBeenCalledWith('/admin/retention/purge');
    expect(screen.getByText('Deleted 14 rows in total.')).toBeInTheDocument();
    // table keys render as translated labels, not raw identifiers
    expect(screen.getByText('Responses')).toBeInTheDocument();
    expect(screen.getByText('Audit events')).toBeInTheDocument();
    expect(onPurged).toHaveBeenCalled();
    // the phrase resets so a second run needs typing again
    expect(runButton()).toBeDisabled();
  });

  it('shows the API error when the purge fails', async () => {
    confirmDialog.mockResolvedValue(true);
    api.post.mockRejectedValue(new Error('forbidden'));
    render(<RetentionPurgeCard />);
    fireEvent.change(phraseInput(), { target: { value: 'PURGE' } });
    fireEvent.click(runButton());
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('forbidden'));
  });
});
