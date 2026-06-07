import { describe, it, expect } from 'vitest';
import { filterItems, ITEMS_DEFAULTS, buildItemsSchema, distinctValues } from '../itemStatsFilters';

const ITEMS = [
  { item_code: 'Q1', domain_id: 'D1', dimension_id: 'reasoning', method_family: 'likert' },
  { item_code: 'Q2', domain_id: 'D2', dimension_id: 'empathy', method_family: 'sjt' },
  { item_code: 'Q3', domain_id: 'D1', dimension_id: 'logic', method_family: 'likert' },
];

describe('filterItems', () => {
  it('returns all for defaults', () => {
    expect(filterItems(ITEMS, ITEMS_DEFAULTS).map(i => i.item_code)).toEqual(['Q1', 'Q2', 'Q3']);
  });
  it('searches across code/domain/dimension/method', () => {
    expect(filterItems(ITEMS, { ...ITEMS_DEFAULTS, search: 'empathy' }).map(i => i.item_code)).toEqual(['Q2']);
    expect(filterItems(ITEMS, { ...ITEMS_DEFAULTS, search: 'sjt' }).map(i => i.item_code)).toEqual(['Q2']);
  });
  it('filters by domain and method', () => {
    expect(filterItems(ITEMS, { ...ITEMS_DEFAULTS, domain: 'D1' }).map(i => i.item_code)).toEqual(['Q1', 'Q3']);
    expect(filterItems(ITEMS, { ...ITEMS_DEFAULTS, method: 'sjt' }).map(i => i.item_code)).toEqual(['Q2']);
  });
});

describe('distinctValues', () => {
  it('returns sorted unique values', () => {
    expect(distinctValues(ITEMS, 'domain_id')).toEqual(['D1', 'D2']);
  });
});

describe('buildItemsSchema', () => {
  it('injects dynamic domain + method options', () => {
    const s = buildItemsSchema(['D1', 'D2'], ['likert', 'sjt']);
    expect(s.find(x => x.key === 'domain').options.map(o => o.value)).toEqual(['all', 'D1', 'D2']);
    expect(s.find(x => x.key === 'method').options.map(o => o.value)).toEqual(['all', 'likert', 'sjt']);
  });
});
