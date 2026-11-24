// src/pages/Reports/__tests__/reportFilters.test.js
import { describe, it, expect } from 'vitest';
import { filterReports, REPORT_DEFAULTS, buildReportSchema, distinctValues, onePerSession } from '../reportFilters';

const NOW = new Date('2026-06-07T12:00:00Z').getTime();
const iso = (d) => new Date(NOW - d * 86400000).toISOString();
const ROWS = [
  { id: '1', session_id: 's1', subject_name: 'Layla Hassan', subject_email: 'layla@acme.io', audience_type: 'admin', use_case: 'coaching', validity_state: 'VALID', generated_at: iso(0.1) },
  { id: '2', session_id: 's1', subject_name: 'Layla Hassan', subject_email: 'layla@acme.io', audience_type: 'candidate', use_case: 'coaching', validity_state: 'VALID', generated_at: iso(0.1) },
  { id: '3', session_id: 's2', subject_name: 'Omar Farouk', subject_email: 'omar@nw.co', audience_type: 'admin', use_case: 'developmental', validity_state: 'CAUTION', generated_at: iso(20) },
];

describe('filterReports', () => {
  it('returns all for defaults, newest first', () => {
    expect(filterReports(ROWS, REPORT_DEFAULTS, NOW).map((r) => r.id)).toEqual(['1', '2', '3']);
  });
  it('filters by audience', () => {
    expect(filterReports(ROWS, { ...REPORT_DEFAULTS, audience: 'admin' }, NOW).map((r) => r.id)).toEqual(['1', '3']);
  });
  it('searches name and email', () => {
    expect(filterReports(ROWS, { ...REPORT_DEFAULTS, search: 'OMAR' }, NOW).map((r) => r.id)).toEqual(['3']);
    expect(filterReports(ROWS, { ...REPORT_DEFAULTS, search: 'acme.io' }, NOW).map((r) => r.id).sort()).toEqual(['1', '2']);
  });
  it('filters by use_case and validity', () => {
    expect(filterReports(ROWS, { ...REPORT_DEFAULTS, useCase: 'developmental' }, NOW).map((r) => r.id)).toEqual(['3']);
    expect(filterReports(ROWS, { ...REPORT_DEFAULTS, validity: 'CAUTION' }, NOW).map((r) => r.id)).toEqual(['3']);
  });
  it('filters by generated date (last 7 days)', () => {
    expect(filterReports(ROWS, { ...REPORT_DEFAULTS, date: 'd7' }, NOW).map((r) => r.id)).toEqual(['1', '2']);
  });
  it('sorts by name and oldest', () => {
    expect(filterReports(ROWS, { ...REPORT_DEFAULTS, sort: 'name' }, NOW).map((r) => r.subject_name)[0]).toBe('Layla Hassan');
    expect(filterReports(ROWS, { ...REPORT_DEFAULTS, sort: 'oldest' }, NOW).map((r) => r.id)).toEqual(['3', '1', '2']);
  });
});

describe('distinctValues', () => {
  it('returns sorted unique values', () => {
    expect(distinctValues(ROWS, 'validity_state')).toEqual(['CAUTION', 'VALID']);
  });
});

describe('buildReportSchema', () => {
  it('injects dynamic validity options after the "all" option', () => {
    const s = buildReportSchema(['VALID', 'CAUTION']);
    const v = s.find((x) => x.key === 'validity');
    expect(v.options.map((o) => o.value)).toEqual(['all', 'VALID', 'CAUTION']);
    const a = s.find((x) => x.key === 'audience');
    expect(a.options.map((o) => o.value)).toEqual(['all', 'candidate', 'admin', 'assessor', 'hiring_manager', 'researcher']);
  });
});

describe('onePerSession', () => {
  it('keeps the admin row of each session, whatever the order', () => {
    const out = onePerSession([
      { id: 'c1', session_id: 's1', audience_type: 'candidate' },
      { id: 'a1', session_id: 's1', audience_type: 'admin' },
      { id: 'a2', session_id: 's2', audience_type: 'admin' },
      { id: 'c2', session_id: 's2', audience_type: 'candidate' },
    ]);
    expect(out.map((r) => r.id)).toEqual(['a1', 'a2']);
  });

  it('keeps sessions that have no admin row, and rows without a session', () => {
    const out = onePerSession([
      { id: 'c3', session_id: 's3', audience_type: 'candidate' },
      { id: 'x', audience_type: 'candidate' },
    ]);
    expect(out.map((r) => r.id)).toEqual(['c3', 'x']);
  });
});

describe('latestPerAudience', () => {
  it('keeps the newest row per session, audience and language', async () => {
    const { latestPerAudience } = await import('../reportFilters');
    const rows = [
      { id: 'old', session_id: 's1', audience_type: 'hiring_manager', report_language: 'en', generated_at: iso(2) },
      { id: 'new', session_id: 's1', audience_type: 'hiring_manager', report_language: 'en', generated_at: iso(1) },
      { id: 'ar', session_id: 's1', audience_type: 'hiring_manager', report_language: 'ar', generated_at: iso(3) },
      { id: 'adm', session_id: 's1', audience_type: 'admin', generated_at: iso(3) },
      { id: 'loose' },
    ];
    expect(latestPerAudience(rows).map((r) => r.id).sort()).toEqual(['adm', 'ar', 'loose', 'new']);
  });
});
