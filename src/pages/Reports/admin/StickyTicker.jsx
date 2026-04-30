// admin/StickyTicker.jsx — fixed top bar with scroll progress
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

export default function StickyTicker({ sectionLabel, sessionId, composite }) {
  const { t } = useTranslation('reports');
  const [pct, setPct] = useState(0);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      setPct(p);
      setShow(window.scrollY > 200);
    };
    onScroll();
    document.addEventListener('scroll', onScroll, { passive: true });
    return () => document.removeEventListener('scroll', onScroll);
  }, []);

  const sid = sessionId ? sessionId.slice(0, 8).toUpperCase() : '—';
  const comp = composite != null ? t('admin.cinematic.ticker.compositeLabel', { value: composite }) : '';

  return (
    <div className={'ticker' + (show ? ' show' : '')}>
      <span className="now">{sectionLabel || t('admin.cinematic.ticker.sectionDefault')}</span>
      <span style={{ marginLeft: 24 }}>{sid} · {t('admin.cinematic.ticker.adminTag')} · {comp}</span>
      <div className="progress">
        <span>{t('admin.cinematic.ticker.scroll')}</span>
        <div className="pbar" style={{ '--pct': pct + '%' }} />
        <span>{Math.round(pct)}%</span>
      </div>
    </div>
  );
}
