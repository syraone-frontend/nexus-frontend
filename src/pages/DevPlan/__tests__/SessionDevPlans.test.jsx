import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import i18n from '@/i18n';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me', role: 'assessor' } }) }));
vi.mock('@/store/confirmStore', () => ({ confirmDialog: vi.fn() }));
vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(), delete: vi.fn() },
  translateError: (err) => err?.response?.data?.detail || 'error',
}));

import api from '@/lib/http';
import { confirmDialog } from '@/store/confirmStore';
import SessionDevPlans from '../SessionDevPlans';

const PLANS = [
  { id: 'p1', session_id: 's1', author_id: 'me', horizon_days: 90, entries: { 'D1-CE': { actions: ['a', 'b'], notes: '' } }, updated_at: '2026-11-01T10:00:00Z' },
  { id: 'p2', session_id: 's1', author_id: 'abcdef12-other', horizon_days: 30, entries: {}, updated_at: '2026-11-02T10:00:00Z' },
];

beforeAll(() => i18n.changeLanguage('en'));
beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue({ data: PLANS });
  api.delete.mockResolvedValue({ data: { ok: true } });
});

describe('SessionDevPlans', () => {
  it('lists every author\'s plans and offers Archive only on mine', async () => {
    const onArchived = vi.fn();
    render(<SessionDevPlans sessionId="s1" onArchived={onArchived} />);
    expect(await screen.findByText('90-day horizon')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/dev-plans/session/s1');
    expect(screen.getByText('abcdef12')).toBeInTheDocument();
    expect(screen.getByText('2 actions')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Archive' })).toHaveLength(1);
  });

  it('archives after confirmation and drops the plan from the list', async () => {
    confirmDialog.mockResolvedValue(true);
    const onArchived = vi.fn();
    render(<SessionDevPlans sessionId="s1" onArchived={onArchived} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/dev-plans/p1'));
    expect(confirmDialog.mock.calls[0][1]).toMatchObject({ destructive: true });
    expect(await screen.findByText('Plan archived.')).toBeInTheDocument();
    expect(screen.queryByText('90-day horizon')).not.toBeInTheDocument();
    expect(onArchived).toHaveBeenCalledWith(PLANS[0]);
  });

  it('does nothing when the confirm is cancelled', async () => {
    confirmDialog.mockResolvedValue(false);
    render(<SessionDevPlans sessionId="s1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    await waitFor(() => expect(confirmDialog).toHaveBeenCalled());
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('shows the server error when archiving is refused', async () => {
    confirmDialog.mockResolvedValue(true);
    api.delete.mockRejectedValue({ response: { status: 403, data: { detail: 'You can only archive plans you authored.' } } });
    render(<SessionDevPlans sessionId="s1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    expect(await screen.findByText('You can only archive plans you authored.')).toBeInTheDocument();
    expect(screen.getByText('90-day horizon')).toBeInTheDocument();
  });

  it('shows an empty state', async () => {
    api.get.mockResolvedValue({ data: [] });
    render(<SessionDevPlans sessionId="s1" />);
    expect(await screen.findByText('No active plans on this session yet.')).toBeInTheDocument();
  });
});
