// admin/StickyTicker.jsx — fixed top bar with scroll progress
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

export default function StickyTicker({ sectionLabel, sessionId, composite }) {
  const { t } = useTranslation('reports');
  const [pct, setPct] = useState(0);
  const [show, setShow] = useState(false);

  useEffect(() => {
    // scrollHeight only changes when the report's content reflows (resize),
    // not on every scroll tick — cache it instead of re-reading (and forcing
    // layout) on each 'scroll' event.
    let scrollHeight = document.documentElement.scrollHeight;
    const recomputeScrollHeight = () => { scrollHeight = document.documentElement.scrollHeight; };

    const update = () => {
      raf = 0;
      const max = scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      setPct(p);
      setShow(window.scrollY > 200);
    };

    // Native 'scroll' events can fire far more often than once per frame —
    // pinning a setState to every tick repaints this fixed + backdrop-filter
    // bar that often too, which Safari's compositor visibly can't keep up
    // with (Chrome absorbs it fine). Coalesce to one update per frame.
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(update);
    };

    update();
    document.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', recomputeScrollHeight);
    return () => {
      document.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', recomputeScrollHeight);
      if (raf) cancelAnimationFrame(raf);
    };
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
