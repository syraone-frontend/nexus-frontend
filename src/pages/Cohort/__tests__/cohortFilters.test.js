import { describe, it, expect } from 'vitest';
import { filterComposites, COHORT_DEFAULTS, buildCohortSchema } from '../cohortFilters';
const ROWS = [
  { session_id: 'a', name: 'Omar Farouk', composite: 80 },
  { session_id: 'b', name: 'Layla Hassan', composite: 60 },
  { session_id: 'c', name: 'Sara Mansour', composite: 95 },
];
describe('filterComposites', () => {
  it('defaults: sorted by composite desc', () => {
    expect(filterComposites(ROWS, COHORT_DEFAULTS).map(r => r.session_id)).toEqual(['c', 'a', 'b']);
  });
  it('search filters by name', () => {
    expect(filterComposites(ROWS, { ...COHORT_DEFAULTS, search: 'omar' }).map(r => r.session_id)).toEqual(['a']);
  });
  it('sort lowest + by name', () => {
    expect(filterComposites(ROWS, { ...COHORT_DEFAULTS, sort: 'lowest' }).map(r => r.session_id)).toEqual(['b', 'a', 'c']);
    expect(filterComposites(ROWS, { ...COHORT_DEFAULTS, sort: 'name' }).map(r => r.name)[0]).toBe('Layla Hassan');
  });
});
describe('buildCohortSchema', () => {
  it('builds dynamic use_case options from present values', () => {
    const s = buildCohortSchema(['coaching', 'developmental']);
    const uc = s.find(x => x.key === 'useCase');
    expect(uc.options.map(o => o.value)).toEqual(['all', 'coaching', 'developmental']);
    expect(uc.options[1].i18nKey).toBe('glossary:useCase.coaching');
  });
});
