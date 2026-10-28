import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotificationBell from '../NotificationBell';
import { notificationsChanged } from '@/lib/notificationsBus';
import api from '@/lib/http';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k, o) => (o?.count != null ? `${k}:${o.count}` : k), i18n: { language: 'en' } }),
}));

const auth = vi.hoisted(() => ({ user: { role: 'candidate' } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));

function renderBell() {
  return render(<MemoryRouter><NotificationBell /></MemoryRouter>);
}

describe('NotificationBell — badge freshness (NEXUS-29)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation((url) => {
      if (url.includes('unread-count')) return Promise.resolve({ data: { unread: 3 } });
      return Promise.resolve({ data: [] });
    });
  });
  afterEach(() => vi.useRealTimers());

  it('shows the unread badge from the server', async () => {
    renderBell();
    expect(await screen.findByText('3')).toBeInTheDocument();
  });

  // The bell lives in the persistent AppLayout, so navigating to the
  // Notifications page and back never remounts it. Before the fix its badge
  // only changed on a 60s poll, so a just-marked-read feed kept showing the
  // stale count until the timer happened to fire.
  it('refetches the count when notifications are marked read elsewhere', async () => {
    renderBell();
    await screen.findByText('3');

    api.get.mockImplementation((url) => {
      if (url.includes('unread-count')) return Promise.resolve({ data: { unread: 0 } });
      return Promise.resolve({ data: [] });
    });
    notificationsChanged();

    await waitFor(() => expect(screen.queryByText('3')).not.toBeInTheDocument());
  });

  it('refreshes the count when the dropdown is opened', async () => {
    renderBell();
    await screen.findByText('3');
    const before = api.get.mock.calls.filter((c) => c[0].includes('unread-count')).length;

    fireEvent.click(screen.getByRole('button'));

    await waitFor(() =>
      expect(api.get.mock.calls.filter((c) => c[0].includes('unread-count')).length).toBeGreaterThan(before));
  });

  // F-02: every role's notification used to link to the admin report
  it.each([
    ['candidate', '/reports/s1/candidate'],
    ['manager', '/reports/s1/hiring_manager'],
    ['analytics', '/notifications'],
  ])('links a %s to %s', async (role, href) => {
    auth.user = { role };
    api.get.mockImplementation((url) => {
      if (url.includes('unread-count')) return Promise.resolve({ data: { unread: 1 } });
      return Promise.resolve({ data: [{ id: 'n1', kind: 'session_completed', session_id: 's1', title: 'FEED ITEM' }] });
    });
    renderBell();
    await screen.findByText('1');
    fireEvent.click(screen.getByRole('button'));

    const item = await screen.findByText('FEED ITEM');
    expect(item.closest('a')).toHaveAttribute('href', href);
    auth.user = { role: 'candidate' };
  });

  it('stops listening once unmounted', async () => {
    const { unmount } = renderBell();
    await screen.findByText('3');
    unmount();
    const before = api.get.mock.calls.length;
    notificationsChanged();
    await new Promise((r) => setTimeout(r, 10));
    expect(api.get.mock.calls.length).toBe(before);
  });
});
