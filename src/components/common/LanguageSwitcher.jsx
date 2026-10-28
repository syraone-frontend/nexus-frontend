import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { updateUserLanguage } from '../../api/userPreferences.js';
import { useAuth } from '../../hooks/useAuth.js';
import { LANG_CHOICE_KEY } from '../../i18n/hydrate.js';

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
      <Globe size={14} className="opacity-60" />
      <button
        type="button"
        onClick={() => setLang('en')}
        className={current === 'en' ? 'font-bold' : 'opacity-60 hover:opacity-100'}
        aria-pressed={current === 'en'}
      >
        EN
      </button>
      <span className="opacity-30">·</span>
      <button
        type="button"
        onClick={() => setLang('ar')}
        className={current === 'ar' ? 'font-bold' : 'opacity-60 hover:opacity-100'}
        aria-pressed={current === 'ar'}
      >
        AR
      </button>
    </div>
  );
}
