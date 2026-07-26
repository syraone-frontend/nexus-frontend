import { describe, it, expect } from 'vitest';
import { filterCandidateSessions, CAND_SESSION_DEFAULTS } from '../candidateSessionFilters';

const iso = (d) => new Date(`2026-06-0${d}T00:00:00Z`).toISOString();
const ROWS = [
  { id: '1', status: 'completed', completion_ratio: 1, started_at: iso(1) },
  { id: '2', status: 'in_progress', completion_ratio: 0.5, started_at: iso(5) },
  { id: '3', status: 'not_started', completion_ratio: 0, started_at: iso(3) },
  { id: '4', status: 'expired', completion_ratio: 1, started_at: iso(4) },
];

describe('filterCandidateSessions', () => {
  it('returns all for defaults, newest first', () => {
    expect(filterCandidateSessions(ROWS, CAND_SESSION_DEFAULTS).map((r) => r.id)).toEqual(['2', '4', '3', '1']);
  });
  it('filters by status', () => {
    expect(filterCandidateSessions(ROWS, { ...CAND_SESSION_DEFAULTS, status: 'completed' }).map((r) => r.id)).toEqual(['1']);
    expect(filterCandidateSessions(ROWS, { ...CAND_SESSION_DEFAULTS, status: 'expired' }).map((r) => r.id)).toEqual(['4']);
  });
  it('sorts oldest and by completion', () => {
    expect(filterCandidateSessions(ROWS, { ...CAND_SESSION_DEFAULTS, sort: 'oldest' }).map((r) => r.id)).toEqual(['1', '3', '4', '2']);
    expect(filterCandidateSessions(ROWS, { ...CAND_SESSION_DEFAULTS, sort: 'completion' }).map((r) => r.id)).toEqual(['1', '4', '2', '3']);
  });
});
