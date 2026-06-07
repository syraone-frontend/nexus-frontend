import { describe, it, expect } from 'vitest';
import { buildItemQuery, ITEM_EXPLORER_SCHEMA, ITEM_EXPLORER_DEFAULTS } from '../itemExplorerFilters';

describe('buildItemQuery', () => {
  it('only sets limit+offset for defaults', () => {
    const p = new URLSearchParams(buildItemQuery(ITEM_EXPLORER_DEFAULTS, { limit: 25, offset: 0 }));
    expect(p.get('limit')).toBe('25');
    expect(p.get('offset')).toBe('0');
    expect(p.get('domain')).toBe(null);
    expect(p.get('bank_state')).toBe(null);
    expect(p.get('use_status')).toBe(null);
  });
  it('maps non-default values to backend param names', () => {
    const p = new URLSearchParams(buildItemQuery({ domain: 'D2', bankState: 'pilot', useStatus: 'retired' }, { limit: 25, offset: 50 }));
    expect(p.get('domain')).toBe('D2');
    expect(p.get('bank_state')).toBe('pilot');
    expect(p.get('use_status')).toBe('retired');
    expect(p.get('offset')).toBe('50');
  });
});

describe('ITEM_EXPLORER_SCHEMA', () => {
  it('has domain, bankState, useStatus selects with an "all" option each', () => {
    expect(ITEM_EXPLORER_SCHEMA.map((s) => s.key)).toEqual(['domain', 'bankState', 'useStatus']);
    for (const s of ITEM_EXPLORER_SCHEMA) expect(s.options[0].value).toBe('all');
    expect(ITEM_EXPLORER_SCHEMA[0].options.map((o) => o.value)).toEqual(['all', 'D1', 'D2', 'D3', 'D4', 'D5']);
  });
});
