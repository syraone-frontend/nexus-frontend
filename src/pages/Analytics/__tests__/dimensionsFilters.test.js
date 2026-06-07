import { describe, it, expect } from 'vitest';
import { filterDimensions, DIMENSIONS_DEFAULTS, buildDimensionsSchema } from '../dimensionsFilters';

const DIMS = [
  { dimension_id: 'reasoning', domain_id: 'D1', n: 120, mean: 62, sd: 14, min: 10, max: 100 },
  { dimension_id: 'empathy', domain_id: 'D2', n: 80, mean: 71, sd: 9, min: 30, max: 100 },
  { dimension_id: 'logic', domain_id: 'D1', n: 200, mean: 55, sd: 18, min: 5, max: 100 },
];

describe('filterDimensions', () => {
  it('returns all (sorted by dimension) for defaults', () => {
    expect(filterDimensions(DIMS, DIMENSIONS_DEFAULTS).map((d) => d.dimension_id)).toEqual(['empathy', 'logic', 'reasoning']);
  });
  it('searches across dimension + domain', () => {
    expect(filterDimensions(DIMS, { ...DIMENSIONS_DEFAULTS, search: 'empathy' }).map((d) => d.dimension_id)).toEqual(['empathy']);
    expect(filterDimensions(DIMS, { ...DIMENSIONS_DEFAULTS, search: 'D1' }).map((d) => d.dimension_id)).toEqual(['logic', 'reasoning']);
  });
  it('filters by domain', () => {
    expect(filterDimensions(DIMS, { ...DIMENSIONS_DEFAULTS, domain: 'D2' }).map((d) => d.dimension_id)).toEqual(['empathy']);
  });
  it('sorts by responses desc, mean desc/asc, and variance desc', () => {
    expect(filterDimensions(DIMS, { ...DIMENSIONS_DEFAULTS, sort: 'nDesc' }).map((d) => d.n)).toEqual([200, 120, 80]);
    expect(filterDimensions(DIMS, { ...DIMENSIONS_DEFAULTS, sort: 'meanDesc' }).map((d) => d.mean)).toEqual([71, 62, 55]);
    expect(filterDimensions(DIMS, { ...DIMENSIONS_DEFAULTS, sort: 'meanAsc' }).map((d) => d.mean)).toEqual([55, 62, 71]);
    expect(filterDimensions(DIMS, { ...DIMENSIONS_DEFAULTS, sort: 'sdDesc' }).map((d) => d.sd)).toEqual([18, 14, 9]);
  });
  it('tolerates null rows and missing numeric fields', () => {
    expect(filterDimensions(null, DIMENSIONS_DEFAULTS)).toEqual([]);
    const withNull = [{ dimension_id: 'a', domain_id: 'D1', mean: null }, { dimension_id: 'b', domain_id: 'D1', mean: 5 }];
    expect(filterDimensions(withNull, { ...DIMENSIONS_DEFAULTS, sort: 'meanDesc' }).map((d) => d.dimension_id)).toEqual(['b', 'a']);
  });
});

describe('buildDimensionsSchema', () => {
  it('builds search + domain(select) + sort with domain options from distinct values', () => {
    const schema = buildDimensionsSchema(['D1', 'D2']);
    expect(schema.map((s) => s.type)).toEqual(['search', 'select', 'sort']);
    const domain = schema.find((s) => s.key === 'domain');
    expect(domain.options.map((o) => o.value)).toEqual(['all', 'D1', 'D2']);
    expect(schema.find((s) => s.type === 'sort').options.map((o) => o.value)).toEqual(['dimension', 'nDesc', 'meanDesc', 'meanAsc', 'sdDesc']);
  });
});
