/**
 * Locale-aware date formatting.
 *
 * Pages were each rolling their own formatter, and some pinned 'en-US', so the
 * Users table showed "Jul 13, 2026" while Sessions showed "١٣ يوليو ٢٠٢٦" in
 * the same Arabic session.
 */

const PLACEHOLDER = "--";

function toLocale(lang) {
  return lang && String(lang).toLowerCase().startsWith("ar") ? "ar" : "en-US";
}

function parse(iso) {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Short date, e.g. "Jul 13, 2026" / "١٣ يوليو ٢٠٢٦". `--` when absent. */
export function formatDate(iso, lang) {
  const date = parse(iso);
  if (!date) return PLACEHOLDER;
  return date.toLocaleDateString(toLocale(lang), {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Date + time. Returns null when absent so callers can omit the row entirely. */
export function formatDateTime(iso, lang) {
  const date = parse(iso);
  if (!date) return null;
  return date.toLocaleString(toLocale(lang), {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
