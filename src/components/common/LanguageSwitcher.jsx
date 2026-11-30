import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { updateUserLanguage } from '../../api/userPreferences.js';
import { useAuth } from '../../hooks/useAuth.js';
import { LANG_CHOICE_KEY } from '../../i18n/hydrate.js';

// 44px hit area on touch screens (DESIGN §12); compact on pointer devices.
const LANG_BTN = 'rounded-full px-1 pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:inline-grid pointer-coarse:place-items-center';

export default function LanguageSwitcher({ className = '' }) {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const current = i18n.language?.startsWith('ar') ? 'ar' : 'en';

  async function setLang(lang) {
    if (lang === current) return;
    await i18n.changeLanguage(lang);
    localStorage.setItem('lang', lang);
    localStorage.setItem(LANG_CHOICE_KEY, lang);
    if (user) updateUserLanguage(lang);
  }

  return (
    <div className={`inline-flex items-center gap-1 text-xs ${className}`}>
      <Globe size={14} className="text-sy-muted" aria-hidden="true" />
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`${LANG_BTN} ${current === 'en' ? 'font-bold text-sy-text' : 'text-sy-muted hover:text-sy-text'}`}
        aria-pressed={current === 'en'}
      >
        EN
      </button>
      <span aria-hidden="true" className="text-sy-muted">·</span>
      <button
        type="button"
        onClick={() => setLang('ar')}
        className={`${LANG_BTN} ${current === 'ar' ? 'font-bold text-sy-text' : 'text-sy-muted hover:text-sy-text'}`}
        aria-pressed={current === 'ar'}
      >
        AR
      </button>
    </div>
  );
}
