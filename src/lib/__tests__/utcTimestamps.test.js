import { describe, it, expect } from 'vitest';
import { markUtcTimestamps } from '../utcTimestamps';

describe('markUtcTimestamps (BUG-24)', () => {
  it('marks naive ISO datetimes as UTC, deeply', () => {
    const out = markUtcTimestamps({ a: '2026-11-25T01:15:00', b: [{ c: '2026-11-25T01:15:00.123456' }] });
    expect(out.a).toBe('2026-11-25T01:15:00Z');
    expect(out.b[0].c).toBe('2026-11-25T01:15:00.123456Z');
    expect(new Date(out.a).toISOString()).toBe('2026-11-25T01:15:00.000Z');
  });

  it('leaves offsets, dates, free text and non-strings alone', () => {
    const input = { z: '2026-11-25T01:15:00Z', o: '2026-11-25T03:15:00+02:00', d: '2026-11-25', t: 'met at 2026-11-25T01:15:00', n: 3, x: null, f: true };
    expect(markUtcTimestamps(input)).toEqual(input);
  });
});
