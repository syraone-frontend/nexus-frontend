// admin/CinematicHero.jsx — title, composite numeral, distribution bar, meta ledger
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { glossaryLabel } from '@/i18n/enumLabel';
import { useCountUp, useReveal, prefersReducedMotion } from './util';

export default function CinematicHero({
  bands, total,
  subjectName, useCase, sessionId, scoringVersion, policyVersion,
  releaseDecision, validityState,
}) {
  const { t } = useTranslation(['reports', 'glossary']);
  const heroRef = useRef(null);
  const titleRef = useRef(null);
  const scoreRef = useRef(null);
  const numRef = useRef(null);
  const [revealed, setRevealed] = useState(false);

  useReveal(heroRef, () => setRevealed(true));

  // PRD Key Decision #4: no composite / overall score. The big numeral is the
  // number of measured dimensions, each reported on its own.
  const measuredShown = useCountUp(total, { trigger: revealed, duration: 1400 });
  const strongShown = useCountUp(bands.strong, { trigger: revealed, duration: 1100 });
  const modShown    = useCountUp(bands.moderate, { trigger: revealed, duration: 1100 });
  const devShown    = useCountUp(bands.developing, { trigger: revealed, duration: 1100 });

  // Distribution bar: animate flex from 0 to band counts on reveal
  useEffect(() => {
    if (!revealed) return;
    const segs = heroRef.current?.querySelectorAll('.hero-bar > div[data-flex]');
    segs?.forEach((seg, i) => {
      const f = parseFloat(seg.dataset.flex) || 0;
      setTimeout(() => { seg.style.flex = String(f); }, 200 + i * 80);
    });
  }, [revealed]);

  // Parallax
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const hero = heroRef.current;
    if (!hero) return;
    const onMove = (e) => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      if (titleRef.current) titleRef.current.style.transform = `translate(${x * -8}px, ${y * -4}px)`;
      if (scoreRef.current) scoreRef.current.style.transform = `translate(${x * 6}px, ${y * 3}px)`;
    };
    const onLeave = () => {
      if (titleRef.current) titleRef.current.style.transform = '';
      if (scoreRef.current) scoreRef.current.style.transform = '';
    };
    hero.addEventListener('mousemove', onMove);
    hero.addEventListener('mouseleave', onLeave);
    return () => {
      hero.removeEventListener('mousemove', onMove);
      hero.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  // Glitch every 14s
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const id = setInterval(() => {
      const el = numRef.current;
      if (!el) return;
      el.classList.remove('glitch');
      // force reflow
      void el.offsetWidth;
      el.classList.add('glitch');
    }, 14000);
    return () => clearInterval(id);
  }, []);

  const sid = sessionId ? sessionId.slice(0, 8).toUpperCase() : '—';
  const bandTag = total > 0 ? null : t('admin.cinematic.hero.bandTag.insufficient');

  return (
    <div ref={heroRef} className={'hero' + (revealed ? ' in' : '')} data-anim>
      <div className="hero-top">
        <div className="eyebrow">
          {validityState && validityState !== '—' ? glossaryLabel(t, 'validityState', validityState).toUpperCase() : '—'}<span className="dot">·</span>{glossaryLabel(t, 'useCase', useCase).toUpperCase()}
        </div>
        <div className="hero-id">{sid} · {t('admin.cinematic.hero.adminView')}</div>
      </div>
      <div ref={titleRef} className="hero-title">
        {t('admin.cinematic.hero.title')}<em>{subjectName || t('admin.cinematic.hero.titleEmphasis')}</em>
      </div>
      <div className="hero-grid">
        <div>
          <div ref={scoreRef} className="hero-score">
            <div ref={numRef} className="hero-num">{measuredShown}</div>
            <div className="hero-score-lab">
              {t('admin.cinematic.hero.measuredLab')}
              {bandTag && <span className="strong-tag">{bandTag}</span>}
            </div>
          </div>
          <div className="hero-bar" title={t('admin.cinematic.hero.barTitle')}>
            <div className="seg-strong" data-flex={bands.strong || 0} style={{ flex: 0 }} />
            <div className="seg-mod"    data-flex={bands.moderate || 0} style={{ flex: 0 }} />
            <div className="seg-dev"    data-flex={bands.developing || 0} style={{ flex: 0 }} />
          </div>
          <div className="hero-legend">
            <span><i className="swatch swatch-strong" />{strongShown} {t('admin.cinematic.hero.legend.strong')}</span>
            <span><i className="swatch swatch-mod" />{modShown} {t('admin.cinematic.hero.legend.moderate')}</span>
            <span><i className="swatch swatch-dev" />{devShown} {t('admin.cinematic.hero.legend.developing')}</span>
            <span className="meta-right">{t('admin.cinematic.hero.legend.dimsWeighted', { total })}</span>
          </div>
        </div>
        <div className="hero-meta">
          <div className="row"><span>{t('admin.cinematic.hero.meta.subject')}</span><strong>{subjectName || '—'}</strong></div>
          <div className="row"><span>{t('admin.cinematic.hero.meta.useCase')}</span><strong>{useCase ? glossaryLabel(t, 'useCase', useCase) : '—'}</strong></div>
          <div className="row"><span>{t('admin.cinematic.hero.meta.session')}</span><strong>{sid}…</strong></div>
          <div className="row"><span>{t('admin.cinematic.hero.meta.scoringEngine')}</span><strong>{scoringVersion || '—'}</strong></div>
          <div className="row"><span>{t('admin.cinematic.hero.meta.policy')}</span><strong>{policyVersion || '—'}</strong></div>
          <div className="row status"><span>{t('admin.cinematic.hero.meta.releaseDecision')}</span><strong>{releaseDecision && releaseDecision !== '—' ? glossaryLabel(t, 'releaseDecision', releaseDecision).toUpperCase() : '—'}</strong></div>
        </div>
      </div>
    </div>
  );
}
