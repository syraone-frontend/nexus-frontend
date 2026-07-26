import { sortRows } from '@/lib/filtering';

export const CAND_SESSION_DEFAULTS = { status: 'all', sort: 'newest' };

const STATUS_VALUES = ['not_started', 'in_progress', 'completed', 'paused', 'expired', 'voided'];

export const CAND_SESSIONS_FILTER_SCHEMA = [
  {
    type: 'segmented', key: 'status', labelKey: 'candidate.filters.status.label', allValue: 'all',
    options: [
      { value: 'all', i18nKey: 'candidate.filters.status.all' },
      ...STATUS_VALUES.map((v) => ({ value: v, i18nKey: `candidate.filters.status.${v}` })),
    ],
  },
  {
    type: 'sort', key: 'sort', labelKey: 'candidate.filters.sort.label', allValue: CAND_SESSION_DEFAULTS.sort,
    options: ['newest', 'oldest', 'completion'].map((v) => ({ value: v, i18nKey: `candidate.filters.sort.${v}` })),
  },
];

/** Pure: filter + sort a candidate's own sessions. */
export function filterCandidateSessions(rows, v) {
  let out = v.status === 'all' ? rows.slice() : rows.filter((r) => (r.status || 'not_started') === v.status);
  if (v.sort === 'oldest') out = sortRows(out, (r) => new Date(r.started_at || 0).getTime(), 'asc');
  else if (v.sort === 'completion') out = sortRows(out, (r) => r.completion_ratio || 0, 'desc');
  else out = sortRows(out, (r) => new Date(r.started_at || 0).getTime(), 'desc');
  return out;
}
