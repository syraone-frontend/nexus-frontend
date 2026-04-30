import api from '@/lib/http';

/**
 * Persist the user's language preference to the backend.
 * Silent failure by design — localStorage is the source of truth on the client.
 * @param {('en'|'ar')} language
 */
export async function updateUserLanguage(language) {
  try {
    await api.patch('/auth/me/language', { language });
  } catch (err) {
    if (import.meta.env.DEV) console.warn('language sync failed', err);
  }
}
