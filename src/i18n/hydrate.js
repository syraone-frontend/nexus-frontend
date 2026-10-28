import i18n from './index.js';
import { updateUserLanguage } from '../api/userPreferences.js';

// Written only by LanguageSwitcher. `lang` can't serve as this marker: the
// i18next detector caches the browser language there on every startup.
export const LANG_CHOICE_KEY = 'nexus_lang_choice';

/**
 * Reconcile the authenticated user's `preferred_language` with the local i18n state.
 *
 * Priority rules (per the i18n-arabic-support spec):
 *   - No explicit local choice (`nexus_lang_choice` unset): adopt the server
 *     preference. Sets both `i18n.language` and `localStorage.lang`.
 *   - Explicit choice that differs from the server: the user picked it
 *     locally — sync it TO the server. Does NOT change i18n state.
 *   - Explicit choice that matches the server: no-op.
 *
 * @param {{ preferred_language?: string } | null | undefined} user
 */
export function hydrateLanguageFromUser(user) {
  if (!user) return;

  const localChoice = localStorage.getItem(LANG_CHOICE_KEY);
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
