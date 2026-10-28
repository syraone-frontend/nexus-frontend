/**
 * Pull a human-readable message out of an API error, always as a string.
 *
 * FastAPI answers a bad payload (422) with `detail: [{ loc, msg, ... }]`, and
 * some endpoints return `detail` as an object. Rendering either straight into
 * JSX throws "Objects are not valid as a React child" and blanks the app, so
 * every page reads the server message through this instead of `data.detail`.
 *
 * Returns null when the response carries no usable message (no response, an
 * HTML error page, a blank string), so callers can chain a localized fallback:
 *   setError(errorDetail(err) || t('errors.saveFailed'))
 *
 * Pure on purpose: no axios or i18n imports, so tests never need to mock it.
 */
export function errorDetail(err) {
  const data = err?.response?.data;
  if (!data || typeof data !== 'object') return null;

  const detail = data.detail ?? data.message;

  if (typeof detail === 'string') return detail.trim() || null;

  if (Array.isArray(detail)) {
    const text = detail
      .map((d) => (typeof d === 'string' ? d : d?.msg || JSON.stringify(d)))
      .join('; ');
    return text || null;
  }

  if (detail && typeof detail === 'object') {
    return detail.msg || JSON.stringify(detail);
  }

  return null;
}
