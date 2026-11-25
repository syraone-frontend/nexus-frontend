import { describe, it, expect, vi, afterEach } from 'vitest';
import { formatRelativeTime, parseServerDate } from '../formatRelativeTime';

const t = (key, opts) => (opts ? `${key}:${opts.count}` : key);

describe('formatRelativeTime (BUG-24)', () => {
  afterEach(() => vi.useRealTimers());

  it('reads an offset-less server timestamp as UTC', () => {
    expect(parseServerDate('2026-11-25T00:06:15').toISOString()).toBe('2026-11-25T00:06:15.000Z');
    expect(parseServerDate('2026-11-25T00:06:15.123456').getTime()).toBe(Date.UTC(2026, 10, 25, 0, 6, 15, 123));
  });

  it('leaves timestamps with an offset alone', () => {
    expect(parseServerDate('2026-11-25T02:06:15+02:00').toISOString()).toBe('2026-11-25T00:06:15.000Z');
  });

  it('says just now for a naive UTC time seconds ago', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-25T00:06:30Z'));
    expect(formatRelativeTime('2026-11-25T00:06:15', t)).toBe('common:timeAgo.justNow');
  });
});
