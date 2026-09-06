// admin/DimensionProfileChart.jsx — Section 02 — all visible dims as horizontal bars
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { groupByDomain, bandClass, useReveal, localizedDimName, localizedDimDesc } from './util';

export default function DimensionProfileChart({ visibleDims, onDomainHover }) {
  const { t } = useTranslation(['reports', 'glossary']);
  const ref = useRef(null);
  const tooltipRef = useRef(null);
  const [revealed, setRevealed] = useState(false);
  const [hoverDomain, setHoverDomain] = useState(null);
  useReveal(ref, () => setRevealed(true));

  // Animate bar widths once revealed (staggered)
  useEffect(() => {
    if (!revealed) return;
    const fills = ref.current?.querySelectorAll('.fill[data-w]');
    fills?.forEach((bar, i) => {
      const w = parseFloat(bar.dataset.w) || 0;
      setTimeout(() => { bar.style.width = w + '%'; }, 80 + i * 35);
    });
  }, [revealed]);

  const groups = groupByDomain(visibleDims, t);

  function showTip(e, dim) {
    const tt = tooltipRef.current;
    if (!tt) return;
    tt.querySelector('.tt-name').textContent = localizedDimName(dim, t);
    tt.querySelector('.tt-desc').textContent = localizedDimDesc(dim, t) || '';
    tt.querySelector('.tt-score').textContent = Math.round(dim.standardized_score);
    tt.querySelector('.tt-conf').textContent = dim.confidence_band || '—';
    tt.classList.add('show');
    moveTip(e);
  }
  function moveTip(e) {
    const tt = tooltipRef.current;
    if (!tt) return;
    const rect = tt.getBoundingClientRect();
    const pad = 12;
    const offset = 16;
    let x = e.clientX + offset;
    if (x + rect.width + pad > window.innerWidth) {
      x = e.clientX - rect.width - offset;
    }
    if (x < pad) x = pad;
    let y = e.clientY - 10;
    if (y + rect.height + pad > window.innerHeight) {
      y = window.innerHeight - rect.height - pad;
    }
    if (y < pad) y = pad;
    tt.style.left = x + 'px';
    tt.style.top = y + 'px';
  }
  function hideTip() {
    tooltipRef.current?.classList.remove('show');
  }

  return (
    <section id="sec-dims" data-name={t('admin.cinematic.sections.dimensions')} data-anim ref={ref} className={revealed ? 'in' : ''}>
      <div className="section-head">
        <div className="section-num">{t('admin.cinematic.dimChart.sectionNum')}</div>
        <div className="section-title">{t('admin.cinematic.dimChart.title')}</div>
        <div className="section-blurb">
          {t('admin.cinematic.dimChart.blurbPrefix')}<strong style={{ color: 'var(--ink-2)' }}>{t('admin.cinematic.dimChart.thresholdLow')}</strong>{t('admin.cinematic.dimChart.blurbMid')}<strong style={{ color: 'var(--teal)' }}>{t('admin.cinematic.dimChart.thresholdHigh')}</strong>{t('admin.cinematic.dimChart.blurbSuffix')}
        </div>
      </div>

      <div className={'dim-chart' + (hoverDomain ? ' has-hover' : '')}>
        {groups.length === 0 && (
          <div style={{ color: 'var(--ink-3)', fontFamily: "'IBM Plex Mono', 'IBM Plex Sans Arabic', monospace", fontSize: 12, padding: 24, textAlign: 'center' }}>
            {t('admin.cinematic.dimChart.insufficient')}
          </div>
        )}
        {groups.map((g) => (
          <div
            key={g.id}
            className={'dim-domain-block' + (hoverDomain === g.id ? ' is-hover' : '')}
            data-domain={g.id}
          >
            <div className="dim-domain-head">
              <div className="dh-left">
                <span className="dh-id">{g.id}</span>
                <span className="dh-name">{g.label}</span>
              </div>
              <div className="dh-mean">{t('admin.cinematic.dimChart.domainMean')}<strong>{g.mean}</strong></div>
            </div>
            {g.dims.map((d) => (
              <div
                key={d.dimension_id}
                className="dim-row"
                onMouseEnter={(e) => { setHoverDomain(g.id); onDomainHover?.(g.id); showTip(e, d); }}
                onMouseMove={moveTip}
                onMouseLeave={() => { setHoverDomain(null); onDomainHover?.(null); hideTip(); }}
              >
                <span className="name">
                  <span className="id">{d.dimension_id?.split('-')[1] || ''}</span>
                  {localizedDimName(d, t)}
                </span>
                <div className="bar">
                  <div className="gridlines" />
                  <div className={'fill ' + bandClass(d.standardized_score)} data-w={d.standardized_score || 0} />
                </div>
                <span className="val">{Math.round(d.standardized_score || 0)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>

      {createPortal(
        <div className="cinematic-admin-report" style={{ display: 'contents' }}>
          <div ref={tooltipRef} className="dim-tooltip">
            <div className="tt-name">—</div>
            <div className="tt-desc"></div>
            <div className="tt-row"><span>{t('admin.cinematic.dimChart.tooltip.score')}</span><span className="tt-score">—</span></div>
            <div className="tt-row"><span>{t('admin.cinematic.dimChart.tooltip.confidence')}</span><span className="tt-conf">—</span></div>
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}
