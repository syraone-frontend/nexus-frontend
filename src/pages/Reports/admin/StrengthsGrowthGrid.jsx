// admin/StrengthsGrowthGrid.jsx — Sections 03 / 04 — top or bottom 5 cards
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCountUp, useReveal, bandClass, prefersReducedMotion, topN, bottomN, localizedDimName, localizedDimDesc } from './util';

function TiltCard({ idx, dim }) {
  const { t } = useTranslation(['reports', 'glossary']);
  const ref = useRef(null);
  const cls = 'sg-card ' + bandClass(dim.standardized_score);
  const score = useCountUp(dim.standardized_score, { trigger: true, duration: 1200 + idx * 80 });

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const card = ref.current;
    if (!card) return;
    const onMove = (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', (x * 8) + 'deg');
      card.style.setProperty('--rx', (y * -8) + 'deg');
      card.style.setProperty('--tx', ((e.clientX - r.left) / r.width * 100) + '%');
      card.style.setProperty('--ty', ((e.clientY - r.top) / r.height * 100) + '%');
    };
    const onLeave = () => {
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--rx', '0deg');
    };
    const onClick = (e) => {
      const r = card.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'ripple';
      const size = Math.max(r.width, r.height);
      ripple.style.width = ripple.style.height = size + 'px';
      ripple.style.left = (e.clientX - r.left - size / 2) + 'px';
      ripple.style.top  = (e.clientY - r.top  - size / 2) + 'px';
      ripple.style.background = 'currentColor';
      card.appendChild(ripple);
      setTimeout(() => ripple.remove(), 700);
    };
    card.addEventListener('mousemove', onMove);
    card.addEventListener('mouseleave', onLeave);
    card.addEventListener('click', onClick);
    return () => {
      card.removeEventListener('mousemove', onMove);
      card.removeEventListener('mouseleave', onLeave);
      card.removeEventListener('click', onClick);
    };
  }, []);

  const desc = localizedDimDesc(dim, t);
  return (
    <div ref={ref} className={cls} title={desc}>
      <div className="rank">{t('admin.cinematic.strengthsGrowth.rank', { n: String(idx + 1).padStart(2, '0') })}</div>
      <div className="score">{score}</div>
      <div>
        <div className="id">{dim.dimension_id}</div>
        <div className="name">{localizedDimName(dim, t)}</div>
        {desc && <div className="desc">{desc}</div>}
      </div>
    </div>
  );
}

export default function StrengthsGrowthGrid({ kind, visibleDims }) {
  const { t } = useTranslation(['reports', 'glossary']);
  const ref = useRef(null);
  const [revealed, setRevealed] = useState(false);
  useReveal(ref, () => setRevealed(true));

  const list = kind === 'strengths' ? topN(visibleDims, 5) : bottomN(visibleDims, 5);
  const sectionId = kind === 'strengths' ? 'sec-strengths' : 'sec-growth';
  const sectionName = kind === 'strengths' ? t('admin.cinematic.strengthsGrowth.strengths.name') : t('admin.cinematic.strengthsGrowth.growth.name');
  const sectionNum = kind === 'strengths' ? t('admin.cinematic.strengthsGrowth.strengths.section') : t('admin.cinematic.strengthsGrowth.growth.section');
  const title = kind === 'strengths' ? t('admin.cinematic.strengthsGrowth.strengths.title') : t('admin.cinematic.strengthsGrowth.growth.title');
  const blurb = kind === 'strengths'
    ? t('admin.cinematic.strengthsGrowth.strengths.blurb')
    : t('admin.cinematic.strengthsGrowth.growth.blurb');

  return (
    <section id={sectionId} data-name={sectionName} data-anim ref={ref} className={revealed ? 'in' : ''}>
      <div className="section-head">
        <div className="section-num">{sectionNum}</div>
        <div className="section-title">{title}</div>
        <div className="section-blurb">{blurb}</div>
      </div>
      <div className="sg-grid">
        {list.length === 0 && (
          <div style={{ gridColumn: '1 / -1', color: 'var(--ink-3)', fontFamily: "'IBM Plex Mono', 'IBM Plex Sans Arabic', monospace", fontSize: 12, padding: 24, textAlign: 'center' }}>
            {t('admin.cinematic.strengthsGrowth.empty')}
          </div>
        )}
        {list.map((d, i) => <TiltCard key={d.dimension_id} idx={i} dim={d} />)}
      </div>
    </section>
  );
}
