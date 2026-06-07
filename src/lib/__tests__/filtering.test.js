import { describe, it, expect } from 'vitest';
import { textIncludes, withinDays, completionBucketMatch, sortRows } from '../filtering';

describe('textIncludes', () => {
  it('is case-insensitive and ignores surrounding space', () => {
    expect(textIncludes('Omar Farouk', '  omar ')).toBe(true);
    expect(textIncludes('Omar', 'xyz')).toBe(false);
  });
  it('treats empty query as match-all', () => {
    expect(textIncludes('anything', '')).toBe(true);
  });
  it('handles null haystack', () => {
    expect(textIncludes(null, 'a')).toBe(false);
  });
});

describe('withinDays', () => {
  const now = new Date('2026-06-07T12:00:00Z').getTime();
  it('returns true inside the window, false outside', () => {
    const twoDaysAgo = new Date('2026-06-05T12:00:00Z').toISOString();
    expect(withinDays(twoDaysAgo, 7, now)).toBe(true);
    expect(withinDays(twoDaysAgo, 1, now)).toBe(false);
  });
  it('returns false for null dates', () => {
    expect(withinDays(null, 7, now)).toBe(false);
  });
  it('excludes future dates', () => {
    const tomorrow = new Date('2026-06-08T12:00:00Z').toISOString();
    expect(withinDays(tomorrow, 7, now)).toBe(false);
  });
});

describe('completionBucketMatch', () => {
  it('classifies each band', () => {
    expect(completionBucketMatch(0, 'zero')).toBe(true);
    expect(completionBucketMatch(0.3, 'low')).toBe(true);
    expect(completionBucketMatch(0.5, 'mid')).toBe(true);
    expect(completionBucketMatch(0.99, 'mid')).toBe(true);
    expect(completionBucketMatch(1, 'done')).toBe(true);
    expect(completionBucketMatch(1, 'low')).toBe(false);
  });
});

describe('sortRows', () => {
  const rows = [{ n: 'B', c: 0.2 }, { n: 'A', c: 0.9 }, { n: 'C', c: 0.5 }];
  it('sorts ascending by a string getter', () => {
    const out = sortRows(rows, (r) => r.n, 'asc');
    expect(out.map((r) => r.n)).toEqual(['A', 'B', 'C']);
  });
  it('sorts descending by a number getter and does not mutate input', () => {
    const out = sortRows(rows, (r) => r.c, 'desc');
    expect(out.map((r) => r.n)).toEqual(['A', 'C', 'B']);
    expect(rows[0].n).toBe('B');
  });
});
