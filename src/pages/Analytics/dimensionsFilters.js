import { textIncludes } from '@/lib/filtering';

export const DIMENSIONS_DEFAULTS = { search: '', domain: 'all', sort: 'dimension' };

export function buildDimensionsSchema(domains) {
  return [
    { type: 'search', key: 'search', placeholderKey: 'analytics.dimensions.filters.searchPlaceholder' },
    {
      type: 'select', key: 'domain', labelKey: 'analytics.dimensions.filters.domainLabel', allValue: 'all',
      options: [
        { value: 'all', i18nKey: 'analytics.dimensions.filters.allDomains' },
        ...domains.map((d) => ({ value: d, i18nKey: d })),
      ],
    },
    {
      type: 'sort', key: 'sort', labelKey: 'analytics.dimensions.filters.sortLabel', allValue: 'dimension',
      options: ['dimension', 'nDesc', 'meanDesc', 'meanAsc', 'sdDesc'].map((v) => ({
        value: v, i18nKey: `analytics.dimensions.filters.sort.${v}`,
      })),
    },
  ];
}

// null/undefined sort to the bottom for descending, top for ascending isn't needed —
// just push them to the far end so they never outrank real values.
const num = (x) => (x == null ? Number.NEGATIVE_INFINITY : x);

/** Pure: filter dimension-distribution rows by search (dimension/domain) + domain, then sort. */
export function filterDimensions(rows, v) {
  let out = (rows || []).filter((d) => {
    if (v.search && !(textIncludes(d.dimension_id, v.search) || textIncludes(d.domain_id, v.search))) return false;
    if (v.domain !== 'all' && d.domain_id !== v.domain) return false;
    return true;
  });
  switch (v.sort) {
    case 'nDesc': out = [...out].sort((a, b) => num(b.n) - num(a.n)); break;
    case 'meanDesc': out = [...out].sort((a, b) => num(b.mean) - num(a.mean)); break;
    case 'meanAsc': out = [...out].sort((a, b) => num(a.mean) - num(b.mean)); break;
    case 'sdDesc': out = [...out].sort((a, b) => num(b.sd) - num(a.sd)); break;
    default: out = [...out].sort((a, b) => String(a.dimension_id || '').localeCompare(String(b.dimension_id || '')));
  }
  return out;
}
