import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { MotionConfig } from 'framer-motion';
import AppRoutes from '@/routes/AppRoutes';
import Mesh from '@/components/brand/Mesh';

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

  // MotionConfig reducedMotion="user": every framer animation honours the OS
  // reduced-motion setting (DESIGN §10 dur()). The mesh paints behind all routes.
  return (
    <MotionConfig reducedMotion="user">
      <Mesh />
      <AppRoutes />
    </MotionConfig>
  );
}

export default App;
