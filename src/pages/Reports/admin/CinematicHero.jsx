// admin/CinematicHero.jsx — title, composite numeral, distribution bar, meta ledger
import { useEffect, useRef, useState } from 'react';
import { useCountUp, useReveal, prefersReducedMotion } from './util';

export default function CinematicHero({
  composite, bands, total,
  subjectName, useCase, sessionId, scoringVersion, policyVersion,
  releaseDecision, validityState,
}) {
  const heroRef = useRef(null);
  const titleRef = useRef(null);
  const scoreRef = useRef(null);
  const numRef = useRef(null);
  const [revealed, setRevealed] = useState(false);

  useReveal(heroRef, () => setRevealed(true));

  const compositeShown = useCountUp(composite, { trigger: revealed, duration: 1400 });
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
  const isStrong = composite >= 65;
  const bandTag = isStrong ? 'STRONG · COMPOSITE INDEX'
    : composite >= 40 ? 'MODERATE · COMPOSITE INDEX'
    : composite > 0 ? 'DEVELOPING · COMPOSITE INDEX'
    : 'INSUFFICIENT DATA';

  return (
    <div ref={heroRef} className={'hero' + (revealed ? ' in' : '')} data-anim>
      <div className="hero-top">
        <div className="eyebrow">
          {validityState || '—'}<span className="dot">·</span>{(useCase || '').replace(/_/g, ' ').toUpperCase()}
        </div>
        <div className="hero-id">{sid} · ADMIN VIEW</div>
      </div>
      <div ref={titleRef} className="hero-title">
        Nexus Assessment Report — <em>Admin</em>
      </div>
      <div className="hero-grid">
        <div>
          <div ref={scoreRef} className="hero-score">
            <div ref={numRef} className="hero-num">{compositeShown}</div>
            <div className="hero-score-lab">
              / 100
              <span className="strong-tag">{bandTag}</span>
            </div>
          </div>
          <div className="hero-bar" title="strong / moderate / developing distribution">
            <div className="seg-strong" data-flex={bands.strong || 0} style={{ flex: 0 }} />
            <div className="seg-mod"    data-flex={bands.moderate || 0} style={{ flex: 0 }} />
            <div className="seg-dev"    data-flex={bands.developing || 0} style={{ flex: 0 }} />
          </div>
          <div className="hero-legend">
            <span><i className="swatch" style={{ background: '#7ddd9d', color: '#7ddd9d' }} />{strongShown} STRONG</span>
            <span><i className="swatch" style={{ background: '#f4c772', color: '#f4c772' }} />{modShown} MODERATE</span>
            <span><i className="swatch" style={{ background: '#e07a5f', color: '#e07a5f' }} />{devShown} DEVELOPING</span>
            <span className="meta-right">{total} DIMS · WEIGHTED</span>
          </div>
        </div>
        <div className="hero-meta">
          <div className="row"><span>SUBJECT</span><strong>{subjectName || '—'}</strong></div>
          <div className="row"><span>USE CASE</span><strong>{(useCase || '—').replace(/_/g, ' ')}</strong></div>
          <div className="row"><span>SESSION</span><strong>{sid}…</strong></div>
          <div className="row"><span>SCORING ENGINE</span><strong>{scoringVersion || '—'}</strong></div>
          <div className="row"><span>POLICY</span><strong>{policyVersion || '—'}</strong></div>
          <div className="row status"><span>RELEASE DECISION</span><strong>{(releaseDecision || '—').replace(/_/g, ' ').toUpperCase()}</strong></div>
        </div>
      </div>
    </div>
  );
}
