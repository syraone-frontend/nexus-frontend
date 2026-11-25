import { describe, it, expect } from 'vitest';
import { filterSessions, SESSIONS_DEFAULTS, SESSIONS_FILTER_SCHEMA } from '../sessionFilters';
import glossary from '@/i18n/locales/en/glossary.json';

const NOW = new Date('2026-06-07T12:00:00Z').getTime();
const iso = (daysAgo) => new Date(NOW - daysAgo * 86400000).toISOString();

const ROWS = [
  { id: '1', candidate_name: 'Layla Hassan', candidate_email: 'layla@acme.io', use_case: 'developmental', status: 'completed', completion_ratio: 1, started_at: iso(0.1) },
  { id: '2', candidate_name: 'Omar Farouk', candidate_email: 'omar@nw.co', use_case: 'hiring', status: 'in_progress', completion_ratio: 0.6, started_at: iso(0.25) },
  { id: '3', candidate_name: 'Sara Mansour', candidate_email: 'sara@bp.org', use_case: 'coaching', status: 'completed', completion_ratio: 1, started_at: iso(20) },
  { id: '4', candidate_name: 'Yousef Adel', candidate_email: 'yousef@acme.io', use_case: 'developmental', status: 'not_started', completion_ratio: 0, started_at: iso(40) },
  { id: '6', candidate_name: 'Expired User', candidate_email: 'expired@acme.io', use_case: 'developmental', status: 'expired', completion_ratio: 1, started_at: iso(2) },
];

const ROWS_WITH_VOIDED = [
  { id: '1', candidate_name: 'Layla Hassan', candidate_email: 'layla@acme.io', use_case: 'developmental', status: 'completed', completion_ratio: 1, started_at: iso(0.1) },
  { id: '5', candidate_name: 'Void User', candidate_email: 'void@acme.io', use_case: 'developmental', status: 'voided', completion_ratio: 0, started_at: iso(1) },
];

describe('filterSessions', () => {
  it('returns all rows for defaults (newest first)', () => {
    expect(filterSessions(ROWS, SESSIONS_DEFAULTS, NOW).map((r) => r.id)).toEqual(['1', '2', '6', '3', '4']);
  });
  // BUG-4: a just-assigned, not-started session has no started_at; it sorts by
  // last_activity (its assignment time) instead of sinking to the bottom.
  it('sorts a fresh not-started session to the top of newest first', () => {
    const fresh = { id: '9', candidate_name: 'New', status: 'not_started', completion_ratio: 0, started_at: null, last_activity: iso(0.01) };
    expect(filterSessions([...ROWS, fresh], SESSIONS_DEFAULTS, NOW).map((r) => r.id)[0]).toBe('9');
  });
  it('filters by status', () => {
    expect(filterSessions(ROWS, { ...SESSIONS_DEFAULTS, status: 'completed' }, NOW).map((r) => r.id)).toEqual(['1', '3']);
    expect(filterSessions(ROWS, { ...SESSIONS_DEFAULTS, status: 'expired' }, NOW).map((r) => r.id)).toEqual(['6']);
  });
  it('searches name and email, case-insensitively', () => {
    expect(filterSessions(ROWS, { ...SESSIONS_DEFAULTS, search: 'OMAR' }, NOW).map((r) => r.id)).toEqual(['2']);
    expect(filterSessions(ROWS, { ...SESSIONS_DEFAULTS, search: 'acme.io' }, NOW).map((r) => r.id).sort()).toEqual(['1', '4', '6']);
  });
  it('combines status + use_case', () => {
    expect(filterSessions(ROWS, { ...SESSIONS_DEFAULTS, status: 'completed', useCase: 'coaching' }, NOW).map((r) => r.id)).toEqual(['3']);
  });
  it('filters by completion bucket', () => {
    expect(filterSessions(ROWS, { ...SESSIONS_DEFAULTS, completion: 'zero' }, NOW).map((r) => r.id)).toEqual(['4']);
    expect(filterSessions(ROWS, { ...SESSIONS_DEFAULTS, completion: 'done' }, NOW).map((r) => r.id)).toEqual(['1', '6', '3']);
  });
  it('filters by date preset (last 7 days)', () => {
    expect(filterSessions(ROWS, { ...SESSIONS_DEFAULTS, date: 'd7' }, NOW).map((r) => r.id)).toEqual(['1', '2', '6']);
  });
  it('sorts by name', () => {
    expect(filterSessions(ROWS, { ...SESSIONS_DEFAULTS, sort: 'name' }, NOW).map((r) => r.candidate_name)[0]).toBe('Expired User');
  });
  it('sorts oldest first', () => {
    expect(filterSessions(ROWS, { ...SESSIONS_DEFAULTS, sort: 'oldest' }, NOW).map((r) => r.id)).toEqual(['4', '3', '6', '2', '1']);
  });
  it('every useCase option maps to a real glossary key (no raw-key labels)', () => {
    const useCaseCtrl = SESSIONS_FILTER_SCHEMA.find((s) => s.key === 'useCase');
    const glossaryOpts = useCaseCtrl.options.filter((o) => o.i18nKey.startsWith('glossary:useCase.'));
    expect(glossaryOpts.length).toBeGreaterThan(0);
    for (const o of glossaryOpts) {
      const key = o.i18nKey.replace('glossary:useCase.', '');
      expect(glossary.useCase[key], `missing glossary:useCase.${key}`).toBeTruthy();
    }
  });
  it('status=all excludes voided rows', () => {
    const result = filterSessions(ROWS_WITH_VOIDED, { ...SESSIONS_DEFAULTS, status: 'all' }, NOW);
    expect(result.map((r) => r.id)).not.toContain('5');
    expect(result.map((r) => r.id)).toContain('1');
  });
  it('status=voided shows only voided rows', () => {
    const result = filterSessions(ROWS_WITH_VOIDED, { ...SESSIONS_DEFAULTS, status: 'voided' }, NOW);
    expect(result.map((r) => r.id)).toEqual(['5']);
  });
});
