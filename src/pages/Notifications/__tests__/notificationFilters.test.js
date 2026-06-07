import { describe, it, expect } from 'vitest';
import { filterNotifications, NOTIF_DEFAULTS } from '../notificationFilters';
const EV = [
  { id: '1', kind: 'qc_flag', title: 'QC flag raised', detail: 'item inconsistency', read_at: null },
  { id: '2', kind: 'session_completed', title: 'Layla completed', detail: 'composite 75', read_at: '2026-06-01T00:00:00Z' },
  { id: '3', kind: 'qc_flag', title: 'Another QC issue', detail: 'reverse-scored', read_at: null },
];
describe('filterNotifications', () => {
  it('returns all for defaults', () => {
    expect(filterNotifications(EV, NOTIF_DEFAULTS).map(e => e.id)).toEqual(['1', '2', '3']);
  });
  it('filters by kind', () => {
    expect(filterNotifications(EV, { ...NOTIF_DEFAULTS, kind: 'qc_flag' }).map(e => e.id)).toEqual(['1', '3']);
  });
  it('unread toggle hides read events', () => {
    expect(filterNotifications(EV, { ...NOTIF_DEFAULTS, unread: 'true' }).map(e => e.id)).toEqual(['1', '3']);
  });
  it('searches title and detail', () => {
    expect(filterNotifications(EV, { ...NOTIF_DEFAULTS, search: 'layla' }).map(e => e.id)).toEqual(['2']);
    expect(filterNotifications(EV, { ...NOTIF_DEFAULTS, search: 'reverse' }).map(e => e.id)).toEqual(['3']);
  });
});
