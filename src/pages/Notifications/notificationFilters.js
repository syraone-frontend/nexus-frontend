import { textIncludes } from '@/lib/filtering';

export const NOTIF_DEFAULTS = { search: '', kind: 'all', unread: '' };

const KINDS = ['session_completed', 'blueprint_approved', 'qc_flag', 'gate_blocked', 'reviewer_assigned', 'scoring_finished', 'audit_recovered'];

export const NOTIF_FILTER_SCHEMA = [
  { type: 'search', key: 'search', placeholderKey: 'notifications.filters.searchPlaceholder' },
  {
    type: 'select', key: 'kind', labelKey: 'notifications.filters.kindLabel', allValue: 'all',
    options: [
      { value: 'all', i18nKey: 'notifications.filters.kindAny' },
      ...KINDS.map((k) => ({ value: k, i18nKey: `notifications.kinds.${k}` })),
    ],
  },
  { type: 'toggle', key: 'unread', labelKey: 'notifications.filters.unreadOnly', allValue: '' },
];

/** Pure: filter notification events by search (title/detail), kind, and unread toggle. */
export function filterNotifications(events, v) {
  return events.filter((e) => {
    if (v.search && !(textIncludes(e.title, v.search) || textIncludes(e.detail, v.search))) return false;
    if (v.kind !== 'all' && e.kind !== v.kind) return false;
    if (v.unread === 'true' && e.read_at) return false;
    return true;
  });
}
