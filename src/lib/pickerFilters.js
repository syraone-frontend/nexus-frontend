import { textIncludes, sortRows } from '@/lib/filtering';
import { buildUseCaseOptions } from '@/constants/filterOptions';

export const PICKER_DEFAULTS = { search: '', useCase: 'any', sort: 'name' };

export const PICKER_FILTER_SCHEMA = [
  { type: 'search', key: 'search', placeholderKey: 'pickerFilters.searchPlaceholder' },
  { type: 'select', key: 'useCase', labelKey: 'pickerFilters.useCase.label', allValue: 'any',
    options: buildUseCaseOptions('pickerFilters.useCase.any') },
  { type: 'sort', key: 'sort', labelKey: 'pickerFilters.sort.label', allValue: PICKER_DEFAULTS.sort,
    options: ['name', 'nameDesc'].map((v) => ({ value: v, i18nKey: `pickerFilters.sort.${v}` })) },
];

/** Pure: filter + sort report-picker rows ({subject_name, assessment_name?, use_case, session_id}). */
export function filterPicks(rows, v) {
  const out = rows.filter((r) => {
    if (!textIncludes(r.subject_name, v.search) && !textIncludes(r.assessment_name, v.search)) return false;
    if (v.useCase !== 'any' && r.use_case !== v.useCase) return false;
    return true;
  });
  return sortRows(out, (r) => r.subject_name || '', v.sort === 'nameDesc' ? 'desc' : 'asc');
}
