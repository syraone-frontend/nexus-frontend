import i18n from './index.js';
import { updateUserLanguage } from '../api/userPreferences.js';

/**
 * Reconcile the authenticated user's `preferred_language` with the local i18n state.
 *
 * Priority rules (per the i18n-arabic-support spec):
 *   - If `localStorage.lang` is NOT set: adopt the server preference.
 *     Sets both `i18n.language` and `localStorage.lang`.
 *   - If `localStorage.lang` IS set AND differs from the server: the user has
 *     made an explicit local choice — sync it TO the server.
 *     Does NOT change i18n state.
 *   - If `localStorage.lang` IS set AND matches the server: no-op.
 *
 * @param {{ preferred_language?: string } | null | undefined} user
 */
export function hydrateLanguageFromUser(user) {
  if (!user) return;

  const localChoice = localStorage.getItem('lang');
  const serverChoice = user.preferred_language || 'en';

  if (!localChoice) {
    i18n.changeLanguage(serverChoice);
    localStorage.setItem('lang', serverChoice);
    return;
  }

  if (localChoice !== serverChoice) {
    // User picked something locally before the server knew — sync to server.
    updateUserLanguage(localChoice);
  }
}
