/**
 * ReportViewer.jsx
 * Nexus Assessment Report — NCOSH light editorial
 *
 * Route: /reports/:sessionId/:audience
 * API:   GET /reports/session/{sessionId}/audience/{audience}
 * PDF:   GET /reports/{reportId}/pdf
 *
 * Self-contained: all visual styling lives in ./report-theme.css,
 * scoped to a .nexus-report wrapper. No shadcn components used —
 * keeps the light theme fully isolated from the global dark app.
 */

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { useAuth } from '@/hooks/useAuth';

import './report-theme.css';
import CinematicAdminReport from './admin/CinematicAdminReport';

// ══════════════════════════════════════════════════════════════════
// UTILITIES
// ══════════════════════════════════════════════════════════════════

function scoreBand(score) {
  if (score == null) return 'unknown';
  if (score >= 65) return 'high';
  if (score >= 40) return 'moderate';
  return 'low';
}

function bandCSSVar(score) {
  const band = scoreBand(score);
  if (band === 'high')     return { c: 'var(--nr-high)',     bg: 'var(--nr-high-bg)',     label: 'Strong' };
  if (band === 'moderate') return { c: 'var(--nr-moderate)', bg: 'var(--nr-moderate-bg)', label: 'Moderate' };
  if (band === 'low')      return { c: 'var(--nr-low)',      bg: 'var(--nr-low-bg)',      label: 'Developing' };
  return { c: 'var(--nr-fg-mute2)', bg: 'var(--nr-bg-sunken)', label: '—' };
}

function bandChipClass(band) {
  const b = (band ?? '').toUpperCase();
  if (b === 'HIGH')     return 'nr-chip nr-chip-high nr-chip-dot';
  if (b === 'MODERATE') return 'nr-chip nr-chip-mod nr-chip-dot';
  return 'nr-chip nr-chip-low nr-chip-dot';
}

function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch { return iso; }
}

function formatValidity(state) {
  if (!state) return 'UNKNOWN';
  return state.replace(/_/g, ' ');
}

// ══════════════════════════════════════════════════════════════════
// ANIMATED COUNTER
// ══════════════════════════════════════════════════════════════════

function Counter({ value, duration = 900, decimals = 0 }) {
  const [cur, setCur] = useState(0);
  useEffect(() => {
    if (value == null) return;
    const start = performance.now();
    const from = 0;
    const to = Number(value);
    function tick(now) {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setCur(from + (to - from) * eased);
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }, [value, duration]);
  return <>{cur.toFixed(decimals)}</>;
}

// ══════════════════════════════════════════════════════════════════
// TOP BAR
// ══════════════════════════════════════════════════════════════════

function TopBar({ audience, onAudienceChange, onBack, onDownloadPdf, isAdmin, sessionId, pdfDomains }) {
  const [showPdfMenu, setShowPdfMenu] = useState(false);

  const AUDIENCES = isAdmin
    ? [
        { id: 'admin', label: 'Admin' },
        { id: 'candidate', label: 'Candidate' },
        { id: 'assessor', label: 'Assessor' },
        { id: 'hiring_manager', label: 'Hiring Mgr' },
      ]
    : [{ id: audience, label: audience }];

  return (
    <header className="nr-topbar">
      <div className="nr-topbar-brand">
        <button className="nr-btn nr-btn-ghost" onClick={onBack} style={{ padding: '8px 12px' }}>
          ← All Reports
        </button>
        <div className="nr-divider-v" />
        <div className="nr-topbar-mark">N</div>
        <div>
          <div className="nr-topbar-title">Nexus Assessment</div>
          <div className="nr-topbar-sub">Intelligence Report · {sessionId?.slice(0, 8)}</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        {AUDIENCES.length > 1 && (
          <div className="nr-segment">
            {AUDIENCES.map((a) => (
              <button
                key={a.id}
                className={`nr-segment-btn ${a.id === audience ? 'is-active' : ''}`}
                onClick={() => onAudienceChange(a.id)}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
        <div style={{ position: 'relative' }}>
          <button
            className="nr-btn nr-btn-primary"
            onClick={() => pdfDomains?.length ? setShowPdfMenu(!showPdfMenu) : onDownloadPdf()}
          >
            <DownloadIcon /> Download PDF {pdfDomains?.length ? '▾' : ''}
          </button>
          {showPdfMenu && pdfDomains?.length > 0 && (
            <div className="nr-pdf-menu" onMouseLeave={() => setShowPdfMenu(false)}>
              <button className="nr-pdf-menu-item nr-pdf-menu-full" onClick={() => { onDownloadPdf(); setShowPdfMenu(false); }}>
                Full Report · All Domains
              </button>
              <div className="nr-pdf-menu-divider" />
              <div className="nr-pdf-menu-label">Per Domain</div>
              {pdfDomains.map(d => (
                <button key={d.id} className="nr-pdf-menu-item" onClick={() => { onDownloadPdf(d.id); setShowPdfMenu(false); }}>
                  <span className="nr-pdf-menu-code">{d.id}</span> {d.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

// ══════════════════════════════════════════════════════════════════
// HERO
// ══════════════════════════════════════════════════════════════════

function ScoreRing({ value }) {
  const size = 220;
  const stroke = 12;
  const r = (size - stroke * 2) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, value || 0));
  const offset = c - (clamped / 100) * c;

  return (
    <div className="nr-ring">
      <svg viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id="nrRingGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#5DE0D1" />
            <stop offset="100%" stopColor="#2DB4A5" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(183, 198, 215, 0.25)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#nrRingGrad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 1.2s cubic-bezier(0.16, 1, 0.3, 1)',
            filter: 'drop-shadow(0 0 6px rgba(77, 212, 197, 0.4))',
          }}
        />
      </svg>
      <div className="nr-ring-inner">
        <div>
          <div className="nr-ring-num">
            <Counter value={Math.round(clamped)} />
          </div>
          <div className="nr-ring-unit">/ 100</div>
        </div>
      </div>
    </div>
  );
}

function Hero({ layerA, report, compositeScore, counts, user }) {
  return (
    <section className="nr-hero nr-fade">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 56, alignItems: 'center' }}>
        <div>
          <div className="nr-eyebrow">
            {layerA?.purpose || 'Assessment Report'} · {formatValidity(layerA?.validity_state)}
          </div>
          <h1 className="nr-display nr-display-xl" style={{ marginTop: 18, lineHeight: 0.95 }}>
            {layerA?.title ? layerA.title.split('—')[0].trim() : 'Nexus Assessment'}
            <br />
            <span className="nr-gradient-text">
              {layerA?.title?.includes('—') ? layerA.title.split('—')[1].trim() : 'Intelligence Report'}
            </span>
          </h1>

          <div style={{ display: 'flex', gap: 24, marginTop: 28, flexWrap: 'wrap' }}>
            <KV label="Subject" value={user?.full_name || 'Anonymous Subject'} />
            <KV label="Generated" value={formatDate(report?.generated_at)} />
            <KV label="Session" value={report?.session_id?.slice(0, 8) + '…'} mono />
            <KV label="Scoring" value={layerA?.scoring_version || '1.0.0'} mono />
            <KV label="Policy" value={layerA?.reporting_policy_version || 'rp_v1.0'} mono />
          </div>

          <div style={{
            marginTop: 32,
            display: 'flex',
            gap: 14,
            flexWrap: 'wrap',
          }}>
            <MiniStat num={counts.strong} label="strong" color="var(--nr-high)" />
            <MiniStat num={counts.moderate} label="moderate" color="var(--nr-moderate)" />
            <MiniStat num={counts.low} label="developing" color="var(--nr-low)" />
            <MiniStat num={counts.total} label="total dims" color="var(--nr-primary-dark)" />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <div className="nr-label">Composite Index</div>
          <ScoreRing value={compositeScore} />
          <div className="nr-label" style={{ textAlign: 'center', color: 'var(--nr-fg-muted)' }}>
            Weighted · {counts.total} dims
          </div>
        </div>
      </div>
    </section>
  );
}

function KV({ label, value, mono }) {
  return (
    <div
      style={{
        background: 'var(--nr-bg)',
        borderRadius: 'var(--nr-radius-sm)',
        boxShadow: 'var(--nr-pressed-sm)',
        padding: '10px 14px',
      }}
    >
      <div className="nr-label">{label}</div>
      <div
        style={{
          fontSize: 13.5,
          fontWeight: 600,
          marginTop: 4,
          color: 'var(--nr-fg)',
          fontFamily: mono ? 'var(--nr-font-mono)' : 'var(--nr-font-body)',
          letterSpacing: mono ? '0.02em' : '-0.005em',
        }}
      >
        {value || '—'}
      </div>
    </div>
  );
}

function MiniStat({ num, label, color }) {
  return (
    <div
      style={{
        background: 'var(--nr-bg)',
        borderRadius: 'var(--nr-radius)',
        boxShadow: 'var(--nr-raised-sm)',
        padding: '14px 22px',
        minWidth: 96,
      }}
    >
      <div
        style={{
          fontFamily: 'var(--nr-font-display)',
          fontSize: 28,
          fontWeight: 700,
          color,
          lineHeight: 1,
          letterSpacing: '-0.025em',
          fontFeatureSettings: '"tnum" 1',
        }}
      >
        {num}
      </div>
      <div className="nr-label" style={{ marginTop: 6 }}>{label}</div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// NAV RAIL
// ══════════════════════════════════════════════════════════════════

function NavRail({ sections, activeId, onJump }) {
  return (
    <nav className="nr-rail">
      {sections.map((s) => (
        <button
          key={s.id}
          className={`nr-rail-item ${activeId === s.id ? 'is-active' : ''}`}
          onClick={() => onJump(s.id)}
        >
          {s.label}
        </button>
      ))}
    </nav>
  );
}

// ══════════════════════════════════════════════════════════════════
// EXECUTIVE SUMMARY
// ══════════════════════════════════════════════════════════════════

function ExecutiveSummary({ summary, clusterInsight }) {
  if (!summary && !clusterInsight) return null;
  return (
    <section id="sec-summary" className="nr-section nr-fade nr-delay-1">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">Section 01</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>Executive Summary</h2>
          <p className="nr-section-sub">
            A composite narrative of your profile, assembled from the highest-salience dimensions
            and contextualized by the assessment policy engine.
          </p>
        </div>
      </div>

      {clusterInsight && (
        <p className="nr-lede" style={{ marginBottom: 24 }}>
          {clusterInsight}
        </p>
      )}

      {summary && (
        <div className="nr-card" style={{ padding: '32px 36px' }}>
          <div className="nr-label" style={{ marginBottom: 14 }}>Profile Narrative</div>
          <p className="nr-body-lg" style={{ color: 'var(--nr-fg)' }}>
            {summary.text}
          </p>
        </div>
      )}
    </section>
  );
}

// ══════════════════════════════════════════════════════════════════
// DIMENSION GRID (the centerpiece)
// ══════════════════════════════════════════════════════════════════

function DimensionGrid({ dimensions, salienceScores, selectedId, onSelect }) {
  // Group by domain
  const byDomain = useMemo(() => {
    const groups = new Map();
    dimensions.forEach((d) => {
      const k = d.domain_id || 'OTHER';
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(d);
    });
    return groups;
  }, [dimensions]);

  return (
    <section id="sec-dimensions" className="nr-section nr-fade nr-delay-2">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">Section 02</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>Dimension Profile</h2>
          <p className="nr-section-sub">
            {dimensions.length} measured dimensions across {byDomain.size} domains.
            Click any dimension to open its drilldown below.
          </p>
        </div>
        <Legend />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        {Array.from(byDomain.entries()).map(([domainId, dims]) => {
          const domainLabel = dims[0]?.domain_label || domainId;
          const avg = dims.reduce((s, d) => s + (d.standardized_score || 0), 0) / dims.length;
          return (
            <div key={domainId}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
                  <div className="nr-label" style={{ color: 'var(--nr-primary)' }}>{domainId}</div>
                  <h3 className="nr-display nr-display-sm">{domainLabel}</h3>
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  <span className="nr-label">Domain Average</span>
                  <span className="nr-mono" style={{ fontSize: 18, fontWeight: 600, color: 'var(--nr-fg)' }}>
                    {Math.round(avg)}
                  </span>
                </div>
              </div>
              <div className="nr-grid-6">
                {dims.map((d) => (
                  <DimensionCell
                    key={d.dimension_id}
                    d={d}
                    salience={salienceScores?.[d.dimension_id]}
                    selected={selectedId === d.dimension_id}
                    onSelect={onSelect}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function DimensionCell({ d, salience, selected, onSelect }) {
  const score = d.standardized_score ?? 0;
  const band = bandCSSVar(score);
  const isCaution = d.output_state === 'VISIBLE_WITH_CAUTION' || d.caution;
  const isDowngraded = d.output_state === 'DOWNGRADED' || d.downgraded;
  const isHidden = d.output_state === 'HIDDEN';

  if (isHidden) {
    return (
      <div className="nr-cell" style={{ '--cell-c': 'var(--nr-fg-mute2)', opacity: 0.5, cursor: 'default' }}>
        <div className="nr-cell-head">
          <span className="nr-cell-id">{d.dimension_id}</span>
        </div>
        <div className="nr-cell-name" style={{ color: 'var(--nr-fg-muted)' }}>{d.name}</div>
        <div className="nr-cell-foot">
          <span className="nr-label">Hidden</span>
        </div>
      </div>
    );
  }

  return (
    <button
      className={`nr-cell ${selected ? 'is-selected' : ''} ${isCaution ? 'is-cautioned' : ''}`}
      style={{ '--cell-c': band.c, '--cell-bg': band.bg }}
      onClick={() => onSelect(d.dimension_id)}
    >
      <div className="nr-cell-head">
        <span className="nr-cell-id">{d.dimension_id}</span>
        {salience && salience <= 5 && (
          <span className="nr-cell-salience">{salience}</span>
        )}
      </div>
      <div className="nr-cell-name">{d.name}</div>
      <div className="nr-cell-foot">
        <span className="nr-cell-score">
          {isDowngraded ? '—' : Math.round(score)}
        </span>
        <span className="nr-label" style={{ color: band.c }}>
          {isDowngraded ? 'Caution' : band.label}
        </span>
      </div>
      <div className="nr-cell-bar">
        <div
          className="nr-cell-bar-fill"
          style={{ width: isDowngraded ? '30%' : `${Math.min(100, Math.max(0, score))}%` }}
        />
      </div>
    </button>
  );
}

function Legend() {
  return (
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
      <span className="nr-chip nr-chip-high nr-chip-dot">Strong 65+</span>
      <span className="nr-chip nr-chip-mod nr-chip-dot">Moderate 40–64</span>
      <span className="nr-chip nr-chip-low nr-chip-dot">Developing &lt; 40</span>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// DIMENSION DRILLDOWN
// ══════════════════════════════════════════════════════════════════

function DimensionDrilldown({ dimension, narrative, isAdmin, facetDetail }) {
  if (!dimension) return null;

  const score = dimension.standardized_score ?? 0;
  const band = bandCSSVar(score);

  return (
    <div id="sec-drill" className="nr-drill" style={{ '--drill-c': band.c }}>
      <div className="nr-drill-head">
        <div>
          <div className="nr-label" style={{ color: band.c }}>{dimension.dimension_id} · {dimension.domain_label}</div>
          <h3 className="nr-display nr-display-md" style={{ marginTop: 6 }}>
            {dimension.name}
          </h3>
          <p className="nr-body" style={{ marginTop: 8, maxWidth: 640 }}>
            {dimension.description || 'A psychometric dimension from the Nexus scoring model.'}
          </p>
          <div className="nr-drill-meta">
            <span className={bandChipClass(dimension.confidence_band)}>
              Conf · {dimension.confidence_band || 'UNKNOWN'}
            </span>
            <span className="nr-chip">RQ · {dimension.rq_level || 'RQ-0'}</span>
            <span className="nr-chip">MV · {dimension.mv_flag || 'MV_CLEAN'}</span>
            {dimension.output_state && (
              <span className="nr-chip nr-chip-brand">{dimension.output_state}</span>
            )}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="nr-display" style={{ fontSize: 78, lineHeight: 0.9, color: band.c }}>
            <Counter value={Math.round(score)} />
          </div>
          <div className="nr-label" style={{ marginTop: 4 }}>{band.label} · / 100</div>
        </div>
      </div>

      <div className="nr-drill-grid">
        <div className="nr-drill-kpi">
          <div className="nr-drill-kpi-val">{dimension.score_band || '—'}</div>
          <div className="nr-drill-kpi-lbl">Score Band</div>
        </div>
        <div className="nr-drill-kpi">
          <div className="nr-drill-kpi-val">{dimension.item_count ?? '—'}</div>
          <div className="nr-drill-kpi-lbl">Items Observed</div>
        </div>
        <div className="nr-drill-kpi">
          <div className="nr-drill-kpi-val">
            {dimension.standard_error != null ? dimension.standard_error.toFixed(2) : '—'}
          </div>
          <div className="nr-drill-kpi-lbl">Standard Error</div>
        </div>
        <div className="nr-drill-kpi">
          <div className="nr-drill-kpi-val">
            {isAdmin && dimension.raw_score != null ? dimension.raw_score.toFixed(2) : '—'}
          </div>
          <div className="nr-drill-kpi-lbl">Raw Score</div>
        </div>
      </div>

      {narrative ? (
        <blockquote className="nr-drill-narr">
          “{narrative.text}”
        </blockquote>
      ) : (
        <p className="nr-body">
          This dimension falls in the <strong style={{ color: band.c }}>{band.label.toLowerCase()}</strong> range
          with {dimension.confidence_band?.toLowerCase() || 'moderate'} confidence.
          {dimension.explanation && ' ' + dimension.explanation}
        </p>
      )}

      {isAdmin && facetDetail?.facets && Object.keys(facetDetail.facets).length > 0 && (
        <div style={{ marginTop: 24 }}>
          <div className="nr-label" style={{ marginBottom: 10 }}>Facet Breakdown</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            {Object.entries(facetDetail.facets).map(([fid, fval]) => (
              <div key={fid} className="nr-card-quiet" style={{ padding: 14 }}>
                <div className="nr-mono" style={{ fontSize: 10, color: 'var(--nr-fg-muted)', letterSpacing: '0.1em' }}>
                  {fid}
                </div>
                <div className="nr-display" style={{ fontSize: 22, marginTop: 4, color: 'var(--nr-fg)' }}>
                  {typeof fval === 'number' ? fval.toFixed(2) : fval}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// STRENGTHS + GROWTH SECTIONS
// ══════════════════════════════════════════════════════════════════

function StrengthsSection({ narrativeBlocks, dimensions }) {
  const strengths = narrativeBlocks.filter((n) => n.type === 'strength');
  if (strengths.length === 0) return null;

  return (
    <section id="sec-strengths" className="nr-section nr-fade nr-delay-3">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">Section 03</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>Signature Strengths</h2>
          <p className="nr-section-sub">
            Dimensions where your profile shows reliable, high-confidence signal. These are your
            anchors for leverage and differentiation.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {strengths.map((block, i) => (
          <NarrativeCard
            key={block.narrative_id || i}
            block={block}
            dimensions={dimensions}
            accent="var(--nr-high)"
            index={i + 1}
            icon="▲"
          />
        ))}
      </div>
    </section>
  );
}

function GrowthSection({ narrativeBlocks, dimensions }) {
  const growth = narrativeBlocks.filter((n) => n.type === 'growth_theme' || n.type === 'growth');
  if (growth.length === 0) return null;

  return (
    <section id="sec-growth" className="nr-section nr-fade nr-delay-3">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">Section 04</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>Growth Themes</h2>
          <p className="nr-section-sub">
            Areas where focused development is likely to yield measurable gains in effectiveness
            and performance.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {growth.map((block, i) => (
          <NarrativeCard
            key={block.narrative_id || i}
            block={block}
            dimensions={dimensions}
            accent="var(--nr-moderate)"
            index={i + 1}
            icon="◆"
          />
        ))}
      </div>
    </section>
  );
}

function NarrativeCard({ block, dimensions, accent, index, icon }) {
  const sourceDims = (block.source_scores || [])
    .map((id) => dimensions.find((d) => d.dimension_id === id))
    .filter(Boolean);

  return (
    <article className="nr-card" style={{ padding: '28px 32px', display: 'grid', gridTemplateColumns: '60px 1fr auto', gap: 24, alignItems: 'start' }}>
      <div style={{
        width: 48, height: 48, borderRadius: 12,
        background: `color-mix(in srgb, ${accent} 10%, transparent)`,
        border: `1px solid color-mix(in srgb, ${accent} 25%, transparent)`,
        display: 'grid', placeItems: 'center',
        fontFamily: 'var(--nr-font-serif)', fontSize: 22, color: accent,
      }}>
        {icon}
      </div>

      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <span className="nr-label" style={{ color: accent }}>0{index}</span>
          {sourceDims.map((sd) => (
            <span key={sd.dimension_id} className="nr-chip">{sd.dimension_id} · {sd.name}</span>
          ))}
        </div>
        <p className="nr-body-lg" style={{ color: 'var(--nr-fg)', lineHeight: 1.55 }}>
          {block.text}
        </p>
      </div>

      {sourceDims[0]?.standardized_score != null && (
        <div style={{ textAlign: 'right', minWidth: 80 }}>
          <div className="nr-display" style={{ fontSize: 44, color: accent, lineHeight: 0.9 }}>
            {Math.round(sourceDims[0].standardized_score)}
          </div>
          <div className="nr-label" style={{ marginTop: 4 }}>/ 100</div>
        </div>
      )}
    </article>
  );
}

// ══════════════════════════════════════════════════════════════════
// DOMAIN BREAKDOWN
// ══════════════════════════════════════════════════════════════════

function DomainBreakdown({ layerC, dimensions }) {
  const summaries = layerC?.domain_summaries ?? [];

  const bySource = useMemo(() => {
    const map = new Map();
    dimensions.forEach((d) => {
      const k = d.domain_id;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(d);
    });
    return map;
  }, [dimensions]);

  if (summaries.length === 0) return null;

  return (
    <section id="sec-domains" className="nr-section nr-fade nr-delay-4">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">Section 05</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>Domain Breakdown</h2>
          <p className="nr-section-sub">
            Each domain clusters related dimensions into a meta-narrative. These roll-ups reveal
            cross-dimensional patterns.
          </p>
        </div>
      </div>

      <div className="nr-grid-3">
        {summaries.map((dom) => {
          const dims = bySource.get(dom.domain_id) || [];
          const avg = dims.length ? dims.reduce((s, d) => s + (d.standardized_score || 0), 0) / dims.length : 0;
          const band = bandCSSVar(avg);
          return (
            <div key={dom.domain_id} className="nr-card" style={{ padding: 24 }}>
              <div className="nr-label" style={{ color: band.c }}>{dom.domain_id}</div>
              <h3 className="nr-display nr-display-sm" style={{ marginTop: 4, marginBottom: 12 }}>
                {dims[0]?.domain_label || dom.domain_id}
              </h3>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 16 }}>
                <span className="nr-display" style={{ fontSize: 44, color: band.c, lineHeight: 0.9 }}>
                  {Math.round(avg)}
                </span>
                <span className="nr-label">{band.label}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {dims.map((d) => {
                  const db = bandCSSVar(d.standardized_score || 0);
                  return (
                    <div key={d.dimension_id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="nr-mono" style={{ fontSize: 10, color: 'var(--nr-fg-muted)', minWidth: 56 }}>
                        {d.dimension_id}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--nr-fg-2)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {d.name}
                      </span>
                      <span className="nr-mono" style={{ fontSize: 12, fontWeight: 600, color: db.c, minWidth: 28, textAlign: 'right' }}>
                        {Math.round(d.standardized_score || 0)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--nr-border-soft)', display: 'flex', justifyContent: 'space-between' }}>
                <span className="nr-label">Items</span>
                <span className="nr-mono" style={{ fontSize: 11, color: 'var(--nr-fg-muted)' }}>
                  {dims.reduce((s, d) => s + (d.item_count || 0), 0)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ══════════════════════════════════════════════════════════════════
// CAUTIONS SECTION
// ══════════════════════════════════════════════════════════════════

function CautionsSection({ narrativeBlocks }) {
  const cautions = narrativeBlocks.filter((n) => n.type === 'caution');
  if (cautions.length === 0) return null;

  return (
    <section id="sec-cautions" className="nr-section nr-fade">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">Section 06</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>Interpretation Cautions</h2>
          <p className="nr-section-sub">
            Measurement considerations that should temper how you read specific results.
          </p>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {cautions.map((c, i) => (
          <div key={i} className="nr-card" style={{
            padding: '22px 26px',
            borderLeft: '3px solid var(--nr-caution)',
            background: 'var(--nr-caution-bg)',
          }}>
            <div className="nr-label" style={{ color: 'var(--nr-caution)', marginBottom: 6 }}>⚠ Caution</div>
            <p className="nr-body-lg" style={{ color: 'var(--nr-fg)', lineHeight: 1.55 }}>{c.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ══════════════════════════════════════════════════════════════════
// GOVERNANCE (ADMIN)
// ══════════════════════════════════════════════════════════════════

function GovernanceSection({ layerE, visibilityLedger }) {
  if (!layerE) return null;
  const ledger = visibilityLedger || layerE.visibility_ledger || [];

  return (
    <section id="sec-governance" className="nr-section nr-fade">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">Section 07 · Admin</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>Governance &amp; Audit</h2>
          <p className="nr-section-sub">
            Complete audit trail of QC decisions, validity signals, and visibility rulings applied
            to this report by the scoring and policy engines.
          </p>
        </div>
      </div>

      <div className="nr-grid-3" style={{ marginBottom: 24 }}>
        <GovKV label="Validity State" value={formatValidity(layerE.validity_state)} />
        <GovKV label="QC Flags" value={layerE.qc_flag_count ?? 0} />
        <GovKV label="Release Decision" value={layerE.release_decision || 'auto_release'} />
        <GovKV label="Scoring Version" value={layerE.scoring_version} mono />
        <GovKV label="Policy Version" value={layerE.reporting_policy_version} mono />
        <GovKV label="Human Review" value={layerE.human_review_required ? 'Required' : 'Not Required'} />
      </div>

      {Array.isArray(layerE.review_triggers) && layerE.review_triggers.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div className="nr-label" style={{ marginBottom: 10 }}>Triggers Fired</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {layerE.review_triggers.map((t, i) => (
              <span key={i} className="nr-chip nr-chip-caution">{t}</span>
            ))}
          </div>
        </div>
      )}

      {ledger.length > 0 && (
        <div className="nr-card" style={{ overflow: 'hidden' }}>
          <table className="nr-table">
            <thead>
              <tr>
                <th>Dimension</th>
                <th>Decision</th>
                <th>Salience</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((r, i) => (
                <tr key={i}>
                  <td className="nr-mono" style={{ fontSize: 12 }}>{r.dimension_id}</td>
                  <td>
                    <span className={`nr-chip ${r.decision === 'VISIBLE' ? 'nr-chip-high' : r.decision === 'HIDDEN' ? 'nr-chip-low' : 'nr-chip-caution'}`}>
                      {r.decision}
                    </span>
                  </td>
                  <td className="nr-mono" style={{ fontSize: 12 }}>{r.salience_rank ?? '—'}</td>
                  <td style={{ fontSize: 13 }}>{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function GovKV({ label, value, mono }) {
  return (
    <div className="nr-card-quiet" style={{ padding: 18 }}>
      <div className="nr-label">{label}</div>
      <div style={{
        marginTop: 6,
        fontSize: 17,
        fontWeight: 500,
        color: 'var(--nr-fg)',
        fontFamily: mono ? 'var(--nr-font-mono)' : 'var(--nr-font-body)',
      }}>
        {value}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// FACET DRILLDOWN (ADMIN — full layer_d table)
// ══════════════════════════════════════════════════════════════════

function FacetSection({ layerD, dimensions }) {
  const details = layerD?.facet_details ?? [];
  if (details.length === 0) return null;

  return (
    <section id="sec-facets" className="nr-section nr-fade">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">Section 08 · Admin</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>Facet Drilldown</h2>
          <p className="nr-section-sub">
            Sub-dimension facet scores — the building blocks of each dimension's composite.
          </p>
        </div>
      </div>

      <div className="nr-card" style={{ overflow: 'hidden' }}>
        <table className="nr-table">
          <thead>
            <tr>
              <th>Dimension</th>
              <th>Name</th>
              <th>Items</th>
              <th>MV</th>
              <th>RQ</th>
              <th>Facets</th>
            </tr>
          </thead>
          <tbody>
            {details.map((row) => {
              const dim = dimensions.find((d) => d.dimension_id === row.dimension_id);
              return (
                <tr key={row.dimension_id}>
                  <td className="nr-mono" style={{ fontSize: 12 }}>{row.dimension_id}</td>
                  <td style={{ fontWeight: 500 }}>{dim?.name || '—'}</td>
                  <td className="nr-mono">{row.item_count}</td>
                  <td><span className="nr-chip">{row.mv_flag}</span></td>
                  <td><span className="nr-chip">{row.rq_level}</span></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {Object.entries(row.facets || {}).map(([fid, fval]) => (
                        <span key={fid} className="nr-chip nr-chip-brand">
                          {fid.split('-').pop()}: {typeof fval === 'number' ? fval.toFixed(2) : fval}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ══════════════════════════════════════════════════════════════════
// DISCLAIMERS
// ══════════════════════════════════════════════════════════════════

function DisclaimersSection({ disclaimers }) {
  if (!disclaimers?.length) return null;
  return (
    <section id="sec-disclaimers" className="nr-section nr-fade">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">Appendix</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>Disclaimers &amp; Limits</h2>
        </div>
      </div>
      <div className="nr-card-quiet" style={{ padding: 28 }}>
        <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {disclaimers.map((d, i) => (
            <li key={i} className="nr-body" style={{ color: 'var(--nr-fg-2)' }}>{d}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ══════════════════════════════════════════════════════════════════
// FOOTER
// ══════════════════════════════════════════════════════════════════

function ReportFooter({ report, layerA }) {
  return (
    <footer style={{
      paddingTop: 32,
      marginTop: 24,
      borderTop: '1px solid var(--nr-border)',
      display: 'flex',
      flexWrap: 'wrap',
      gap: 16,
      justifyContent: 'space-between',
      fontSize: 11,
      color: 'var(--nr-fg-muted)',
      fontFamily: 'var(--nr-font-mono)',
      letterSpacing: '0.05em',
    }}>
      <div>Nexus Intelligence Platform · Report {report?.id?.slice(0, 8)}</div>
      <div>Scoring {layerA?.scoring_version} · Policy {layerA?.reporting_policy_version}</div>
      <div>{formatDate(report?.generated_at)} · Release {report?.release_decision}</div>
    </footer>
  );
}

// ══════════════════════════════════════════════════════════════════
// ICONS
// ══════════════════════════════════════════════════════════════════

function DownloadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M8 1v10m0 0 3-3m-3 3-3-3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2 13v1a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-1" strokeLinecap="round" />
    </svg>
  );
}

// ══════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════

export default function ReportViewer() {
  const { sessionId, audience } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDimId, setSelectedDimId] = useState(null);
  const [activeSection, setActiveSection] = useState('sec-summary');

  const isAdmin = audience === 'admin';
  const dimensions = report?.layer_b?.dimensions ?? [];
  const narrativeBlocks = report?.narrative_blocks ?? [];
  const visibleDims = dimensions.filter((d) => d.output_state !== 'HIDDEN');

  // Fetch report
  useEffect(() => {
    if (!sessionId || !audience) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    setReport(null);
    setSelectedDimId(null);

    api.get(`/reports/session/${sessionId}/audience/${audience}`)
      .then((res) => { if (!cancelled) setReport(res.data); })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.detail || err.message || 'Failed to load report.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [sessionId, audience]);

  // Auto-select top salience dimension once data loads
  useEffect(() => {
    if (!selectedDimId && visibleDims.length > 0) {
      const top = [...visibleDims].sort((a, b) => (a.salience_rank || 99) - (b.salience_rank || 99))[0];
      if (top) setSelectedDimId(top.dimension_id);
    }
  }, [visibleDims, selectedDimId]);

  // Scroll-spy for nav rail
  useEffect(() => {
    const ids = ['sec-summary', 'sec-dimensions', 'sec-strengths', 'sec-growth', 'sec-domains', 'sec-cautions'];
    if (isAdmin) ids.push('sec-governance', 'sec-facets');
    ids.push('sec-disclaimers');

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { rootMargin: '-30% 0px -60% 0px' }
    );

    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [isAdmin, report]);

  // Derived data
  const compositeScore = useMemo(() => {
    if (visibleDims.length === 0) return 0;
    return visibleDims.reduce((s, d) => s + (d.standardized_score || 0), 0) / visibleDims.length;
  }, [visibleDims]);

  const counts = useMemo(() => {
    let strong = 0, moderate = 0, low = 0;
    visibleDims.forEach((d) => {
      const s = d.standardized_score || 0;
      if (s >= 65) strong++;
      else if (s >= 40) moderate++;
      else low++;
    });
    return { strong, moderate, low, total: visibleDims.length };
  }, [visibleDims]);

  const clusterInsight = useMemo(() => {
    if (visibleDims.length === 0) return null;
    const byDomain = new Map();
    visibleDims.forEach((d) => {
      const k = d.domain_id;
      if (!byDomain.has(k)) byDomain.set(k, { total: 0, count: 0, label: d.domain_label });
      const e = byDomain.get(k);
      e.total += d.standardized_score || 0;
      e.count += 1;
    });
    const avgs = Array.from(byDomain.entries()).map(([id, e]) => ({
      id, label: e.label, avg: e.total / e.count,
    }));
    const weakest = avgs.reduce((a, b) => (a.avg < b.avg ? a : b));
    const strongest = avgs.reduce((a, b) => (a.avg > b.avg ? a : b));
    return `Your profile anchors on ${strongest.label.toLowerCase()} (average ${Math.round(strongest.avg)}), with focused development opportunity in ${weakest.label.toLowerCase()} (average ${Math.round(weakest.avg)}).`;
  }, [visibleDims]);

  const summaryBlock = narrativeBlocks.find((n) => n.type === 'summary');

  const selectedDim = selectedDimId
    ? dimensions.find((d) => d.dimension_id === selectedDimId)
    : null;

  const selectedNarrative = selectedDimId
    ? narrativeBlocks.find((n) => (n.source_scores || []).includes(selectedDimId))
    : null;

  const selectedFacet = selectedDimId && report?.layer_d
    ? report.layer_d.facet_details?.find((f) => f.dimension_id === selectedDimId)
    : null;

  // Handlers
  const handleAudienceChange = useCallback((newAud) => {
    if (newAud !== audience) navigate(`/reports/${sessionId}/${newAud}`);
  }, [audience, sessionId, navigate]);

  const [pdfDomains, setPdfDomains] = useState([]);

  useEffect(() => {
    if (!report?.id) return;
    api.get(`/reports/${report.id}/pdf/domains`)
      .then(r => setPdfDomains(r.data?.domains || []))
      .catch(() => {});
  }, [report?.id]);

  const handleDownloadPdf = useCallback(async (domain) => {
    if (!report?.id) return;
    try {
      const qs = domain ? `?domain=${domain}` : '';
      const res = await api.get(`/reports/${report.id}/pdf${qs}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      const domSlug = domain ? `-${domain}` : '';
      link.download = `nexus-report-${audience}${domSlug}-${sessionId.slice(0, 8)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      // silent
    }
  }, [report?.id, audience, sessionId]);

  const handleJump = useCallback((id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // Render states
  if (loading) {
    return (
      <div className="nexus-report">
        <div className="nr-loading">
          <div className="nr-spinner" />
          <div className="nr-label">Preparing your report</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="nexus-report">
        <div className="nr-error">
          <div className="nr-label" style={{ marginBottom: 8 }}>Error</div>
          <div style={{ fontSize: 15, marginBottom: 16 }}>{error}</div>
          <button className="nr-btn nr-btn-secondary" onClick={() => navigate('/reports')}>
            ← Back to Reports
          </button>
        </div>
      </div>
    );
  }

  if (!report) return null;

  if (!loading && !error && report && audience === 'admin') {
    return <CinematicAdminReport report={report} />;
  }

  const navSections = [
    { id: 'sec-summary', label: 'Summary' },
    { id: 'sec-dimensions', label: 'Dimensions' },
    { id: 'sec-strengths', label: 'Strengths' },
    { id: 'sec-growth', label: 'Growth' },
    { id: 'sec-domains', label: 'Domains' },
    ...(narrativeBlocks.some((n) => n.type === 'caution') ? [{ id: 'sec-cautions', label: 'Cautions' }] : []),
    ...(isAdmin && report.layer_e ? [{ id: 'sec-governance', label: 'Governance' }] : []),
    ...(isAdmin && report.layer_d ? [{ id: 'sec-facets', label: 'Facets' }] : []),
    { id: 'sec-disclaimers', label: 'Disclaimers' },
  ];

  return (
    <div className="nexus-report">
      <TopBar
        audience={audience}
        onAudienceChange={handleAudienceChange}
        onBack={() => navigate('/reports')}
        onDownloadPdf={handleDownloadPdf}
        isAdmin={isAdmin}
        sessionId={sessionId}
        pdfDomains={pdfDomains}
      />

      <div className="nr-container">
        <div style={{ paddingTop: 32 }}>
          <Hero
            layerA={report.layer_a}
            report={report}
            compositeScore={compositeScore}
            counts={counts}
            user={user}
          />
        </div>

        <div className="nr-layout">
          <NavRail sections={navSections} activeId={activeSection} onJump={handleJump} />

          <main>
            <ExecutiveSummary summary={summaryBlock} clusterInsight={clusterInsight} />

            <DimensionGrid
              dimensions={visibleDims}
              salienceScores={report.salience_scores}
              selectedId={selectedDimId}
              onSelect={setSelectedDimId}
            />

            {selectedDim && (
              <div style={{ marginBottom: 64 }}>
                <DimensionDrilldown
                  dimension={selectedDim}
                  narrative={selectedNarrative}
                  isAdmin={isAdmin}
                  facetDetail={selectedFacet}
                />
              </div>
            )}

            <StrengthsSection narrativeBlocks={narrativeBlocks} dimensions={dimensions} />
            <GrowthSection narrativeBlocks={narrativeBlocks} dimensions={dimensions} />
            <DomainBreakdown layerC={report.layer_c} dimensions={dimensions} />
            <CautionsSection narrativeBlocks={narrativeBlocks} />

            {isAdmin && (
              <>
                <GovernanceSection
                  layerE={report.layer_e}
                  visibilityLedger={report.visibility_ledger}
                />
                <FacetSection layerD={report.layer_d} dimensions={dimensions} />
              </>
            )}

            <DisclaimersSection disclaimers={report.disclaimers} />
            <ReportFooter report={report} layerA={report.layer_a} />
          </main>
        </div>
      </div>
    </div>
  );
}
