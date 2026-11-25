/**
 * The API serialises naive UTC datetimes ("2026-11-25T01:15:00", no offset).
 * `new Date()` reads those as LOCAL time, so every screen in Cairo (UTC+2)
 * showed times 2 h off (BUG-24). Mark them as UTC once, at the HTTP layer,
 * instead of in each of the ~30 places that build a Date from API data.
 *
 * Only a string that is entirely an offset-less ISO datetime is changed;
 * date-only values, strings with an offset and free text are left alone.
 */
const NAIVE_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

export function markUtcTimestamps(value) {
  if (typeof value === 'string') return NAIVE_ISO.test(value) ? `${value}Z` : value;
  if (Array.isArray(value)) return value.map(markUtcTimestamps);
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = markUtcTimestamps(v);
    return out;
  }
  return value;
}
