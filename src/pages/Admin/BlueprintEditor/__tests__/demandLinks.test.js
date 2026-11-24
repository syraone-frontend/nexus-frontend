import { describe, test, expect } from 'vitest';
import { indexMap, remapDemands, pruneDemands, demandKind } from '../demandLinks';

describe('demandLinks', () => {
  test('indexMap follows a removed middle item', () => {
    expect(indexMap(['a', 'b', 'c'], ['a', 'c'])).toEqual([0, -1, 1]);
  });
  test('indexMap keeps in-place edits when the length is unchanged', () => {
    expect(indexMap(['a', 'b', 'c'], ['a', 'B!', 'c'])).toEqual([0, 1, 2]);
  });
  test('indexMap follows moved items and handles duplicates', () => {
    expect(indexMap(['a', 'b', 'a'], ['b', 'a', 'a'])).toEqual([1, 0, 2]);
  });
  test('indexMap ignores surrounding whitespace', () => {
    expect(indexMap(['  a ', 'b'], ['b', 'a'])).toEqual([1, 0]);
  });
  test('remapDemands rewrites, drops gone/malformed, and dedupes', () => {
    const out = remapDemands(
      [{ source: 'task', index: 0 }, { source: 'task', index: 1 }, { source: 'outcome', index: 5 }, 'x', { source: 'task', index: 2 }],
      { task: [0, -1, 0] },
    );
    expect(out).toEqual([{ source: 'task', index: 0 }, { source: 'outcome', index: 5 }]);
  });
  test('pruneDemands keeps only in-range well-formed links', () => {
    expect(pruneDemands(
      [{ source: 'outcome', index: 0 }, { source: 'outcome', index: 1 }, { source: 'critical_tasks', index: 0 }, { source: 'task', index: 1.5 }],
      1, 1,
    )).toEqual([{ source: 'outcome', index: 0 }, { source: 'critical_tasks', index: 0 }]);
  });
  test('demandKind rejects booleans and negatives', () => {
    expect(demandKind({ source: 'task', index: true })).toBeNull();
    expect(demandKind({ source: 'task', index: -1 })).toBeNull();
  });
});
