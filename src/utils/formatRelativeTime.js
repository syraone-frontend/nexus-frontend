/**
 * Format a date as a localized "time ago" string.
 *
 * Looks up plural forms via the `common:timeAgo.*` namespace, so the caller
 * can pass any `t` from a `useTranslation(...)` hook regardless of which
 * default namespace it carries.
 *
 * Plural selection is delegated to i18next using the `count` interpolation
 * argument, which means English uses 2 plural forms (one/other) while
 * Arabic uses all 6 (zero/one/two/few/many/other) automatically.
 *
 * @param {Date|string|number} date - Past date to compare against now.
 * @param {(key: string, opts?: object) => string} t - i18next translator.
 * @returns {string} Localized relative time string.
 */
export function formatRelativeTime(date, t) {
  if (!date) return '';
  const now = Date.now();
  const then = new Date(date).getTime();
  if (Number.isNaN(then)) return '';
  const seconds = Math.max(0, Math.floor((now - then) / 1000));
  if (seconds < 60) return t('common:timeAgo.justNow');
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return t('common:timeAgo.minutes', { count: mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return t('common:timeAgo.hours', { count: hrs });
  const days = Math.floor(hrs / 24);
  return t('common:timeAgo.days', { count: days });
}
