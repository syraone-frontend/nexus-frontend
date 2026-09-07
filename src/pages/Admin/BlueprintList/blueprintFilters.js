import { textIncludes } from '@/lib/filtering';

export const BLUEPRINT_DEFAULTS = { status: 'all', roleLevel: 'all', search: '' };

// Only `status` is filtered server-side (sent to GET /blueprints?status=).
export const BLUEPRINT_PARAM_MAP = { status: 'status' };

const STATUSES = [
  ['draft', 'draft'], ['under_review', 'underReview'], ['approved', 'approved'],
  ['validated', 'validated'], ['deprecated', 'deprecated'], ['archived', 'archived'],
];
// Stored values stay English (the API persists them); labels resolve through
// the same contextForm.jobLevel keys the editors use.
const LEVELS = [
  ['IC', 'ic'], ['Professional', 'professional'], ['Manager', 'manager'],
  ['Senior Manager', 'seniorManager'], ['Director', 'director'], ['Executive', 'executive'],
];

export const BLUEPRINT_FILTER_SCHEMA = [
  { type: 'search', key: 'search', placeholderKey: 'blueprintList.filters.searchPlaceholder' },
  {
    type: 'select', key: 'status', labelKey: 'blueprintList.filters.statusLabel', allValue: 'all',
    options: [
      { value: 'all', i18nKey: 'blueprintList.filters.all' },
      ...STATUSES.map(([v, k]) => ({ value: v, i18nKey: `blueprintList.status.${k}` })),
    ],
  },
  {
    type: 'select', key: 'roleLevel', labelKey: 'blueprintList.filters.levelLabel', allValue: 'all',
    options: [
      { value: 'all', i18nKey: 'blueprintList.filters.allLevels' },
      ...LEVELS.map(([v, k]) => ({ value: v, i18nKey: `contextForm.jobLevel.${k}` })),
    ],
  },
];

/** Client-side portion: role_level + search. (status is server-filtered via params.) */
export function filterBlueprintsClient(rows, v) {
  return rows.filter((bp) => {
    if (v.roleLevel !== 'all' && bp.role_level !== v.roleLevel) return false;
    if (v.search && !(textIncludes(bp.role_title, v.search) || textIncludes(bp.blueprint_code, v.search))) return false;
    return true;
  });
}
