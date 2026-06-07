import { describe, it, expect } from 'vitest';
import { filterPicks, PICKER_DEFAULTS } from '../pickerFilters';
const ROWS = [
  { session_id: 'a', subject_name: 'Omar Farouk', use_case: 'coaching' },
  { session_id: 'b', subject_name: 'Layla Hassan', use_case: 'developmental' },
  { session_id: 'c', subject_name: 'Sara Mansour', use_case: 'coaching' },
];
describe('filterPicks', () => {
  it('returns all sorted by name A–Z for defaults', () => {
    expect(filterPicks(ROWS, PICKER_DEFAULTS).map(r => r.subject_name)).toEqual(['Layla Hassan', 'Omar Farouk', 'Sara Mansour']);
  });
  it('searches by subject name', () => {
    expect(filterPicks(ROWS, { ...PICKER_DEFAULTS, search: 'omar' }).map(r => r.session_id)).toEqual(['a']);
  });
  it('filters by use_case', () => {
    expect(filterPicks(ROWS, { ...PICKER_DEFAULTS, useCase: 'coaching' }).map(r => r.session_id).sort()).toEqual(['a', 'c']);
  });
  it('sorts name Z–A', () => {
    expect(filterPicks(ROWS, { ...PICKER_DEFAULTS, sort: 'nameDesc' }).map(r => r.subject_name)[0]).toBe('Sara Mansour');
  });
});
