import { describe, it, expect } from 'vitest';
import { filterUsers, USER_DEFAULTS } from '../userFilters';

const ROWS = [
  { id: '1', full_name: 'Layla Hassan', email: 'layla@acme.io', role: 'assessor', created_at: '2026-06-01T00:00:00Z' },
  { id: '2', full_name: 'Omar Farouk', email: 'omar@nw.co', role: 'candidate', created_at: '2026-06-05T00:00:00Z' },
  { id: '3', full_name: 'Sara Mansour', email: 'sara@bp.org', role: 'assessor', created_at: '2026-05-01T00:00:00Z' },
];

describe('filterUsers', () => {
  it('returns all for defaults, sorted by name A–Z', () => {
    expect(filterUsers(ROWS, USER_DEFAULTS).map((r) => r.full_name)).toEqual(['Layla Hassan', 'Omar Farouk', 'Sara Mansour']);
  });
  it('filters by role', () => {
    expect(filterUsers(ROWS, { ...USER_DEFAULTS, role: 'assessor' }).map((r) => r.id).sort()).toEqual(['1', '3']);
  });
  it('searches name and email case-insensitively', () => {
    expect(filterUsers(ROWS, { ...USER_DEFAULTS, search: 'OMAR' }).map((r) => r.id)).toEqual(['2']);
    expect(filterUsers(ROWS, { ...USER_DEFAULTS, search: 'acme.io' }).map((r) => r.id)).toEqual(['1']);
  });
  it('sorts newest/oldest by created_at', () => {
    expect(filterUsers(ROWS, { ...USER_DEFAULTS, sort: 'newest' }).map((r) => r.id)).toEqual(['2', '1', '3']);
    expect(filterUsers(ROWS, { ...USER_DEFAULTS, sort: 'oldest' }).map((r) => r.id)).toEqual(['3', '1', '2']);
  });
});
