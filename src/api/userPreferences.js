import api from '@/lib/http';

/**
 * Collapse any locale (e.g. "en-US", "ar-SA", undefined) to the two values the
 * backend accepts (`Literal["en","ar"]`). The i18n detector can cache a
 * region-suffixed code in localStorage, so callers don't always pass a bare code.
 * @param {string} [language]
 * @returns {('en'|'ar')}
 */
export function normalizeLanguage(language) {
  return String(language ?? '').toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

/**
 * Persist the user's language preference to the backend.
 * Silent failure by design — localStorage is the source of truth on the client.
 * @param {('en'|'ar'|string)} language
 */
export async function updateUserLanguage(language) {
  try {
    await api.patch('/auth/me/language', { language: normalizeLanguage(language) });
  } catch (err) {
    if (import.meta.env.DEV) console.warn('language sync failed', err);
  }
}
