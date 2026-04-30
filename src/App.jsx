import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import AppRoutes from '@/routes/AppRoutes';

function App() {
  const { i18n } = useTranslation();

  useEffect(() => {
    const lang = i18n.language?.startsWith('ar') ? 'ar' : 'en';
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    const link = document.getElementById('arabic-fonts');
    if (link) link.media = lang === 'ar' ? 'all' : 'not all';
  }, [i18n.language]);

  return <AppRoutes />;
}

export default App;
