import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import NotificationsCenter from '../NotificationsCenter';

vi.mock('@/lib/http', () => ({ default: {
  get: vi.fn(() => Promise.resolve({ data: [
    { id: 'n1', kind: 'qc_flag', title: 'QC flag raised', detail: 'item inconsistency', created_at: new Date().toISOString(), read_at: null },
    { id: 'n2', kind: 'session_completed', title: 'Layla completed assessment', detail: 'composite 75', created_at: new Date().toISOString(), read_at: '2026-06-01T00:00:00Z' },
  ] })),
  post: vi.fn(() => Promise.resolve({ data: {} })),
} }));

function renderPage(entry = '/notifications') {
  return render(<MemoryRouter initialEntries={[entry]}><NotificationsCenter /></MemoryRouter>);
}

describe('NotificationsCenter filtering', () => {
  beforeEach(() => vi.clearAllMocks());
  it('search narrows the feed by title', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('QC flag raised')).toBeInTheDocument());
    expect(screen.getByText('Layla completed assessment')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/search notifications/i), { target: { value: 'layla' } });
    await waitFor(() => expect(screen.queryByText('QC flag raised')).not.toBeInTheDocument());
  });
  it('unread toggle from URL hides read events', async () => {
    renderPage('/notifications?unread=true');
    await waitFor(() => expect(screen.getByText('QC flag raised')).toBeInTheDocument());
    expect(screen.queryByText('Layla completed assessment')).not.toBeInTheDocument();
  });
});
