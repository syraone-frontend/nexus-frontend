import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

export default function Unauthorized() {
  const { t } = useTranslation('common');
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="glass-card text-center px-10 py-9 max-w-md">
        <h1 className="text-[clamp(28px,2.6vw,38px)] font-semibold leading-[1.04] tracking-[-0.025em] tabular-nums text-sy-text mb-3">{t('unauthorized.code')}</h1>
        <p className="text-sm text-sy-muted mb-6">{t('unauthorized.body')}</p>
        <Link to="/dashboard"><Button className="neu-btn neu-btn-primary">{t('unauthorized.goHome')}</Button></Link>
      </div>
    </div>
  );
}
