import { nonExistent } from '@/this-does-not-exist-classifier-smoke';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import AppRoutes from '@/routes/AppRoutes';

function App() {
  const { i18n } = useTranslation();

  useEffect(() => {
    const lang = i18n.language?.startsWith('ar') ? 'ar' : 'en';
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    // Lazy-load the self-hosted Arabic fonts the first time Arabic is used,
    // so English users don't pay for them. Idempotent — the dynamic import is
    // cached after the first call.
    if (lang === 'ar') {
      import('./fonts/arabic').catch(() => { /* fonts are non-critical */ });
    }
  }, [i18n.language]);

  return <AppRoutes />;
}

export default App;
