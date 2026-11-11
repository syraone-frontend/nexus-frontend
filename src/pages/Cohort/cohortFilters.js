import { textIncludes, sortRows } from '@/lib/filtering';

export const COHORT_DEFAULTS = { useCase: 'all', search: '', sort: 'composite' };

const snakeToCamel = (s) => (s || '').replace(/_([a-z])/g, (_, c) => c.toUpperCase());

/** Schema with dynamic use_case options (only the values present in the cohort). */
export function buildCohortSchema(useCaseValues) {
  return [
    { type: 'search', key: 'search', placeholderKey: 'cohort.filters.searchPlaceholder' },
    {
      type: 'select', key: 'useCase', labelKey: 'cohort.filters.useCaseLabel', allValue: 'all',
      options: [
        { value: 'all', i18nKey: 'cohort.filters.allUseCases' },
        ...useCaseValues.map((uc) => ({ value: uc, i18nKey: `glossary:useCase.${snakeToCamel(uc)}` })),
      ],
    },
    {
      type: 'sort', key: 'sort', labelKey: 'cohort.filters.sortLabel', allValue: 'composite',
      options: ['composite', 'lowest', 'name'].map((v) => ({ value: v, i18nKey: `cohort.filters.sort.${v}` })),
    },
  ];
}

// Use case scopes the whole page (stats, strengths/gaps, ranking); search + sort
// only scope the Composite Ranking table, so each group renders next to what it controls.
export const PAGE_FILTER_KEYS = ['useCase'];
export const RANKING_FILTER_KEYS = ['search', 'sort'];

export const pickSchema = (schema, keys) => schema.filter((s) => keys.includes(s.key));

/** Narrow a useFilters() instance so "clear all" only resets the given keys. */
export function scopeFilters(filters, keys) {
  return { ...filters, reset: () => filters.reset(keys) };
}

/** Client-side: filter the ranked composites by name search + sort. (use_case is applied upstream.) */
export function filterComposites(rows, v) {
  let out = v.search
    ? rows.filter((c) => textIncludes(c.name, v.search) || textIncludes(c.assessment, v.search))
    : rows.slice();
  if (v.sort === 'lowest') out = sortRows(out, (c) => c.composite || 0, 'asc');
  else if (v.sort === 'name') out = sortRows(out, (c) => c.name || '', 'asc');
  else out = sortRows(out, (c) => c.composite || 0, 'desc');
  return out;
}
