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

import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { glossaryLabel, snakeToCamel } from '@/i18n/enumLabel';
import api, { translateError } from '@/lib/http';
import { useAuth } from '@/hooks/useAuth';
import { allowedAudiencesForRole, defaultAudienceForRole } from '@/lib/reportAudience';
import { getPdfDomains, downloadReportPdf } from '@/api/reports';
import { toast } from '@/store/toastStore';
import { normalizeLanguage } from '@/api/userPreferences';
import { isInterpretationRestricted, isHeldForReview, canReviewReports } from '@/lib/reportRelease';
import { reviewTargetsForSession } from '@/api/reportReview';

import './report-theme.css';
import CinematicAdminReport from './admin/CinematicAdminReport';
import AudienceSwitcher from './AudienceSwitcher';
import { isMeasuredDimension, normalizedOutputState, scoreValue } from './dimensionVisibility';
import { localizedDimName, localizedDimDesc, localizedDomainLabel } from './admin/util';
import { buildQualityRows } from './reportQuality';
import ReportReviewActions from './ReportReviewActions';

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
  if (band === 'high')     return { c: 'var(--nr-high)',     bg: 'var(--nr-high-bg)',     bandKey: 'strong' };
  if (band === 'moderate') return { c: 'var(--nr-moderate)', bg: 'var(--nr-moderate-bg)', bandKey: 'moderate' };
  if (band === 'low')      return { c: 'var(--nr-low)',      bg: 'var(--nr-low-bg)',      bandKey: 'developing' };
  return { c: 'var(--nr-fg-mute2)', bg: 'var(--nr-bg-sunken)', bandKey: 'unknown' };
}

function bandChipClass(band) {
  const b = (band ?? '').toUpperCase();
  if (b === 'HIGH')     return 'nr-chip nr-chip-high nr-chip-dot';
  if (b === 'MODERATE') return 'nr-chip nr-chip-mod nr-chip-dot';
  return 'nr-chip nr-chip-low nr-chip-dot';
}

function formatDate(iso, lang) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString(
      lang && String(lang).startsWith('ar') ? 'ar' : 'en-US',
      { year: 'numeric', month: 'short', day: 'numeric' },
    );
  } catch { return iso; }
}

function formatValidity(state, unknownLabel = 'UNKNOWN', t) {
  if (!state) return unknownLabel;
  return t ? glossaryLabel(t, 'validityState', state) : state.replace(/_/g, ' ');
}


function releaseRestrictionNotice(report, t) {
  // The backend still composes this in English; fall back to our own copy so
  // Arabic readers get Arabic. A future localized payload wins if it appears.
  return t('viewer.restrictionNotice', {
    defaultValue: report?.restriction_notice
      || report?.layer_a?.restriction_notice
      || report?.layer_e?.restriction_notice
      || '',
  });
}

// ══════════════════════════════════════════════════════════════════
// ANIMATED COUNTER
// ══════════════════════════════════════════════════════════════════

export function Counter({ value, duration = 900, decimals = 0 }) {
  const [cur, setCur] = useState(0);
  useEffect(() => {
    if (value == null) return;
    const start = performance.now();
    const from = 0;
    const to = Number(value);
    let frame;
    function tick(now) {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setCur(from + (to - from) * eased);
      if (p < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return <>{cur.toFixed(decimals)}</>;
}

// ══════════════════════════════════════════════════════════════════
// TOP BAR
// ══════════════════════════════════════════════════════════════════

// `audiences` = the audiences this user may open; the switcher shows only those.
function TopBar({ audience, onAudienceChange, onBack, onDownloadPdf, audiences, sessionId, pdfDomains }) {
  const { t } = useTranslation(['reports', 'glossary']);
  const [showPdfMenu, setShowPdfMenu] = useState(false);
  const pdfMenuRef = useRef(null);

  // Keyboard and touch users can't trigger mouseleave: close on Escape or outside click
  useEffect(() => {
    if (!showPdfMenu) return;
    const onKey = (e) => { if (e.key === 'Escape') setShowPdfMenu(false); };
    const onDown = (e) => { if (pdfMenuRef.current && !pdfMenuRef.current.contains(e.target)) setShowPdfMenu(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [showPdfMenu]);

  return (
    <header className="nr-topbar">
      <div className="nr-topbar-brand">
        <button className="nr-btn nr-btn-ghost" onClick={onBack} style={{ padding: '8px 12px' }}>
          {t('viewer.topbar.back')}
        </button>
        <div className="nr-divider-v" />
        <div className="nr-topbar-mark">N</div>
        <div>
          <div className="nr-topbar-title">{t('viewer.topbar.title')}</div>
          <div className="nr-topbar-sub">{t('viewer.topbar.subtitle', { sessionId: sessionId?.slice(0, 8) })}</div>
        </div>
      </div>

      <div className="nr-topbar-actions">
        <AudienceSwitcher audience={audience} audiences={audiences} onChange={onAudienceChange} />
        {/* minWidth:0 so this flex item can shrink; min-width:auto made it
            the one element in the topbar chain that refused to, so it pushed
            out of the row instead of wrapping. */}
        {onDownloadPdf && <div ref={pdfMenuRef} style={{ position: 'relative', minWidth: 0 }}>
          <button
            className="nr-btn nr-btn-primary"
            onClick={() => pdfDomains?.length ? setShowPdfMenu(!showPdfMenu) : onDownloadPdf()}
            {...(pdfDomains?.length ? { 'aria-haspopup': 'menu', 'aria-expanded': showPdfMenu } : {})}
          >
            <DownloadIcon /> {t('viewer.topbar.downloadPdf')} {pdfDomains?.length ? '▾' : ''}
          </button>
          {showPdfMenu && pdfDomains?.length > 0 && (
            <div className="nr-pdf-menu" role="menu" onMouseLeave={() => setShowPdfMenu(false)}>
              <button role="menuitem" className="nr-pdf-menu-item nr-pdf-menu-full" onClick={() => { onDownloadPdf(); setShowPdfMenu(false); }}>
                {t('viewer.topbar.fullReport')}
              </button>
              <div className="nr-pdf-menu-divider" />
              <div className="nr-pdf-menu-label">{t('viewer.topbar.perDomain')}</div>
              {pdfDomains.map(d => (
                <button role="menuitem" key={d.id} className="nr-pdf-menu-item" onClick={() => { onDownloadPdf(d.id); setShowPdfMenu(false); }}>
                  <span className="nr-pdf-menu-code">{d.id}</span> {d.label}
                </button>
              ))}
            </div>
          )}
        </div>}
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

function Hero({ layerA, report, compositeScore, counts, user, restricted, dimensions, hideComposite = false, audience }) {
  const { t, i18n } = useTranslation(['reports', 'glossary']);
  const withheldCount = Math.max(0, dimensions.length - counts.total);
  return (
    <section className="nr-hero nr-fade">
      {/* Four named areas (intro / aside / meta / stats) so report-theme.css can
          lay them out from the hero's own width, not the viewport's: the app
          sidebar and nav rail make viewport breakpoints unreliable here. */}
      <div className="nr-hero-grid">
        <div className="nr-hero-intro">
          <div className="nr-eyebrow">
            {layerA?.purpose ? glossaryLabel(t, 'useCase', layerA.purpose) : t('viewer.hero.fallbackPurpose')} · {formatValidity(layerA?.validity_state, t('viewer.validity.unknown'), t)}
          </div>
          <h1 className="nr-display nr-hero-title">
            {layerA?.title ? layerA.title.split('—')[0].trim() : t('viewer.hero.fallbackTitle')}
            <br />
            <span className="nr-gradient-text">
              {hideComposite && audience
                // Candidates: name the audience they asked for, never the row served
                ? t(`admin.list.audienceOptions.${audience}.label`, { defaultValue: t('viewer.hero.fallbackTitleSuffix') })
                : layerA?.title?.includes('—')
                // The backend appends the audience ("… — Admin"); reuse the
                // audience labels the report list already ships.
                ? t(`admin.list.audienceOptions.${layerA.title.split('—')[1].trim().toLowerCase()}.label`,
                    { defaultValue: layerA.title.split('—')[1].trim() })
                : t('viewer.hero.fallbackTitleSuffix')}
            </span>
          </h1>
        </div>

        <dl className="nr-hero-meta">
          <KV label={t('viewer.hero.kv.subject')} value={report?.subject_name || user?.full_name || t('viewer.hero.kv.subjectFallback')} />
          <KV label={t('viewer.hero.kv.generated')} value={formatDate(report?.generated_at, i18n.language)} />
          <KV label={t('viewer.hero.kv.session')} value={report?.session_id?.slice(0, 8) + '…'} mono />
          <KV label={t('viewer.hero.kv.scoring')} value={layerA?.scoring_version || '1.0.0'} mono />
          <KV label={t('viewer.hero.kv.policy')} value={layerA?.reporting_policy_version || 'rp_v1.0'} mono />
        </dl>

        <div className="nr-hero-stats">
          {restricted ? (
            <>
              <MiniStat num={dimensions.length} label={t('viewer.restricted.assessed')} color="var(--nr-primary-dark)" />
              <MiniStat num={counts.total} label={t('viewer.restricted.reportable')} color="var(--nr-high)" />
              <MiniStat num={withheldCount} label={t('viewer.restricted.withheld')} color="var(--nr-caution)" />
            </>
          ) : (
            <>
              <MiniStat num={counts.strong} label={t('viewer.hero.stats.strong')} color="var(--nr-high)" />
              <MiniStat num={counts.moderate} label={t('viewer.hero.stats.moderate')} color="var(--nr-moderate)" />
              <MiniStat num={counts.low} label={t('viewer.hero.stats.developing')} color="var(--nr-low)" />
              <MiniStat num={counts.total} label={t('viewer.hero.stats.totalDims')} color="var(--nr-primary-dark)" />
            </>
          )}
        </div>

        {restricted ? (
          <div className="nr-hero-aside nr-restricted-hero-status" role="status">
            <div className="nr-label" style={{ color: 'var(--nr-caution)' }}>{t('viewer.restricted.badge')}</div>
            <div className="nr-restricted-hero-title">{t('viewer.restricted.humanReview')}</div>
            <div className="nr-body" style={{ marginTop: 10 }}>{t('viewer.restricted.rawOnly')}</div>
            <div className="nr-rule" />
            <div className="nr-label">{t('viewer.restricted.releaseDecision')}</div>
            <div className="nr-mono nr-restricted-decision">{glossaryLabel(t, 'releaseDecision', report?.release_decision || layerA?.release_decision)}</div>
          </div>
        ) : hideComposite ? null : (
          // PRD Key Decision #4: no single overall score for candidates
          <div className="nr-hero-aside nr-hero-score">
            <div className="nr-label">{t('viewer.hero.composite')}</div>
            <ScoreRing value={compositeScore} />
            <div className="nr-label" style={{ textAlign: 'center', color: 'var(--nr-fg-muted)' }}>
              {t('viewer.hero.weighted', { count: counts.total })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// Rendered inside the hero's <dl>; sizing and wrapping live in report-theme.css
// (.nr-hero-kv) so the grid, not inline styles, decides each card's width.
function KV({ label, value, mono }) {
  return (
    <div className={`nr-hero-kv${mono ? ' is-mono' : ''}`}>
      <dt className="nr-label">{label}</dt>
      <dd className="nr-hero-kv-value">{value || '—'}</dd>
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
  const { t } = useTranslation(['reports', 'glossary']);
  if (!summary && !clusterInsight) return null;
  return (
    <section id="sec-summary" className="nr-section nr-fade nr-delay-1">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">{t('viewer.sections.summary.eyebrow')}</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>{t('viewer.sections.summary.title')}</h2>
          <p className="nr-section-sub">
            {t('viewer.sections.summary.subtitle')}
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
          <div className="nr-label" style={{ marginBottom: 14 }}>{t('viewer.sections.summary.narrativeLabel')}</div>
          <p className="nr-body-lg" style={{ color: 'var(--nr-fg)' }}>
            {summary.text}
          </p>
        </div>
      )}
    </section>
  );
}

function ReleaseRestrictionNotice({ report, dimensions }) {
  const { t } = useTranslation(['reports', 'glossary']);
  if (!isInterpretationRestricted(report)) return null;
  const reasonCodes = report?.review_reason_codes || report?.layer_a?.review_reason_codes || report?.layer_e?.review_reason_codes || [];
  const triggers = report?.triggers_fired || report?.layer_a?.triggers_fired || report?.layer_e?.triggers_fired || [];
  const codes = Array.from(new Set([...reasonCodes, ...triggers]));
  const qualityRows = buildQualityRows(report, dimensions);

  return (
    <section id="sec-release-restriction" className="nr-section nr-fade nr-delay-1">
      <div className="nr-card" style={{
        padding: '28px 32px',
        borderLeft: '3px solid var(--nr-caution)',
        background: 'var(--nr-caution-bg)',
      }}>
        <div className="nr-label" style={{ color: 'var(--nr-caution)', marginBottom: 10 }}>
          {t('viewer.restricted.noticeLabel')}
        </div>
        <p className="nr-body-lg" style={{ color: 'var(--nr-fg)', lineHeight: 1.55 }}>
          {releaseRestrictionNotice(report, t)}
        </p>
        {codes.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
            {codes.map((code) => (
              <span key={code} className="nr-chip nr-chip-caution">{glossaryLabel(t, 'reportFlag', code)}</span>
            ))}
          </div>
        )}
        <div className="nr-quality-wrap">
          <div className="nr-label" style={{ marginBottom: 10 }}>{t('viewer.restricted.qualityTitle')}</div>
          <div className="nr-table-scroll">
            <table className="nr-table nr-quality-table">
              <thead>
                <tr>
                  <th>{t('viewer.restricted.table.metric')}</th>
                  <th>{t('viewer.restricted.table.observed')}</th>
                  <th>{t('viewer.restricted.table.required')}</th>
                  <th>{t('viewer.restricted.table.status')}</th>
                </tr>
              </thead>
              <tbody>
                {qualityRows.map((row) => (
                  <tr key={row.metric}>
                    <td>{t(`viewer.restricted.metrics.${row.metric}`)}</td>
                    <td className="nr-mono">{Math.round(row.value)}%</td>
                    <td className="nr-mono">{Math.round(row.threshold)}%+</td>
                    <td>
                      <span className={`nr-chip ${row.passed ? 'nr-chip-high' : 'nr-chip-caution'}`}>
                        {row.passed ? t('viewer.restricted.pass') : t('viewer.restricted.fail')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}

// ══════════════════════════════════════════════════════════════════
// DIMENSION GRID (the centerpiece)
// ══════════════════════════════════════════════════════════════════

function DimensionGrid({ dimensions, salienceScores, selectedId, onSelect, restricted = false, withheldCount = 0 }) {
  const { t } = useTranslation(['reports', 'glossary']);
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
          <div className="nr-eyebrow">
            {restricted ? t('viewer.restricted.grid.eyebrow') : t('viewer.sections.dimensions.eyebrow')}
          </div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>
            {restricted ? t('viewer.restricted.grid.title') : t('viewer.sections.dimensions.title')}
          </h2>
          <p className="nr-section-sub">
            {restricted
              ? t('viewer.restricted.grid.subtitle', { dimensions: dimensions.length, domains: byDomain.size })
              : t('viewer.sections.dimensions.subtitle', { dimensions: dimensions.length, domains: byDomain.size })}
          </p>
          {/* PRD §8.11: say that withheld dimensions exist instead of silently
              dropping them. */}
          {!restricted && withheldCount > 0 && (
            <p className="nr-section-sub" data-testid="withheld-note">
              {t('viewer.sections.dimensions.withheldNote', { count: withheldCount })}
            </p>
          )}
        </div>
        {restricted ? <RestrictedLegend /> : <Legend />}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        {Array.from(byDomain.entries()).map(([domainId, dims]) => {
          const domainLabel = localizedDomainLabel(domainId, t);
          const avg = dims.reduce((s, d) => s + Number(d.standardized_score), 0) / dims.length;
          return (
            <div key={domainId}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
                  <div className="nr-label" style={{ color: 'var(--nr-primary)' }}>{domainId}</div>
                  <h3 className="nr-display nr-display-sm">{domainLabel}</h3>
                </div>
                {!restricted && (
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                    <span className="nr-label">{t('viewer.sections.dimensions.domainAverage')}</span>
                    <span className="nr-mono" style={{ fontSize: 18, fontWeight: 600, color: 'var(--nr-fg)' }}>
                      {Math.round(avg)}
                    </span>
                  </div>
                )}
              </div>
              <div className="nr-grid-6">
                {dims.map((d) => (
                  <DimensionCell
                    key={d.dimension_id}
                    d={d}
                    salience={salienceScores?.[d.dimension_id]}
                    selected={selectedId === d.dimension_id}
                    onSelect={onSelect}
                    restricted={restricted}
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

function DimensionCell({ d, salience, selected, onSelect, restricted }) {
  const { t } = useTranslation(['reports', 'glossary']);
  const isMeasured = isMeasuredDimension(d);
  const score = isMeasured ? Number(d.standardized_score) : null;
  const band = bandCSSVar(score);
  const isCaution = d.output_state === 'VISIBLE_WITH_CAUTION' || d.caution;
  const isDowngraded = d.output_state === 'DOWNGRADED' || d.downgraded;
  const isHidden = d.output_state === 'HIDDEN';
  const outputState = normalizedOutputState(d) || 'NOT_GENERATED';
  const outputLabel = t(`viewer.restricted.outputStates.${outputState}`, {
    defaultValue: outputState.replace(/_/g, ' ').toLowerCase(),
  });

  if (restricted) {
    const showObservedScore = isMeasured && !isDowngraded;
    return (
      <div className={`nr-cell nr-cell-audit ${isMeasured ? 'is-reportable' : 'is-withheld'}`}>
        <div className="nr-cell-head">
          <span className="nr-cell-id">{d.dimension_id}</span>
          <span className={`nr-chip ${isMeasured ? 'nr-chip-high' : 'nr-chip-caution'}`}>{outputLabel}</span>
        </div>
        <div className="nr-cell-name">{localizedDimName(d, t)}</div>
        <div className="nr-cell-foot">
          <span className="nr-cell-score">{showObservedScore ? Math.round(score) : '—'}</span>
          <span className="nr-label">
            {showObservedScore ? t('viewer.restricted.observedScore') : t('viewer.restricted.scoreWithheld')}
          </span>
        </div>
        <div className="nr-audit-meta">
          <span>{t('viewer.restricted.confidence')}: {d.confidence_band ? glossaryLabel(t, 'confidence', d.confidence_band) : '—'}</span>
          <span>{t('viewer.restricted.items')}: {d.item_count ?? '—'}</span>
        </div>
      </div>
    );
  }

  if (!isMeasured) {
    const label = isHidden ? t('viewer.cell.hidden') : (d.label || t('viewer.cell.notReliable'));
    return (
      <div className="nr-cell" style={{ '--cell-c': 'var(--nr-fg-mute2)', opacity: 0.5, cursor: 'default' }}>
        <div className="nr-cell-head">
          <span className="nr-cell-id">{d.dimension_id}</span>
        </div>
        <div className="nr-cell-name" style={{ color: 'var(--nr-fg-muted)' }}>{localizedDimName(d, t)}</div>
        <div className="nr-cell-foot">
          <span className="nr-label">{label}</span>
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
      <div className="nr-cell-name">{localizedDimName(d, t)}</div>
      <div className="nr-cell-foot">
        <span className="nr-cell-score">
          {isDowngraded ? '—' : Math.round(score)}
        </span>
        <span className="nr-label" style={{ color: band.c }}>
          {isDowngraded ? t('viewer.bands.caution') : t(`viewer.bands.${band.bandKey}`)}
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
  const { t } = useTranslation(['reports', 'glossary']);
  return (
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
      <span className="nr-chip nr-chip-high nr-chip-dot">{t('viewer.legend.strong')}</span>
      <span className="nr-chip nr-chip-mod nr-chip-dot">{t('viewer.legend.moderate')}</span>
      <span className="nr-chip nr-chip-low nr-chip-dot">{t('viewer.legend.developing')}</span>
    </div>
  );
}

function RestrictedLegend() {
  const { t } = useTranslation(['reports', 'glossary']);
  return (
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
      <span className="nr-chip nr-chip-high">{t('viewer.restricted.legend.reportable')}</span>
      <span className="nr-chip nr-chip-caution">{t('viewer.restricted.legend.withheld')}</span>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// DIMENSION DRILLDOWN
// ══════════════════════════════════════════════════════════════════

function DimensionDrilldown({ dimension, narrative, isAdmin, facetDetail }) {
  const { t } = useTranslation(['reports', 'glossary']);
  if (!dimension) return null;

  const score = dimension.standardized_score ?? 0;
  const band = bandCSSVar(score);
  const bandLabel = t(`viewer.bands.${band.bandKey}`);

  return (
    <div id="sec-drill" className="nr-drill" style={{ '--drill-c': band.c }}>
      <div className="nr-drill-head">
        <div>
          <div className="nr-label" style={{ color: band.c }}>{dimension.dimension_id} · {localizedDomainLabel(dimension.domain_id, t)}</div>
          <h3 className="nr-display nr-display-md" style={{ marginTop: 6 }}>
            {localizedDimName(dimension, t)}
          </h3>
          <p className="nr-body" style={{ marginTop: 8, maxWidth: 640 }}>
            {localizedDimDesc(dimension, t) || t('viewer.drilldown.fallbackDescription')}
          </p>
          <div className="nr-drill-meta">
            <span className={bandChipClass(dimension.confidence_band)}>
              {t('viewer.drilldown.confLabel', { value: dimension.confidence_band ? glossaryLabel(t, 'confidence', dimension.confidence_band) : t('viewer.drilldown.confUnknown') })}
            </span>
            <span className="nr-chip">{t('viewer.drilldown.rqLabel', { value: dimension.rq_level || t('viewer.drilldown.rqDefault') })}</span>
            <span className="nr-chip">{t('viewer.drilldown.mvLabel', { value: dimension.mv_flag || t('viewer.drilldown.mvDefault') })}</span>
            {dimension.output_state && (
              <span className="nr-chip nr-chip-brand">{glossaryLabel(t, 'outputState', dimension.output_state)}</span>
            )}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="nr-display" style={{ fontSize: 78, lineHeight: 0.9, color: band.c }}>
            <Counter value={Math.round(score)} />
          </div>
          <div className="nr-label" style={{ marginTop: 4 }}>{t('viewer.drilldown.perHundred', { label: bandLabel })}</div>
        </div>
      </div>

      <div className="nr-drill-grid">
        <div className="nr-drill-kpi">
          <div className="nr-drill-kpi-val">{dimension.score_band || '—'}</div>
          <div className="nr-drill-kpi-lbl">{t('viewer.drilldown.kpi.scoreBand')}</div>
        </div>
        <div className="nr-drill-kpi">
          <div className="nr-drill-kpi-val">{dimension.item_count ?? '—'}</div>
          <div className="nr-drill-kpi-lbl">{t('viewer.drilldown.kpi.itemsObserved')}</div>
        </div>
        <div className="nr-drill-kpi">
          <div className="nr-drill-kpi-val">
            {dimension.standard_error != null ? dimension.standard_error.toFixed(2) : '—'}
          </div>
          <div className="nr-drill-kpi-lbl">{t('viewer.drilldown.kpi.standardError')}</div>
        </div>
        <div className="nr-drill-kpi">
          <div className="nr-drill-kpi-val">
            {isAdmin && dimension.raw_score != null ? dimension.raw_score.toFixed(2) : '—'}
          </div>
          <div className="nr-drill-kpi-lbl">{t('viewer.drilldown.kpi.rawScore')}</div>
        </div>
      </div>

      {narrative ? (
        <blockquote className="nr-drill-narr">
          “{narrative.text}”
        </blockquote>
      ) : (
        <p className="nr-body">
          {t('viewer.drilldown.fallbackNarrativePrefix')}
          <strong style={{ color: band.c }}>{bandLabel.toLowerCase()}</strong>
          {t('viewer.drilldown.fallbackNarrativeMid', { confidence: dimension.confidence_band ? glossaryLabel(t, 'confidence', dimension.confidence_band) : t('viewer.drilldown.confidenceFallback') })}
          {dimension.explanation && ' ' + dimension.explanation}
        </p>
      )}

      {isAdmin && facetDetail?.facets && Object.keys(facetDetail.facets).length > 0 && (
        <div style={{ marginTop: 24 }}>
          <div className="nr-label" style={{ marginBottom: 10 }}>{t('admin.viewer.drilldown.facetBreakdown')}</div>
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
  const { t } = useTranslation(['reports', 'glossary']);
  const strengths = narrativeBlocks.filter((n) => n.type === 'strength');
  if (strengths.length === 0) return null;

  return (
    <section id="sec-strengths" className="nr-section nr-fade nr-delay-3">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">{t('viewer.sections.strengths.eyebrow')}</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>{t('viewer.sections.strengths.title')}</h2>
          <p className="nr-section-sub">
            {t('viewer.sections.strengths.subtitle')}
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
  const { t } = useTranslation(['reports', 'glossary']);
  const growth = narrativeBlocks.filter((n) => n.type === 'growth_theme' || n.type === 'growth');
  if (growth.length === 0) return null;

  return (
    <section id="sec-growth" className="nr-section nr-fade nr-delay-3">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">{t('viewer.sections.growth.eyebrow')}</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>{t('viewer.sections.growth.title')}</h2>
          <p className="nr-section-sub">
            {t('viewer.sections.growth.subtitle')}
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
  const { t } = useTranslation(['reports', 'glossary']);
  const sourceDims = (block.source_scores || [])
    .map((id) => dimensions.find((d) => d.dimension_id === id))
    .filter(isMeasuredDimension);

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
            <span key={sd.dimension_id} className="nr-chip">{sd.dimension_id} · {localizedDimName(sd, t)}</span>
          ))}
        </div>
        <p className="nr-body-lg" style={{ color: 'var(--nr-fg)', lineHeight: 1.55 }}>
          {block.text}
        </p>
      </div>

      {scoreValue(sourceDims[0]) != null && (
        <div style={{ textAlign: 'right', minWidth: 80 }}>
          <div className="nr-display" style={{ fontSize: 44, color: accent, lineHeight: 0.9 }}>
            {Math.round(scoreValue(sourceDims[0]))}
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
  const { t } = useTranslation(['reports', 'glossary']);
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

  const displaySummaries = summaries.filter((dom) => (bySource.get(dom.domain_id) || []).length > 0);

  if (displaySummaries.length === 0) return null;

  return (
    <section id="sec-domains" className="nr-section nr-fade nr-delay-4">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">{t('viewer.sections.domains.eyebrow')}</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>{t('viewer.sections.domains.title')}</h2>
          <p className="nr-section-sub">
            {t('viewer.sections.domains.subtitle')}
          </p>
        </div>
      </div>

      <div className="nr-grid-3">
        {displaySummaries.map((dom) => {
          const dims = bySource.get(dom.domain_id) || [];
          const avg = dims.reduce((s, d) => s + Number(d.standardized_score), 0) / dims.length;
          const band = bandCSSVar(avg);
          return (
            <div key={dom.domain_id} className="nr-card" style={{ padding: 24 }}>
              <div className="nr-label" style={{ color: band.c }}>{dom.domain_id}</div>
              <h3 className="nr-display nr-display-sm" style={{ marginTop: 4, marginBottom: 12 }}>
                {localizedDomainLabel(dom.domain_id, t)}
              </h3>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 16 }}>
                <span className="nr-display" style={{ fontSize: 44, color: band.c, lineHeight: 0.9 }}>
                  {Math.round(avg)}
                </span>
                <span className="nr-label">{t(`viewer.bands.${band.bandKey}`)}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {dims.map((d) => {
                  const db = bandCSSVar(Number(d.standardized_score));
                  return (
                    <div key={d.dimension_id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="nr-mono" style={{ fontSize: 10, color: 'var(--nr-fg-muted)', minWidth: 56 }}>
                        {d.dimension_id}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--nr-fg-2)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {localizedDimName(d, t)}
                      </span>
                      <span className="nr-mono" style={{ fontSize: 12, fontWeight: 600, color: db.c, minWidth: 28, textAlign: 'right' }}>
                        {Math.round(Number(d.standardized_score))}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--nr-border-soft)', display: 'flex', justifyContent: 'space-between' }}>
                <span className="nr-label">{t('viewer.sections.domains.items')}</span>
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
  const { t } = useTranslation(['reports', 'glossary']);
  const cautions = narrativeBlocks.filter((n) => n.type === 'caution');
  if (cautions.length === 0) return null;

  return (
    <section id="sec-cautions" className="nr-section nr-fade">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">{t('viewer.sections.cautions.eyebrow')}</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>{t('viewer.sections.cautions.title')}</h2>
          <p className="nr-section-sub">
            {t('viewer.sections.cautions.subtitle')}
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
            <div className="nr-label" style={{ color: 'var(--nr-caution)', marginBottom: 6 }}>{t('viewer.sections.cautions.label')}</div>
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

// layer_e carries no validity_state; read the report's own so this section
// agrees with the header (BUG-25).
function GovernanceSection({ layerE, visibilityLedger, report }) {
  const { t } = useTranslation(['reports', 'glossary']);
  if (!layerE) return null;
  const ledger = visibilityLedger || layerE.visibility_ledger || [];
  const releaseDecision = layerE.release_decision || report?.release_decision || '';
  const explicitHumanReview = report?.human_review_required
    ?? report?.layer_a?.human_review_required
    ?? layerE.human_review_required;
  const humanReviewRequired = Boolean(explicitHumanReview)
    || String(releaseDecision).toUpperCase().includes('REVIEW')
    || String(releaseDecision).toUpperCase().includes('HOLD');
  const reviewTriggers = layerE.review_triggers || layerE.triggers_fired || report?.triggers_fired || [];

  return (
    <section id="sec-governance" className="nr-section nr-fade">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">{t('admin.viewer.governance.eyebrow')}</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>{t('admin.viewer.governance.title')}</h2>
          <p className="nr-section-sub">
            {t('admin.viewer.governance.subtitle')}
          </p>
        </div>
      </div>

      <div className="nr-grid-3" style={{ marginBottom: 24 }}>
        <GovKV label={t('admin.viewer.governance.kv.validityState')} value={formatValidity(layerE.validity_state ?? report?.validity_state ?? report?.layer_a?.validity_state, t('viewer.validity.unknown'), t)} />
        <GovKV label={t('admin.viewer.governance.kv.qcFlags')} value={layerE.qc_flag_count ?? 0} />
        <GovKV label={t('admin.viewer.governance.kv.releaseDecision')} value={releaseDecision ? glossaryLabel(t, 'releaseDecision', releaseDecision) : t('admin.viewer.governance.kv.releaseDecisionFallback')} />
        <GovKV label={t('admin.viewer.governance.kv.scoringVersion')} value={layerE.scoring_version} mono />
        <GovKV label={t('admin.viewer.governance.kv.policyVersion')} value={layerE.reporting_policy_version} mono />
        <GovKV label={t('admin.viewer.governance.kv.humanReview')} value={humanReviewRequired ? t('admin.viewer.governance.kv.humanReviewRequired') : t('admin.viewer.governance.kv.humanReviewNotRequired')} />
      </div>

      {Array.isArray(reviewTriggers) && reviewTriggers.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <div className="nr-label" style={{ marginBottom: 10 }}>{t('admin.viewer.governance.triggersFired')}</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {reviewTriggers.map((trig, i) => (
              <span key={i} className="nr-chip nr-chip-caution">{glossaryLabel(t, 'reportFlag', trig)}</span>
            ))}
          </div>
        </div>
      )}

      {ledger.length > 0 && (
        <div className="nr-card nr-table-scroll">
          <table className="nr-table">
            <thead>
              <tr>
                <th>{t('admin.viewer.governance.table.dimension')}</th>
                <th>{t('admin.viewer.governance.table.decision')}</th>
                <th>{t('admin.viewer.governance.table.salience')}</th>
                <th>{t('admin.viewer.governance.table.reason')}</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((r, i) => (
                <tr key={i}>
                  <td className="nr-mono" style={{ fontSize: 12 }}>{r.dimension_id}</td>
                  <td>
                    <span className={`nr-chip ${r.decision === 'VISIBLE' ? 'nr-chip-high' : r.decision === 'HIDDEN' ? 'nr-chip-low' : 'nr-chip-caution'}`}>
                      {glossaryLabel(t, 'outputState', r.decision)}
                    </span>
                  </td>
                  <td className="nr-mono" style={{ fontSize: 12 }}>{r.salience_rank ?? '—'}</td>
                  <td style={{ fontSize: 13 }}>{glossaryLabel(t, 'gateReason', r.reason)}</td>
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
  const { t } = useTranslation(['reports', 'glossary']);
  const details = layerD?.facet_details ?? [];
  if (details.length === 0) return null;

  return (
    <section id="sec-facets" className="nr-section nr-fade">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">{t('admin.viewer.facets.eyebrow')}</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>{t('admin.viewer.facets.title')}</h2>
          <p className="nr-section-sub">
            {t('admin.viewer.facets.subtitle')}
          </p>
        </div>
      </div>

      <div className="nr-card nr-table-scroll">
        <table className="nr-table">
          <thead>
            <tr>
              <th>{t('admin.viewer.facets.table.dimension')}</th>
              <th>{t('admin.viewer.facets.table.name')}</th>
              <th>{t('admin.viewer.facets.table.items')}</th>
              <th>{t('admin.viewer.facets.table.mv')}</th>
              <th>{t('admin.viewer.facets.table.rq')}</th>
              <th>{t('admin.viewer.facets.table.facets')}</th>
            </tr>
          </thead>
          <tbody>
            {details.map((row) => {
              const dim = dimensions.find((d) => d.dimension_id === row.dimension_id);
              return (
                <tr key={row.dimension_id}>
                  <td className="nr-mono" style={{ fontSize: 12 }}>{row.dimension_id}</td>
                  <td style={{ fontWeight: 500 }}>{dim ? localizedDimName(dim, t) : '—'}</td>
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
  const { t } = useTranslation(['reports', 'glossary']);
  if (!disclaimers?.length) return null;
  return (
    <section id="sec-disclaimers" className="nr-section nr-fade">
      <div className="nr-section-head">
        <div>
          <div className="nr-eyebrow">{t('viewer.sections.disclaimers.eyebrow')}</div>
          <h2 className="nr-section-title" style={{ marginTop: 8 }}>{t('viewer.sections.disclaimers.title')}</h2>
        </div>
      </div>
      <div className="nr-card-quiet" style={{ padding: 28 }}>
        <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {(() => {
            // The composer sends these in English; use our translated pair when
            // it matches the payload's shape, else fall back to what it sent.
            const local = t('viewer.disclaimersText', { returnObjects: true });
            const list = Array.isArray(local) && local.length === disclaimers.length ? local : disclaimers;
            return list.map((d, i) => (
              <li key={i} className="nr-body" style={{ color: 'var(--nr-fg-2)' }}>{d}</li>
            ));
          })()}
        </ol>
      </div>
    </section>
  );
}

// ══════════════════════════════════════════════════════════════════
// FOOTER
// ══════════════════════════════════════════════════════════════════

function ReportFooter({ report, layerA }) {
  const { t, i18n } = useTranslation(['reports', 'glossary']);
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
      <div>{t('viewer.footer.platformLine', { id: report?.id?.slice(0, 8) || '' })}</div>
      <div>{t('viewer.footer.versionsLine', { scoring: layerA?.scoring_version || '—', policy: layerA?.reporting_policy_version || '—' })}</div>
      {/* Checklist A-14: synthesis weights, blueprint state, use case, audience. */}
      <div>{t('viewer.footer.provenanceLine', {
        synthesis: layerA?.synthesis_weight_version || '—',
        blueprint: layerA?.blueprint_state ? glossaryLabel(t, 'blueprintStatus', layerA.blueprint_state) : '—',
        useCase: glossaryLabel(t, 'useCase', report?.use_case) || '—',
        audience: (() => {
          const a = report?.served_audience || report?.audience_type;
          return a ? t(`admin.viewer.audienceSwitcher.${snakeToCamel(a)}`, { defaultValue: a }) : '—';
        })(),
      })}</div>
      <div>{t('viewer.footer.releaseLine', { date: formatDate(report?.generated_at, i18n.language), release: glossaryLabel(t, 'releaseDecision', report?.release_decision) || '—' })}</div>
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

function localizeReportLabels(report, t) {
  if (!report) return report;
  const layerB = report.layer_b || {};
  const dimensions = Array.isArray(layerB.dimensions)
    ? layerB.dimensions.map((dim) => ({
        ...dim,
        name: localizedDimName(dim, t),
        description: localizedDimDesc(dim, t) || dim.description,
        domain_label: localizedDomainLabel(dim.domain_id, t),
      }))
    : layerB.dimensions;
  const layerC = report.layer_c || {};
  const domainSummaries = Array.isArray(layerC.domain_summaries)
    ? layerC.domain_summaries.map((domain) => ({
        ...domain,
        domain_label: localizedDomainLabel(domain.domain_id, t),
      }))
    : layerC.domain_summaries;

  return {
    ...report,
    layer_b: { ...layerB, dimensions },
    layer_c: { ...layerC, domain_summaries: domainSummaries },
  };
}

// ══════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════

// Staff (admin/governance) release decision on a held report. Acts on every
// held row of the session so the candidate's copy is released too.
function ReviewDecisionBar({ sessionId, onDone }) {
  const { t } = useTranslation('reports');
  return (
    <section className="nr-section nr-fade" data-testid="review-decision-bar">
      <div className="nr-card" style={{ padding: '22px 28px', borderLeft: '3px solid var(--nr-primary-dark)' }}>
        <div className="nr-label" style={{ marginBottom: 6 }}>{t('review.barLabel')}</div>
        <p className="nr-body" style={{ marginBottom: 14 }}>{t('review.barBody')}</p>
        <ReportReviewActions
          appearance="report"
          reportIds={() => reviewTargetsForSession(sessionId)}
          onDone={onDone}
        />
      </div>
    </section>
  );
}

// What a candidate sees while their report is held, or has no interpretable result.
function CandidateHeldState({ state, onBack }) {
  const { t } = useTranslation('reports');
  const key = state === 'unavailable' ? 'unavailable' : 'underReview';
  return (
    <div className="nexus-report">
      {/* Neutral, not .nr-error red: being under review is not a failure. */}
      <div className="nr-error" role="status" data-testid="candidate-held" style={{ color: 'var(--nr-fg)' }}>
        <div className="nr-label" style={{ marginBottom: 8 }}>{t(`viewer.candidateHeld.${key}.title`)}</div>
        <div style={{ fontSize: 15, marginBottom: 16 }}>{t(`viewer.candidateHeld.${key}.body`)}</div>
        <button className="nr-btn nr-btn-secondary" onClick={onBack}>
          {t('viewer.error.back')}
        </button>
      </div>
    </div>
  );
}

// One in-flight generation per session/audience/language. Re-renders, a
// remount (StrictMode) or a quick tab switch back reuse the same request, so
// opening a missing audience never inserts duplicate report rows.
const pendingGenerations = new Map();

/** Generate one audience. Resolves to null on success, else an error message. */
function generateAudienceOnce(sessionId, audience, language) {
  const key = `${sessionId}|${audience}|${language}`;
  if (!pendingGenerations.has(key)) {
    const request = api
      .post(`/reports/generate/${sessionId}?audiences=${audience}&language=${language}`)
      .then((res) => {
        const items = Array.isArray(res?.data?.reports) ? res.data.reports : [];
        const failed = items.filter((r) => r && r.ok === false && (!r.audience || r.audience === audience));
        if (failed.length && failed.length === items.length) {
          // error_code first (translated), the backend's English detail as fallback
          return translateError({ response: { data: failed[0] } });
        }
        return null;
      })
      .catch((err) => translateError(err))
      .finally(() => { pendingGenerations.delete(key); });
    pendingGenerations.set(key, request);
  }
  return pendingGenerations.get(key);
}

// Route guard: a role only opens the audiences it is allowed (lib/reportAudience).
// Redirects before ReportViewerPage mounts, so a disallowed audience is never fetched.
export default function ReportViewer() {
  const { sessionId, audience } = useParams();
  const { user } = useAuth();
  const allowed = allowedAudiencesForRole(user?.role);

  if (allowed.length === 0) return <Navigate to="/unauthorized" replace />;
  if (!allowed.includes(audience)) {
    return <Navigate to={`/reports/${sessionId}/${defaultAudienceForRole(user?.role)}`} replace />;
  }
  return <ReportViewerPage audiences={allowed} />;
}

function ReportViewerPage({ audiences }) {
  const { sessionId, audience } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, i18n } = useTranslation(['reports', 'glossary']);

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDimId, setSelectedDimId] = useState(null);
  const [activeSection, setActiveSection] = useState('sec-summary');

  const isAdmin = audience === 'admin';
  const layerBDimensions = report?.layer_b?.dimensions;
  const dimensions = useMemo(() => layerBDimensions ?? [], [layerBDimensions]);
  const interpretationRestricted = isInterpretationRestricted(report);
  const reportNarrative = report?.narrative_blocks;
  const narrativeBlocks = useMemo(
    () => (interpretationRestricted ? [] : (reportNarrative ?? [])),
    [interpretationRestricted, reportNarrative],
  );
  const visibleDims = useMemo(() => dimensions.filter(isMeasuredDimension), [dimensions]);

  // Localize through a ref: `t` changes identity as namespaces load, and as an
  // effect dependency it re-ran the fetch, so a second run could 404 and POST
  // /reports/generate again while the first generation was still running.
  const tRef = useRef(t);
  useEffect(() => { tRef.current = t; }, [t]);
  const [reloadKey, setReloadKey] = useState(0);
  // A candidate whose report is held or has no interpretable result: 'review' | 'unavailable'
  const [candidateState, setCandidateState] = useState(null);
  const [reviewDecidedFor, setReviewDecidedFor] = useState(null);

  // Fetch report
  useEffect(() => {
    if (!sessionId || !audience) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    setReport(null);
    setSelectedDimId(null);
    setCandidateState(null);

    const reportLanguage = normalizeLanguage(localStorage.getItem('lang') || i18n.language);
    const reportUrl = `/reports/session/${sessionId}/audience/${audience}?language=${reportLanguage}`;

    async function loadReport() {
      const tr = tRef.current;
      try {
        let res;
        try {
          res = await api.get(reportUrl);
        } catch (err) {
          const code = err?.response?.data?.error_code;
          if (user?.role === 'candidate' && (code === 'RESULTS_NOT_READY' || code === 'RESULTS_UNAVAILABLE')) {
            if (!cancelled) setCandidateState(code === 'RESULTS_NOT_READY' ? 'review' : 'unavailable');
            return;
          }
          const canGenerate = user?.role === 'admin' || user?.role === 'assessor';
          if (err?.response?.status === 404 && !canGenerate) {
            // Not generated yet (e.g. hiring_manager reports are made on demand
            // until the backend creates all audiences at completion)
            if (!cancelled) setError(tr('viewer.error.notReady'));
            return;
          }
          if (err?.response?.status !== 404) throw err;
          // Generate only when this audience is missing, once per session/audience/language
          const failure = await generateAudienceOnce(sessionId, audience, reportLanguage);
          if (failure) {
            if (!cancelled) setError(failure);
            return;
          }
          res = await api.get(reportUrl);
        }
        if (!cancelled) setReport(localizeReportLabels(res.data, tRef.current));
      } catch (err) {
        if (!cancelled) setError(translateError(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadReport();

    return () => { cancelled = true; };
  }, [sessionId, audience, i18n.language, user?.role, reloadKey]);

  // Auto-select top salience dimension once data loads
  useEffect(() => {
    if (!interpretationRestricted && !selectedDimId && visibleDims.length > 0) {
      const top = [...visibleDims].sort((a, b) => (a.salience_rank || 99) - (b.salience_rank || 99))[0];
      if (top) setSelectedDimId(top.dimension_id);
    }
  }, [visibleDims, selectedDimId, interpretationRestricted]);

  // Scroll-spy for nav rail
  useEffect(() => {
    const ids = interpretationRestricted
      ? ['sec-release-restriction', 'sec-dimensions']
      : ['sec-summary', 'sec-dimensions', 'sec-strengths', 'sec-growth', 'sec-domains', 'sec-cautions'];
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
  }, [isAdmin, report, interpretationRestricted]);

  // Derived data
  const compositeScore = useMemo(() => {
    if (visibleDims.length === 0) return 0;
    return visibleDims.reduce((s, d) => s + Number(d.standardized_score), 0) / visibleDims.length;
  }, [visibleDims]);

  const counts = useMemo(() => {
    let strong = 0, moderate = 0, low = 0;
    visibleDims.forEach((d) => {
      const s = Number(d.standardized_score);
      if (s >= 65) strong++;
      else if (s >= 40) moderate++;
      else low++;
    });
    return { strong, moderate, low, total: visibleDims.length };
  }, [visibleDims]);

  const clusterInsight = useMemo(() => {
    if (interpretationRestricted) return null;
    if (visibleDims.length === 0) return null;
    const byDomain = new Map();
    visibleDims.forEach((d) => {
      const k = d.domain_id;
      if (!byDomain.has(k)) byDomain.set(k, { total: 0, count: 0, label: localizedDomainLabel(k, t) });
      const e = byDomain.get(k);
      e.total += Number(d.standardized_score);
      e.count += 1;
    });
    const avgs = Array.from(byDomain.entries()).map(([id, e]) => ({
      id, label: e.label, avg: e.total / e.count,
    }));
    const weakest = avgs.reduce((a, b) => (a.avg < b.avg ? a : b));
    const strongest = avgs.reduce((a, b) => (a.avg > b.avg ? a : b));
    // One domain is both "strength" and "gap": say nothing rather than
    // anchoring the profile on a single (possibly low) score (BUG-32).
    if (strongest.id === weakest.id) return null;
    return t('viewer.clusterInsight', {
      strongest: strongest.label.toLowerCase(),
      strongestAvg: Math.round(strongest.avg),
      weakest: weakest.label.toLowerCase(),
      weakestAvg: Math.round(weakest.avg),
    });
  }, [visibleDims, t, interpretationRestricted]);

  const summaryBlock = narrativeBlocks.find((n) => n.type === 'summary');

  const selectedDim = !interpretationRestricted && selectedDimId
    ? visibleDims.find((d) => d.dimension_id === selectedDimId)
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
    // No per-domain menu if the list can't be loaded; the full PDF still works
    getPdfDomains(report.id).then(setPdfDomains).catch(() => {});
  }, [report?.id]);

  const handleDownloadPdf = useCallback(async (domain) => {
    if (!report?.id) return;
    try {
      const domSlug = domain ? `-${domain}` : '';
      await downloadReportPdf(report.id, {
        domain,
        filename: `nexus-report-${audience}${domSlug}-${sessionId.slice(0, 8)}.pdf`,
      });
    } catch (err) {
      toast.error(t('admin.cinematic.actions.pdfFailedPrefix') + translateError(err));
    }
  }, [report?.id, audience, sessionId, t]);

  const handleJump = useCallback((id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const reloadReport = useCallback(() => setReloadKey((k) => k + 1), []);
  const isCandidate = user?.role === 'candidate';
  const heldForReview = isHeldForReview(report);
  // A candidate never gets the PDF of another audience's row (old backends
  // serve the candidate the admin report, and the PDF is keyed by report id)
  const servedAudience = report?.served_audience || report?.audience_type;
  const canDownloadPdf = !isCandidate || !servedAudience || servedAudience === 'candidate';
  // A rejected report stays held, so hide the bar once this reviewer decided
  const reviewBar = canReviewReports(user?.role) && heldForReview && reviewDecidedFor !== sessionId
    ? (
      <ReviewDecisionBar
        sessionId={sessionId}
        onDone={(status) => { if (status !== 'approved') setReviewDecidedFor(sessionId); reloadReport(); }}
      />
    )
    : null;

  // Render states
  if (loading) {
    return (
      <div className="nexus-report">
        <div className="nr-loading">
          <div className="nr-spinner" />
          <div className="nr-label">{t('viewer.loading')}</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="nexus-report">
        <div className="nr-error">
          <div className="nr-label" style={{ marginBottom: 8 }}>{t('viewer.error.title')}</div>
          <div style={{ fontSize: 15, marginBottom: 16 }}>{error}</div>
          <button className="nr-btn nr-btn-secondary" onClick={() => navigate('/reports')}>
            {t('viewer.error.back')}
          </button>
        </div>
      </div>
    );
  }

  // PRD §8.8/§8.9: while a report is held the candidate gets a plain status,
  // never the restricted (quality metrics / flags) view staff review from.
  if (candidateState || (isCandidate && report && heldForReview)) {
    return <CandidateHeldState state={candidateState || 'review'} onBack={() => navigate('/reports')} />;
  }

  if (!report) return null;

  if (!loading && !error && report && audience === 'admin' && !isInterpretationRestricted(report)) {
    return (
      <>
        {reviewBar && (
          <div className="nexus-report" style={{ minHeight: 0 }}>
            <div className="nr-container" style={{ paddingTop: 24 }}>{reviewBar}</div>
          </div>
        )}
        <CinematicAdminReport
          report={report}
          audienceSwitcher={
            <AudienceSwitcher audience={audience} audiences={audiences} onChange={handleAudienceChange} />
          }
        />
      </>
    );
  }

  const navSections = interpretationRestricted ? [
    { id: 'sec-release-restriction', label: t('viewer.restricted.nav') },
    { id: 'sec-dimensions', label: t('viewer.restricted.grid.nav') },
    ...(isAdmin && report.layer_e ? [{ id: 'sec-governance', label: t('admin.viewer.nav.governance') }] : []),
    { id: 'sec-disclaimers', label: t('viewer.sections.disclaimers.nav') },
  ] : [
    { id: 'sec-summary', label: t('viewer.sections.summary.nav') },
    { id: 'sec-dimensions', label: t('viewer.sections.dimensions.nav') },
    { id: 'sec-strengths', label: t('viewer.sections.strengths.nav') },
    { id: 'sec-growth', label: t('viewer.sections.growth.nav') },
    { id: 'sec-domains', label: t('viewer.sections.domains.nav') },
    ...(narrativeBlocks.some((n) => n.type === 'caution') ? [{ id: 'sec-cautions', label: t('viewer.sections.cautions.nav') }] : []),
    ...(isAdmin && report.layer_e ? [{ id: 'sec-governance', label: t('admin.viewer.nav.governance') }] : []),
    ...(isAdmin && report.layer_d ? [{ id: 'sec-facets', label: t('admin.viewer.nav.facets') }] : []),
    { id: 'sec-disclaimers', label: t('viewer.sections.disclaimers.nav') },
  ];

  return (
    <div className="nexus-report">
      <TopBar
        audience={audience}
        onAudienceChange={handleAudienceChange}
        onBack={() => navigate('/reports')}
        onDownloadPdf={canDownloadPdf ? handleDownloadPdf : null}
        audiences={audiences}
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
            restricted={interpretationRestricted}
            dimensions={dimensions}
            hideComposite={isCandidate}
            audience={audience}
          />
        </div>

        <div className="nr-layout">
          <NavRail sections={navSections} activeId={activeSection} onJump={handleJump} />

          <main>
            {reviewBar}
            <ReleaseRestrictionNotice report={report} dimensions={dimensions} />
            {!interpretationRestricted && (
              <ExecutiveSummary summary={summaryBlock} clusterInsight={clusterInsight} />
            )}

            <DimensionGrid
              dimensions={interpretationRestricted ? dimensions : visibleDims}
              salienceScores={report.salience_scores}
              selectedId={selectedDimId}
              onSelect={setSelectedDimId}
              restricted={interpretationRestricted}
              withheldCount={dimensions.length - visibleDims.length}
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

            {!interpretationRestricted && (
              <>
                <StrengthsSection narrativeBlocks={narrativeBlocks} dimensions={visibleDims} />
                <GrowthSection narrativeBlocks={narrativeBlocks} dimensions={visibleDims} />
                <DomainBreakdown layerC={report.layer_c} dimensions={visibleDims} />
                <CautionsSection narrativeBlocks={narrativeBlocks} />
              </>
            )}

            {isAdmin && (
              <>
                <GovernanceSection
                  layerE={report.layer_e}
                  report={report}
                  visibilityLedger={report.visibility_ledger}
                />
                {!interpretationRestricted && <FacetSection layerD={report.layer_d} dimensions={dimensions} />}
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
