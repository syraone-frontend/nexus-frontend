import { textIncludes, withinDays, sortRows } from '@/lib/filtering';
import { buildUseCaseOptions } from '@/constants/filterOptions';

export const REPORT_DEFAULTS = { search: '', audience: 'all', useCase: 'any', validity: 'all', date: 'any', sort: 'newest' };

const AUDIENCES = ['candidate', 'admin', 'assessor', 'hiring_manager', 'researcher'];
const DAYS = { d1: 1, d7: 7, d30: 30 };

/** Sorted unique non-empty values of `key` across rows. */
export function distinctValues(rows, key) {
  return [...new Set((rows || []).map((r) => r[key]).filter(Boolean))].sort();
}

/** FilterBar schema. Validity options are dynamic (from the loaded data). */
export function buildReportSchema(validityValues) {
  return [
    { type: 'search', key: 'search', placeholderKey: 'allReports.searchPlaceholder' },
    {
      type: 'select', key: 'audience', labelKey: 'allReports.audience.label', allValue: 'all',
      options: [
        { value: 'all', i18nKey: 'allReports.audience.any' },
        ...AUDIENCES.map((a) => ({ value: a, i18nKey: `allReports.audience.${a}` })),
      ],
    },
    { type: 'select', key: 'useCase', labelKey: 'allReports.useCaseLabel', allValue: 'any', options: buildUseCaseOptions('allReports.useCaseAny') },
    {
      type: 'select', key: 'validity', labelKey: 'allReports.validity.label', allValue: 'all',
      options: [
        { value: 'all', i18nKey: 'allReports.validity.all' },
        // validity_state enums (VALID / PASS_WITH_LIMITS / …) → translated labels; falls back to the value if unknown.
        ...(validityValues || []).map((v) => ({ value: v, i18nKey: `allReports.validity.${v}` })),
      ],
    },
    { type: 'dateRange', key: 'date', labelsKey: 'common:filters.date', allValue: 'any' },
    {
      type: 'sort', key: 'sort', labelKey: 'allReports.sort.label', allValue: 'newest',
      options: ['newest', 'oldest', 'name'].map((v) => ({ value: v, i18nKey: `allReports.sort.${v}` })),
    },
  ];
}

/** Pure: filter + sort the reports list by the filter values. */
export function filterReports(rows, v, now = Date.now()) {
  let out = rows.filter((r) => {
    if (v.search && !(textIncludes(r.subject_name, v.search) || textIncludes(r.subject_email, v.search))) return false;
    if (v.audience !== 'all' && r.audience_type !== v.audience) return false;
    if (v.useCase !== 'any' && r.use_case !== v.useCase) return false;
    if (v.validity !== 'all' && r.validity_state !== v.validity) return false;
    if (v.date !== 'any' && !withinDays(r.generated_at, DAYS[v.date], now)) return false;
    return true;
  });
  if (v.sort === 'name') out = sortRows(out, (r) => r.subject_name || r.subject_email || '', 'asc');
  else out = sortRows(out, (r) => new Date(r.generated_at || 0).getTime(), v.sort === 'oldest' ? 'asc' : 'desc');
  return out;
}

/**
 * Pure: one row per assessment session, for staff who open the same view
 * whichever audience row they click (assessor, manager, governance).
 * The backend returns one record per audience, so a session with an admin
 * and a candidate report showed up twice. The admin row wins; a session with
 * no admin row keeps one of its rows so it doesn't vanish. Rows without a
 * session_id are kept as they are.
 */
export function onePerSession(rows) {
  const picked = new Map();
  const loose = [];
  for (const r of rows || []) {
    if (!r?.session_id) { loose.push(r); continue; }
    const current = picked.get(r.session_id);
    if (!current || (r.audience_type === 'admin' && current.audience_type !== 'admin')) {
      picked.set(r.session_id, r);
    }
  }
  return [...picked.values(), ...loose];
}

/**
 * Pure: the newest row per (session, audience, language). Regenerating a
 * report inserts a new row, so the list grew a duplicate every time an
 * audience was regenerated. Rows without a session_id are kept as they are.
 */
export function latestPerAudience(rows) {
  const picked = new Map();
  const loose = [];
  const stamp = (r) => new Date(r?.generated_at || 0).getTime() || 0;
  for (const r of rows || []) {
    if (!r?.session_id) { loose.push(r); continue; }
    const key = `${r.session_id}|${r.audience_type}|${r.report_language || 'en'}`;
    const current = picked.get(key);
    if (!current || stamp(r) > stamp(current)) picked.set(key, r);
  }
  return [...picked.values(), ...loose];
}
