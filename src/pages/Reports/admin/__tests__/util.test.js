import { describe, expect, it } from 'vitest';
import {
  bottomN,
  computeBands,
  computeComposite,
  getVisibleDims,
  groupByDomain,
  isMeasuredDimension,
  topN,
} from '../util';

const t = (_key, opts) => opts?.defaultValue || _key;

const dimensions = [
  {
    dimension_id: 'D1-CE',
    domain_id: 'D1',
    standardized_score: 80,
    output_state: 'VISIBLE',
    item_count: 4,
    standard_error: 0.4,
  },
  {
    dimension_id: 'D1-EO',
    domain_id: 'D1',
    standardized_score: 10,
    output_state: 'NOT_RELIABLY_MEASURED',
    not_reliably_measured: true,
    item_count: 4,
    standard_error: 0.9,
  },
  {
    dimension_id: 'D2-AR',
    domain_id: 'D2',
    standardized_score: 95,
    output_state: 'NOT_GENERATED',
    item_count: 0,
  },
  {
    dimension_id: 'D2-VR',
    domain_id: 'D2',
    standardized_score: 90,
    output_state: 'BLOCKED',
    item_count: 4,
  },
  {
    dimension_id: 'D3-AD',
    domain_id: 'D3',
    standardized_score: 70,
    output_state: 'HIDDEN',
    item_count: 4,
  },
  {
    dimension_id: 'D3-PU',
    domain_id: 'D3',
    standardized_score: null,
    output_state: 'VISIBLE',
    item_count: 2,
  },
  {
    dimension_id: 'D4-RC',
    domain_id: 'D4',
    standardized_score: 0,
    output_state: 'VISIBLE',
    item_count: 3,
    standard_error: 0.2,
  },
];

describe('cinematic report score helpers', () => {
  it('treats only scored, measured dimensions as visible for report math', () => {
    expect(dimensions.filter(isMeasuredDimension).map((d) => d.dimension_id)).toEqual(['D1-CE', 'D4-RC']);
    expect(getVisibleDims(dimensions).map((d) => d.dimension_id)).toEqual(['D1-CE', 'D4-RC']);
  });

  it('excludes unmeasured dimensions even when stale numeric scores are present', () => {
    expect(computeComposite(dimensions)).toBe(40);
    expect(computeBands(dimensions)).toEqual({
      strong: 1,
      moderate: 0,
      developing: 1,
      total: 2,
    });
    expect(topN(dimensions, 3).map((d) => d.dimension_id)).toEqual(['D1-CE', 'D4-RC']);
    expect(bottomN(dimensions, 3).map((d) => d.dimension_id)).toEqual(['D4-RC', 'D1-CE']);
  });

  it('computes domain means only from measured dimensions', () => {
    const groups = groupByDomain(dimensions, t);
    expect(groups.map((g) => [g.id, g.mean, g.dims.map((d) => d.dimension_id)])).toEqual([
      ['D1', 80, ['D1-CE']],
      ['D4', 0, ['D4-RC']],
    ]);
  });
});
