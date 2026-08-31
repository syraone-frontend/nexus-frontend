import { describe, it, expect, vi } from 'vitest';
import { notificationsChanged, onNotificationsChanged } from '@/lib/notificationsBus';

describe('notificationsBus', () => {
  it('calls every subscriber when notifications change', () => {
    const a = vi.fn();
    const b = vi.fn();
    const offA = onNotificationsChanged(a);
    const offB = onNotificationsChanged(b);
    notificationsChanged();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    offA();
    offB();
  });

  it('stops calling a subscriber after it unsubscribes', () => {
    const cb = vi.fn();
    const off = onNotificationsChanged(cb);
    off();
    notificationsChanged();
    expect(cb).not.toHaveBeenCalled();
  });
});
