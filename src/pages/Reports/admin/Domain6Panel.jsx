// admin/Domain6Panel.jsx — Section 06 — Contextual Alignment & Decision Influence
import { useEffect, useRef, useState } from 'react';
import { useCountUp, useReveal, prefersReducedMotion, bandClass } from './util';

const D6 = {
  primaries: [
    {
      key: 'cai',
      code: 'CAI',
      name: 'Contextual Alignment Index',
      desc: 'Overall match between the person profile and the target role context.',
    },
    {
      key: 'dii',
      code: 'DII',
      name: 'Decision Influence Index',
      desc: 'Estimated influence of the profile on decision behavior in this context.',
    },
  ],
  secondaries: [
    { key: 'afi',  code: 'AFI',  name: 'Ambiguity Fit',           desc: 'Fit for uncertain, shifting, or weakly structured environments.' },
    { key: 'ecfi', code: 'ECFI', name: 'Execution-Context Fit',   desc: 'Fit for structured delivery, compliance, and disciplined execution.' },
    { key: 'sii',  code: 'SII',  name: 'Stakeholder Influence',   desc: 'Likely judgment pattern under social pressure and stakeholder complexity.' },
    { key: 'ddi',  code: 'DDI',  name: 'Decision Discipline',     desc: 'Expected consistency, evidence use, and control in decisions.' },
    { key: 'pdri', code: 'PDRI', name: 'Pressure Distortion Risk', desc: 'Risk that stress, urgency, or emotional load will distort judgment. Higher is worse.', inverted: true },
    { key: 'ecsi', code: 'ECSI', name: 'Ethical Constraint Stability', desc: 'Likelihood of maintaining boundaries and integrity under pressure.' },
  ],
};

// PDRI is a risk score — invert the band coloring (high PDRI = bad)
function bandFor(score, inverted) {
  if (score == null) return 'unknown';
  const s = inverted ? 100 - score : score;
  return bandClass(s);
}

function PrimaryCard({ idx, code, name, desc, score, revealed }) {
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
      <div className="d6-primary-tag">{code} · PRIMARY</div>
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
        {inverted && <span className="risk-tag">RISK</span>}
      </div>
      <div className="d6-sec-bar">
        <div ref={ref} className={'fill ' + band} />
      </div>
      <span className="d6-sec-v">{v}</span>
    </div>
  );
}

export default function Domain6Panel({ domain6 }) {
  const ref = useRef(null);
  const [revealed, setRevealed] = useState(false);
  useReveal(ref, () => setRevealed(true));

  if (!domain6 || typeof domain6 !== 'object') {
    return (
      <section id="sec-d6" data-name="DOMAIN 6" data-anim ref={ref} className={revealed ? 'in' : ''}>
        <div className="section-head">
          <div className="section-num">SECTION 06</div>
          <div className="section-title">Contextual Alignment</div>
          <div className="section-blurb">
            Domain 6 was not computed for this session — typically because no role blueprint or context was attached.
          </div>
        </div>
      </section>
    );
  }

  const confidence = domain6.confidence || 'Moderate';

  return (
    <section id="sec-d6" data-name="DOMAIN 6" data-anim ref={ref} className={revealed ? 'in' : ''}>
      <div className="section-head">
        <div className="section-num">SECTION 06</div>
        <div className="section-title">Contextual Alignment & Decision Influence</div>
        <div className="section-blurb">
          Domain 6 maps the candidate's measured traits onto this role's context — how well they fit the situation, and how their profile is likely to shape decisions inside it. <strong style={{ color: 'var(--ink-2)' }}>Confidence: {confidence}</strong>.
        </div>
      </div>

      <div className="d6-primaries">
        {D6.primaries.map((p, i) => (
          <PrimaryCard
            key={p.key}
            idx={i}
            code={p.code}
            name={p.name}
            desc={p.desc}
            score={domain6[p.key]}
            revealed={revealed}
          />
        ))}
      </div>

      <div className="d6-secondaries">
        <div className="d6-sec-head">SECONDARY INDICES · 0–100 SCALE</div>
        {D6.secondaries.map((s, i) => (
          <SecondaryRow
            key={s.key}
            idx={i}
            code={s.code}
            name={s.name}
            desc={s.desc}
            score={domain6[s.key]}
            inverted={s.inverted}
            revealed={revealed}
          />
        ))}
      </div>
    </section>
  );
}
