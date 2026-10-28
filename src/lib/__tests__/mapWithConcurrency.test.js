import { describe, it, expect, vi } from 'vitest';
import { mapWithConcurrency } from '@/lib/mapWithConcurrency';

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

// F-13: cohort analytics awaited ~100 report requests one by one.
describe('mapWithConcurrency', () => {
  it('runs at most `limit` calls at once and keeps input order', async () => {
    const ds = Array.from({ length: 5 }, deferred);
    let inFlight = 0;
    let maxInFlight = 0;
    const fn = vi.fn((d) => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      return d.promise.finally(() => { inFlight--; });
    });

    const all = mapWithConcurrency(ds, 2, fn);
    await flush();
    expect(fn).toHaveBeenCalledTimes(2);

    // Finish out of order
    ds[1].resolve('b'); await flush();
    ds[0].resolve('a'); await flush();
    ds[3].resolve('d'); ds[2].resolve('c'); await flush();
    ds[4].resolve('e');

    const results = await all;
    expect(maxInFlight).toBe(2);
    expect(results.map((r) => r.value)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('records a rejection and keeps going', async () => {
    const results = await mapWithConcurrency([1, 2, 3], 2, async (n) => {
      if (n === 2) throw new Error('boom');
      return n * 10;
    });
    expect(results[0]).toEqual({ status: 'fulfilled', value: 10 });
    expect(results[1].status).toBe('rejected');
    expect(results[1].reason.message).toBe('boom');
    expect(results[2]).toEqual({ status: 'fulfilled', value: 30 });
  });

  it('reports progress once per settled item', async () => {
    const onSettled = vi.fn();
    await mapWithConcurrency([1, 2, 3, 4, 5], 3, async (n) => n, onSettled);
    expect(onSettled.mock.calls.map(([n]) => n)).toEqual([1, 2, 3, 4, 5]);
  });

  it('passes the index and handles an empty list', async () => {
    expect(await mapWithConcurrency([], 4, async () => 1)).toEqual([]);
    const results = await mapWithConcurrency(['x', 'y'], 4, async (item, i) => `${item}${i}`);
    expect(results.map((r) => r.value)).toEqual(['x0', 'y1']);
  });
});
