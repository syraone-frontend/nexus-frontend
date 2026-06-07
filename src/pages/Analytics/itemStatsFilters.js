import { textIncludes } from '@/lib/filtering';

export const ITEMS_DEFAULTS = { search: '', domain: 'all', method: 'all' };

export function distinctValues(items, key) {
  return [...new Set((items || []).map((i) => i[key]).filter(Boolean))].sort();
}

export function buildItemsSchema(domains, methods) {
  return [
    { type: 'search', key: 'search', placeholderKey: 'analytics.items.filters.searchPlaceholder' },
    {
      type: 'select', key: 'domain', labelKey: 'analytics.items.filters.domainLabel', allValue: 'all',
      options: [{ value: 'all', i18nKey: 'analytics.items.filters.allDomains' }, ...domains.map((d) => ({ value: d, i18nKey: d }))],
    },
    {
      type: 'select', key: 'method', labelKey: 'analytics.items.filters.methodLabel', allValue: 'all',
      options: [{ value: 'all', i18nKey: 'analytics.items.filters.allMethods' }, ...methods.map((m) => ({ value: m, i18nKey: m }))],
    },
  ];
}

/** Client-side: filter item-stats by search (code/domain/dimension/method), domain, method. */
export function filterItems(items, v) {
  return (items || []).filter((it) => {
    if (v.search && !(
      textIncludes(it.item_code, v.search) || textIncludes(it.domain_id, v.search) ||
      textIncludes(it.dimension_id, v.search) || textIncludes(it.method_family, v.search)
    )) return false;
    if (v.domain !== 'all' && it.domain_id !== v.domain) return false;
    if (v.method !== 'all' && it.method_family !== v.method) return false;
    return true;
  });
}
