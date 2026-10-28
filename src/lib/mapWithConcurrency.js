/**
 * Run `fn` over `items` with at most `limit` calls in flight at once.
 *
 * Resolves to Promise.allSettled-style results in input order, so one failed
 * request doesn't stop the rest. `onSettled(doneCount)` fires after each item
 * finishes, for progress bars.
 */
export async function mapWithConcurrency(items, limit, fn, onSettled) {
  const results = new Array(items.length);
  let next = 0;
  let done = 0;

  async function worker() {
    while (next < items.length) {
      const i = next++;
      try {
        results[i] = { status: 'fulfilled', value: await fn(items[i], i) };
      } catch (reason) {
        results[i] = { status: 'rejected', reason };
      }
      done++;
      onSettled?.(done);
    }
  }

  const workers = Array.from({ length: Math.min(Math.max(1, limit), items.length) }, worker);
  await Promise.all(workers);
  return results;
}
