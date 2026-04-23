// admin/DomainBreakdownGrid.jsx — Section 05 — per-domain cards with mini bar charts
import { useEffect, useRef, useState } from 'react';
import { groupByDomain, bandClass, bandLabel, useCountUp, useReveal, prefersReducedMotion, dimName, dimDesc } from './util';

function MiniRow({ dim, idx, revealed }) {
  const v = useCountUp(dim.standardized_score, { trigger: revealed, duration: 1000 + idx * 60 });
  const colorMap = { strong: '#7ddd9d', mod: '#f4c772', dev: '#e07a5f', unknown: '#5a6271' };
  const ref = useRef(null);
  useEffect(() => {
    if (!revealed) return;
    const fill = ref.current;
    if (!fill) return;
    setTimeout(() => { fill.style.width = (dim.standardized_score || 0) + '%'; }, 80 + idx * 40);
  }, [revealed, dim.standardized_score, idx]);

  const desc = dimDesc(dim);
  return (
    <div className="dom-mini-row" title={desc}>
      <span className="name">
        <span className="id">{dim.dimension_id?.split('-')[1] || ''}</span>
        {dimName(dim)}
      </span>
      <span className="bar">
        <span ref={ref} className="fill" style={{ background: colorMap[bandClass(dim.standardized_score)] }} />
      </span>
      <span className="v">{v}</span>
    </div>
  );
}

function DomCard({ group, linkedDomain }) {
  const ref = useRef(null);
  const [revealed, setRevealed] = useState(false);
  useReveal(ref, () => setRevealed(true));
  const score = useCountUp(group.mean, { trigger: revealed, duration: 1300 });

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const card = ref.current;
    if (!card) return;
    const onMove = (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', (x * 6) + 'deg');
      card.style.setProperty('--rx', (y * -6) + 'deg');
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

  const linked = linkedDomain === group.id;
  const bandClassName = bandClass(group.mean);
  return (
    <div ref={ref} className={'dom-card' + (linked ? ' linked-glow' : '')} data-domain={group.id}>
      <div className="dom-card-head">
        <div className="left">
          <span className="id">{group.id} · {group.label.toUpperCase()}</span>
          <span className="name">{group.label}</span>
        </div>
        <div className="right">
          <span className="v">{score}</span>
          <span className={'band band-' + bandClassName}>{bandLabel(group.mean)}</span>
        </div>
      </div>
      <div className="dom-mini">
        {group.dims.map((d, i) => <MiniRow key={d.dimension_id} dim={d} idx={i} revealed={revealed} />)}
      </div>
      <div className="dom-card-foot">
        <span>ITEMS<strong>{group.itemCount || '—'}</strong></span>
        <span>DIMS<strong>{group.dims.length}</strong></span>
        <span>AVG SE<strong>{group.avgSe || '—'}</strong></span>
      </div>
    </div>
  );
}

export default function DomainBreakdownGrid({ visibleDims, linkedDomain }) {
  const ref = useRef(null);
  const [revealed, setRevealed] = useState(false);
  useReveal(ref, () => setRevealed(true));

  const groups = groupByDomain(visibleDims);

  return (
    <section id="sec-domains" data-name="DOMAINS" data-anim ref={ref} className={revealed ? 'in' : ''}>
      <div className="section-head">
        <div className="section-num">SECTION 05</div>
        <div className="section-title">Domain Breakdown</div>
        <div className="section-blurb">
          Each domain rolled up from its measured dimensions. The mini bars show the dimension distribution within the domain.
        </div>
      </div>
      <div className="dom-grid">
        {groups.length === 0 && (
          <div style={{ gridColumn: '1 / -1', color: 'var(--ink-3)', fontFamily: "'IBM Plex Mono', monospace", fontSize: 12, padding: 24, textAlign: 'center' }}>
            NO DOMAIN ROLL-UPS AVAILABLE
          </div>
        )}
        {groups.map((g) => <DomCard key={g.id} group={g} linkedDomain={linkedDomain} />)}
      </div>
    </section>
  );
}
