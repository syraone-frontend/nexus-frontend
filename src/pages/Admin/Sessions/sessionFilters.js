import { textIncludes, withinDays, completionBucketMatch, sortRows } from '@/lib/filtering';
import { COMPLETION_BUCKETS, buildUseCaseOptions } from '@/constants/filterOptions';

export const SESSIONS_DEFAULTS = {
  search: '', status: 'all', useCase: 'any', completion: 'any', date: 'any', sort: 'newest',
};

const STATUS_VALUES = ['not_started', 'in_progress', 'completed', 'paused', 'expired', 'voided'];
const DAYS = { d1: 1, d7: 7, d30: 30 };

// Schema consumed by <FilterBar>. labelKey/i18nKey resolved with t(['admin','glossary']).
export const SESSIONS_FILTER_SCHEMA = [
  { type: 'search', key: 'search', placeholderKey: 'sessions.filters.searchPlaceholder' },
  {
    type: 'segmented', key: 'status', labelKey: 'sessions.filters.status.label', allValue: 'all',
    options: [
      { value: 'all', i18nKey: 'sessions.filters.status.all' },
      ...STATUS_VALUES.map((v) => ({ value: v, i18nKey: `sessions.filters.status.${v}` })),
    ],
  },
  {
    type: 'select', key: 'useCase', labelKey: 'sessions.filters.useCase.label', allValue: 'any',
    options: buildUseCaseOptions('sessions.filters.useCase.any'),
  },
  {
    type: 'bucket', key: 'completion', labelKey: 'sessions.filters.completion.label', allValue: 'any',
    options: ['any', ...COMPLETION_BUCKETS].map((v) => ({ value: v, i18nKey: `sessions.filters.completion.${v}` })),
  },
  { type: 'dateRange', key: 'date', labelsKey: 'common:filters.date', allValue: 'any' },
  {
    type: 'sort', key: 'sort', labelKey: 'sessions.filters.sort.label', allValue: SESSIONS_DEFAULTS.sort,
    options: ['newest', 'oldest', 'completion', 'name'].map((v) => ({ value: v, i18nKey: `sessions.filters.sort.${v}` })),
  },
];

/** Pure: filter + sort an array of session rows by the filter values. */
export function filterSessions(rows, v, now = Date.now()) {
  let out = rows.filter((r) => {
    if (!(textIncludes(r.candidate_name, v.search) || textIncludes(r.candidate_email, v.search))) return false;
    if (v.status === 'all') { if (r.status === 'voided') return false; }
    else if (r.status !== v.status) return false;
    if (v.useCase !== 'any' && r.use_case !== v.useCase) return false;
    if (v.completion !== 'any' && !completionBucketMatch(r.completion_ratio, v.completion)) return false;
    if (v.date !== 'any' && !withinDays(r.started_at, DAYS[v.date], now)) return false;
    return true;
  });
  if (v.sort === 'name') out = sortRows(out, (r) => r.candidate_name || r.candidate_email || '', 'asc');
  else if (v.sort === 'completion') out = sortRows(out, (r) => r.completion_ratio || 0, 'desc');
  // Not-started sessions have no started_at; their last_activity is the time
  // they were assigned (model default), so they no longer sink to the bottom.
  else out = sortRows(out, (r) => new Date(r.started_at || r.last_activity || 0).getTime(), v.sort === 'oldest' ? 'asc' : 'desc');
  return out;
}
