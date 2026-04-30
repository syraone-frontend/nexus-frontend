// admin/Domain6Panel.jsx — Section 06 — Contextual Alignment & Decision Influence
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCountUp, useReveal, prefersReducedMotion, bandClass } from './util';

const D6 = {
  primaries: [
    { key: 'cai',  code: 'CAI' },
    { key: 'dii',  code: 'DII' },
  ],
  secondaries: [
    { key: 'afi',  code: 'AFI'  },
    { key: 'ecfi', code: 'ECFI' },
    { key: 'sii',  code: 'SII'  },
    { key: 'ddi',  code: 'DDI'  },
    { key: 'pdri', code: 'PDRI', inverted: true },
    { key: 'ecsi', code: 'ECSI' },
  ],
};

// PDRI is a risk score — invert the band coloring (high PDRI = bad)
function bandFor(score, inverted) {
  if (score == null) return 'unknown';
  const s = inverted ? 100 - score : score;
  return bandClass(s);
}

function PrimaryCard({ idx, code, name, desc, score, revealed }) {
  const { t } = useTranslation('reports');
  const ref = useRef(null);
  const v = useCountUp(score, { trigger: revealed, duration: 1300 + idx * 80 });
  const cls = 'd6-primary ' + bandFor(score);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const card = ref.current;
    if (!card) return;
    const onMove = (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', (x * 5) + 'deg');
      card.style.setProperty('--rx', (y * -5) + 'deg');
    };
    const onLeave = () => {
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--rx', '0deg');
    };
    card.addEventListener('mousemove', onMove);
    card.addEventListener('mouseleave', onLeave);
    return () => {
      card.removeEventListener('mousemove', onMove);
      card.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <div ref={ref} className={cls} title={desc}>
      <div className="d6-primary-tag">{t('admin.cinematic.domain6.primaryTag', { code })}</div>
      <div className="d6-primary-name">{name}</div>
      <div className="d6-primary-score">
        <span className="big">{v}</span>
        <span className="lab">/ 100</span>
      </div>
      <div className="d6-primary-desc">{desc}</div>
    </div>
  );
}

function SecondaryRow({ code, name, desc, score, inverted, revealed, idx }) {
  const { t } = useTranslation('reports');
  const v = useCountUp(score, { trigger: revealed, duration: 1100 + idx * 60 });
  const ref = useRef(null);
  const band = bandFor(score, inverted);

  useEffect(() => {
    if (!revealed) return;
    const fill = ref.current;
    if (!fill) return;
    setTimeout(() => { fill.style.width = (score || 0) + '%'; }, 100 + idx * 50);
  }, [revealed, score, idx]);

  return (
    <div className="d6-sec-row" title={desc}>
      <div className="d6-sec-meta">
        <span className="code">{code}</span>
        <span className="name">{name}</span>
        {inverted && <span className="risk-tag">{t('admin.cinematic.domain6.riskTag')}</span>}
      </div>
      <div className="d6-sec-bar">
        <div ref={ref} className={'fill ' + band} />
      </div>
      <span className="d6-sec-v">{v}</span>
    </div>
  );
}

export default function Domain6Panel({ domain6 }) {
  const { t } = useTranslation('reports');
  const ref = useRef(null);
  const [revealed, setRevealed] = useState(false);
  useReveal(ref, () => setRevealed(true));

  if (!domain6 || typeof domain6 !== 'object') {
    return (
      <section id="sec-d6" data-name={t('admin.cinematic.sections.domain6')} data-anim ref={ref} className={revealed ? 'in' : ''}>
        <div className="section-head">
          <div className="section-num">{t('admin.cinematic.domain6.sectionNum')}</div>
          <div className="section-title">{t('admin.cinematic.domain6.missingTitle')}</div>
          <div className="section-blurb">
            {t('admin.cinematic.domain6.missingBlurb')}
          </div>
        </div>
      </section>
    );
  }

  const confidence = domain6.confidence || t('admin.cinematic.domain6.confidenceDefault');

  return (
    <section id="sec-d6" data-name={t('admin.cinematic.sections.domain6')} data-anim ref={ref} className={revealed ? 'in' : ''}>
      <div className="section-head">
        <div className="section-num">{t('admin.cinematic.domain6.sectionNum')}</div>
        <div className="section-title">{t('admin.cinematic.domain6.title')}</div>
        <div className="section-blurb">
          {t('admin.cinematic.domain6.blurbPrefix')}<strong style={{ color: 'var(--ink-2)' }}>{t('admin.cinematic.domain6.confidenceLabel', { value: confidence })}</strong>.
        </div>
      </div>

      <div className="d6-primaries">
        {D6.primaries.map((p, i) => (
          <PrimaryCard
            key={p.key}
            idx={i}
            code={p.code}
            name={t(`admin.cinematic.domain6.indices.${p.key}.name`)}
            desc={t(`admin.cinematic.domain6.indices.${p.key}.desc`)}
            score={domain6[p.key]}
            revealed={revealed}
          />
        ))}
      </div>

      <div className="d6-secondaries">
        <div className="d6-sec-head">{t('admin.cinematic.domain6.secondariesHead')}</div>
        {D6.secondaries.map((s, i) => (
          <SecondaryRow
            key={s.key}
            idx={i}
            code={s.code}
            name={t(`admin.cinematic.domain6.indices.${s.key}.name`)}
            desc={t(`admin.cinematic.domain6.indices.${s.key}.desc`)}
            score={domain6[s.key]}
            inverted={s.inverted}
            revealed={revealed}
          />
        ))}
      </div>
    </section>
  );
}
