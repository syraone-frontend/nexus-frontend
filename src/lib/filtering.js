/** Case-insensitive substring test. Empty query matches everything. */
export function textIncludes(haystack, query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return true;
  return String(haystack ?? '').toLowerCase().includes(q);
}

/** True if `iso` is within the last `days` days relative to `now` (ms). Future dates are excluded. */
export function withinDays(iso, days, now = Date.now()) {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return false;
  const diff = now - t;
  return diff >= 0 && diff <= days * 24 * 60 * 60 * 1000;
}

/** Completion-ratio band membership. value is 0..1. */
export function completionBucketMatch(value, bucket) {
  const c = value ?? 0;
  switch (bucket) {
    case 'zero': return c === 0;
    case 'low':  return c > 0 && c < 0.5;
    case 'mid':  return c >= 0.5 && c < 1;
    case 'done': return c === 1;
    default:     return true;
  }
}

/** Return a new sorted array (never mutates input). */
export function sortRows(rows, getter, direction = 'asc') {
  const dir = direction === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const av = getter(a);
    const bv = getter(b);
    if (typeof av === 'string' || typeof bv === 'string') {
      return dir * String(av ?? '').localeCompare(String(bv ?? ''));
    }
    return dir * ((av ?? 0) - (bv ?? 0));
  });
}
