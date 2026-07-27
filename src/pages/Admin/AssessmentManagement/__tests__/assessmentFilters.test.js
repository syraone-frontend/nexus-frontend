import { describe, it, expect } from 'vitest';
import { filterAssessments, AM_DEFAULTS } from '../assessmentFilters';
const iso = (d) => new Date(`2026-06-0${d}T00:00:00Z`).toISOString();
const ROWS = [
  { id: 'aaa', _name: 'Layla Hassan', _email: 'layla@acme.io', status: 'completed', use_case: 'coaching', completion_ratio: 1, started_at: iso(1) },
  { id: 'bbb', _name: 'Omar Farouk', _email: 'omar@nw.co', status: 'in_progress', use_case: 'developmental', completion_ratio: 0.5, started_at: iso(5) },
  { id: 'ccc', _name: 'Expired User', _email: 'expired@acme.io', status: 'expired', use_case: 'coaching', completion_ratio: 1, started_at: iso(3) },
];
describe('filterAssessments', () => {
  it('returns all for defaults, newest first', () => {
    expect(filterAssessments(ROWS, AM_DEFAULTS).map((r) => r.id)).toEqual(['bbb', 'ccc', 'aaa']);
  });
  it('filters by status', () => {
    expect(filterAssessments(ROWS, { ...AM_DEFAULTS, status: 'completed' }).map((r) => r.id)).toEqual(['aaa']);
    expect(filterAssessments(ROWS, { ...AM_DEFAULTS, status: 'expired' }).map((r) => r.id)).toEqual(['ccc']);
  });
  it('searches name, email, and session id', () => {
    expect(filterAssessments(ROWS, { ...AM_DEFAULTS, search: 'OMAR' }).map((r) => r.id)).toEqual(['bbb']);
    expect(filterAssessments(ROWS, { ...AM_DEFAULTS, search: 'acme.io' }).map((r) => r.id)).toEqual(['ccc', 'aaa']);
    expect(filterAssessments(ROWS, { ...AM_DEFAULTS, search: 'aaa' }).map((r) => r.id)).toEqual(['aaa']);
  });
  it('filters by use_case and sorts by name', () => {
    expect(filterAssessments(ROWS, { ...AM_DEFAULTS, useCase: 'coaching' }).map((r) => r.id)).toEqual(['ccc', 'aaa']);
    expect(filterAssessments(ROWS, { ...AM_DEFAULTS, sort: 'name' }).map((r) => r._name)[0]).toBe('Expired User');
  });
});
