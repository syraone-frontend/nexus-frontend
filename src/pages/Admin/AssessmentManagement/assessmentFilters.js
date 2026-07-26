import { textIncludes, withinDays, sortRows } from '@/lib/filtering';
import { buildUseCaseOptions } from '@/constants/filterOptions';

export const AM_DEFAULTS = { search: '', status: 'all', useCase: 'any', date: 'any', sort: 'newest' };

const DAYS = { d1: 1, d7: 7, d30: 30 };

export const AM_FILTER_SCHEMA = [
  { type: 'search', key: 'search', placeholderKey: 'assessmentManagement.filters.searchPlaceholder' },
  {
    type: 'segmented', key: 'status', labelKey: 'assessmentManagement.filters.statusLabel', allValue: 'all',
    options: [
      { value: 'all', i18nKey: 'assessmentManagement.filters.all' },
      { value: 'not_started', i18nKey: 'assessmentManagement.filters.notStarted' },
      { value: 'in_progress', i18nKey: 'assessmentManagement.filters.inProgress' },
      { value: 'completed', i18nKey: 'assessmentManagement.filters.completed' },
      { value: 'paused', i18nKey: 'assessmentManagement.filters.paused' },
      { value: 'expired', i18nKey: 'assessmentManagement.filters.expired' },
      { value: 'voided', i18nKey: 'assessmentManagement.filters.voided' },
    ],
  },
  {
    type: 'select', key: 'useCase', labelKey: 'assessmentManagement.filters.useCase.label', allValue: 'any',
    options: buildUseCaseOptions('assessmentManagement.filters.useCase.any'),
  },
  { type: 'dateRange', key: 'date', labelsKey: 'common:filters.date', allValue: 'any' },
  {
    type: 'sort', key: 'sort', labelKey: 'assessmentManagement.filters.sort.label', allValue: AM_DEFAULTS.sort,
    options: ['newest', 'oldest', 'completion', 'name'].map((v) => ({ value: v, i18nKey: `assessmentManagement.filters.sort.${v}` })),
  },
];

/** Pure: filter+sort sessions ALREADY enriched with `_name`/`_email`. */
export function filterAssessments(rows, v, now = Date.now()) {
  let out = rows.filter((r) => {
    if (v.search && !(textIncludes(r._name, v.search) || textIncludes(r._email, v.search) || textIncludes(r.id, v.search))) return false;
    if (v.status !== 'all' && r.status !== v.status) return false;
    if (v.useCase !== 'any' && r.use_case !== v.useCase) return false;
    if (v.date !== 'any' && !withinDays(r.started_at, DAYS[v.date], now)) return false;
    return true;
  });
  if (v.sort === 'name') out = sortRows(out, (r) => r._name || r._email || '', 'asc');
  else if (v.sort === 'completion') out = sortRows(out, (r) => r.completion_ratio || 0, 'desc');
  else out = sortRows(out, (r) => new Date(r.started_at || 0).getTime(), v.sort === 'oldest' ? 'asc' : 'desc');
  return out;
}
