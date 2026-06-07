import { textIncludes, sortRows } from '@/lib/filtering';

export const USER_DEFAULTS = { search: '', role: 'any', sort: 'name' };

const ROLE_VALUES = ['admin', 'candidate', 'assessor', 'manager', 'governance', 'analytics'];

export const USERS_FILTER_SCHEMA = [
  { type: 'search', key: 'search', placeholderKey: 'userManagement.filters.searchPlaceholder' },
  {
    type: 'select', key: 'role', labelKey: 'userManagement.filters.role.label', allValue: 'any',
    options: [
      { value: 'any', i18nKey: 'userManagement.filters.role.any' },
      ...ROLE_VALUES.map((v) => ({ value: v, i18nKey: `glossary:role.name.${v}` })),
    ],
  },
  {
    type: 'sort', key: 'sort', labelKey: 'userManagement.filters.sort.label', allValue: USER_DEFAULTS.sort,
    options: ['name', 'newest', 'oldest', 'role'].map((v) => ({ value: v, i18nKey: `userManagement.filters.sort.${v}` })),
  },
];

/** Pure: filter + sort an array of user rows by the filter values. */
export function filterUsers(rows, v) {
  let out = rows.filter((r) => {
    if (!(textIncludes(r.full_name, v.search) || textIncludes(r.email, v.search))) return false;
    if (v.role !== 'any' && r.role !== v.role) return false;
    return true;
  });
  if (v.sort === 'newest') out = sortRows(out, (r) => new Date(r.created_at || 0).getTime(), 'desc');
  else if (v.sort === 'oldest') out = sortRows(out, (r) => new Date(r.created_at || 0).getTime(), 'asc');
  else if (v.sort === 'role') out = sortRows(out, (r) => r.role || '', 'asc');
  else out = sortRows(out, (r) => r.full_name || r.email || '', 'asc');
  return out;
}
