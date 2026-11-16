import { textIncludes, sortRows } from '@/lib/filtering';
import { buildUseCaseOptions } from '@/constants/filterOptions';

export const PICKER_DEFAULTS = { search: '', useCase: 'any', sort: 'name' };

const SEARCH_ENTRY = { type: 'search', key: 'search', placeholderKey: 'pickerFilters.searchPlaceholder' };
const USE_CASE_ENTRY = { type: 'select', key: 'useCase', labelKey: 'pickerFilters.useCase.label', allValue: 'any',
  options: buildUseCaseOptions('pickerFilters.useCase.any') };
const SORT_ENTRY = { type: 'sort', key: 'sort', labelKey: 'pickerFilters.sort.label', allValue: PICKER_DEFAULTS.sort,
  options: ['name', 'nameDesc'].map((v) => ({ value: v, i18nKey: `pickerFilters.sort.${v}` })) };

export const PICKER_FILTER_SCHEMA = [SEARCH_ENTRY, USE_CASE_ENTRY, SORT_ENTRY];

// ── Compare Candidates: adds an Assessment filter beside Use case ─────────────

export const COMPARE_PICKER_DEFAULTS = { ...PICKER_DEFAULTS, assessment: 'any' };

/**
 * Distinct assessment names present in the (name-joined) rows, sorted, so
 * every option matches at least one candidate. A selected value that is no
 * longer present (stale URL, list reloaded) is kept as an option so the
 * dropdown never claims "Any assessment" while a filter is actually applied.
 */
export function buildAssessmentOptions(rows, selected = 'any', locale) {
  const names = new Set();
  for (const r of rows || []) {
    const n = typeof r?.assessment_name === 'string' ? r.assessment_name.trim() : '';
    if (n) names.add(n);
  }
  if (selected && selected !== 'any') names.add(selected);
  return [...names]
    .sort((a, b) => a.localeCompare(b, locale, { sensitivity: 'base' }))
    .map((n) => ({ value: n, label: n }));
}

/** Picker schema with the Assessment dropdown placed right after Use case. */
export function buildCompareFilterSchema(assessmentOptions) {
  return [
    SEARCH_ENTRY,
    USE_CASE_ENTRY,
    { type: 'select', key: 'assessment', labelKey: 'pickerFilters.assessment.label', allValue: 'any',
      options: [{ value: 'any', i18nKey: 'pickerFilters.assessment.any' }, ...assessmentOptions] },
    SORT_ENTRY,
  ];
}

/**
 * Pure: filter + sort report-picker rows ({subject_name, assessment_name?, use_case, session_id}).
 * `v.assessment` is optional (only Compare sets it); when set, only rows whose
 * resolved assessment name matches exactly are kept — rows with no known name
 * can't be claimed to have taken it, so they're excluded.
 */
export function filterPicks(rows, v) {
  const out = rows.filter((r) => {
    if (!textIncludes(r.subject_name, v.search) && !textIncludes(r.assessment_name, v.search)) return false;
    if (v.useCase !== 'any' && r.use_case !== v.useCase) return false;
    if (v.assessment && v.assessment !== 'any' && (r.assessment_name || '').trim() !== v.assessment) return false;
    return true;
  });
  return sortRows(out, (r) => r.subject_name || '', v.sort === 'nameDesc' ? 'desc' : 'asc');
}
