import { describe, it, expect } from 'vitest';
import { filterBlueprintsClient, BLUEPRINT_DEFAULTS } from '../blueprintFilters';

const ROWS = [
  { id: '1', role_title: 'Senior PM', blueprint_code: 'SPM-01', role_level: 'Manager' },
  { id: '2', role_title: 'Junior Dev', blueprint_code: 'JD-02', role_level: 'IC' },
  { id: '3', role_title: 'Staff Engineer', blueprint_code: 'SE-03', role_level: 'IC' },
];

describe('filterBlueprintsClient', () => {
  it('returns all for defaults', () => {
    expect(filterBlueprintsClient(ROWS, BLUEPRINT_DEFAULTS).map(r => r.id)).toEqual(['1', '2', '3']);
  });
  it('filters by role level (client-side)', () => {
    expect(filterBlueprintsClient(ROWS, { ...BLUEPRINT_DEFAULTS, roleLevel: 'IC' }).map(r => r.id)).toEqual(['2', '3']);
  });
  it('searches role_title and blueprint_code', () => {
    expect(filterBlueprintsClient(ROWS, { ...BLUEPRINT_DEFAULTS, search: 'senior' }).map(r => r.id)).toEqual(['1']);
    expect(filterBlueprintsClient(ROWS, { ...BLUEPRINT_DEFAULTS, search: 'se-03' }).map(r => r.id)).toEqual(['3']);
  });
});
