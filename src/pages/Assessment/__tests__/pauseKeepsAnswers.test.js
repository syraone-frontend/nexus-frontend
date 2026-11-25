import { describe, it, expect } from 'vitest';
import { savedResponses, formatResponses } from '../savedResponses';

// BUG-17: pausing mid-module threw every answer away.
describe('pause keeps answers', () => {
  const items = [
    { item_id: 'a', answered: true },
    { item_id: 'b', answered: false },
    { item_id: 'c', answered: false },
  ];

  it('marks server-saved items as answered on resume', () => {
    expect(savedResponses(items)).toEqual({ a: { saved: true } });
  });

  it('posts only answers given in this visit, never null over a saved one', () => {
    const responses = { a: { saved: true }, b: { value: 4, response_time_ms: 900 } };
    expect(formatResponses(items, responses)).toEqual([
      { item_id: 'b', response_value: 4, response_time_ms: 900, sequence_position: 2 },
    ]);
  });

  it('posts a correction to a saved item', () => {
    const responses = { a: { saved: true, value: 2, response_time_ms: 10 } };
    expect(formatResponses(items, responses)).toEqual([
      { item_id: 'a', response_value: 2, response_time_ms: 10, sequence_position: 1 },
    ]);
  });
});
