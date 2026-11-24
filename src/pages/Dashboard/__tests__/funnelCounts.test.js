import { describe, it, expect } from 'vitest';
import { computeFunnelCounts } from '../funnelCounts';

const sessions = (n, status) => Array.from({ length: n }, () => ({ status }));
const pipeline = (completed, scored) => ({
  stages: [
    { name: 'Sessions Created', count: 999 },
    { name: 'Completed', count: completed },
    { name: 'Scoring Complete', count: scored },
  ],
});

describe('computeFunnelCounts (B7)', () => {
  it('returns null without sessions', () => {
    expect(computeFunnelCounts(null, null)).toBeNull();
    expect(computeFunnelCounts([], pipeline(1, 1))).toBeNull();
  });

  it('scales scored by the windowed scored/completed rate, not by all-time total', () => {
    // 100 sessions, 60 completed all-time; last 7 days: 5 completed, 5 scored.
    const all = [...sessions(60, 'completed'), ...sessions(20, 'in_progress'), ...sessions(20, 'not_started')];
    const c = computeFunnelCounts(all, pipeline(5, 5));
    expect(c.pct).toEqual({ created: 100, started: 80, completed: 60, scored: 60 });
  });

  it('caps the rate at 1 when re-scores add extra runs', () => {
    const all = sessions(10, 'completed');
    expect(computeFunnelCounts(all, pipeline(2, 7)).pct.scored).toBe(100);
  });

  it('reflects partial scoring in the window', () => {
    const all = [...sessions(40, 'completed'), ...sessions(60, 'not_started')];
    expect(computeFunnelCounts(all, pipeline(4, 2)).pct.scored).toBe(20);
  });

  it('falls back to the windowed count capped at completed when nothing completed in the window', () => {
    const all = [...sessions(3, 'completed'), ...sessions(7, 'in_progress')];
    expect(computeFunnelCounts(all, pipeline(0, 0)).pct.scored).toBe(0);
    expect(computeFunnelCounts(all, pipeline(0, 9)).pct.scored).toBe(30);
    expect(computeFunnelCounts(all, null).pct.scored).toBe(0);
  });
});
