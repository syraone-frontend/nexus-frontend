/**
 * ControlGrid.jsx
 * Nexus Intelligence Control Grid — full production page (not a prototype).
 *
 * Replaces the prior iframe wrapper that loaded /public/control-grid.html.
 * The static prototype is preserved at mockups/control-grid/index.html for
 * design reference only (outside public/, so it is not deployed).
 *
 * Every visible number here traces to a real backend API call:
 *   - GET /sessions/admin/all?limit=200
 *   - GET /scoring/sessions/{id}/scores
 *   - GET /scoring/sessions/{id}/governance
 *   - GET /scoring/calibration
 *
 * Route: /admin/control-grid
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { isMeasuredDimension, scoreValue } from '@/pages/Reports/dimensionVisibility';
import { glossaryLabel } from '@/i18n/enumLabel';
import { normalizeGovernance } from '@/lib/governance';

// ─────────────────────────────────────────────────────────────────────────────
// Static dimension metadata — names copied from BlueprintEditor.jsx.
// Backend /scoring returns only dimension_id + scores, so we look up display
// names locally. If a dimension isn't in the map, we fall back to the id.
// ─────────────────────────────────────────────────────────────────────────────
const DIMENSION_NAMES = {
  // D1 — Character & Work Style
  'D1-CE':  'Conscientious Execution',
  'D1-EO':  'Emotional Openness',
  'D1-ES':  'Emotional Steadiness',
  'D1-IN':  'Integrity',
  'D1-IO':  'Interpersonal Orientation',
  'D1-SA':  'Social Assertiveness',
  // D2 — Thinking & Problem Solving
  'D2-AR':  'Abstract Reasoning',
  'D2-DC':  'Decision Calibration',
  'D2-LA':  'Learning Agility',
  'D2-NR':  'Numerical Reasoning',
  'D2-SST': 'Strategic Systems Thinking',
  'D2-VR':  'Verbal Reasoning',
  // D3 — Drivers & Motivation
  'D3-AD':  'Achievement Drive',
  'D3-AF':  'Affiliation Drive',
  'D3-AUD': 'Autonomy Drive',
  'D3-ID':  'Influence Drive',
  'D3-LD':  'Leadership Drive',
  'D3-PU':  'Purpose Drive',
  'D3-RO':  'Recognition Orientation',
  'D3-SD':  'Security Drive',
  // D4 — Emotional Intelligence
  'D4-RC':  'Resilience & Coping',
  'D4-RM':  'Relationship Management',
  'D4-SA':  'Self-Awareness',
  'D4-SO':  'Social Orientation',
  'D4-SR':  'Self-Regulation',
  'D4-TC':  'Trust & Care',
  // D5 — Workplace Effectiveness
  'D5-AD':  'Adaptability',
  'D5-CC':  'Customer Care',
  'D5-CI':  'Cross-functional Influence',
  'D5-ED':  'Execution Discipline',
  'D5-JDQ': 'Judgment Quality',
  'D5-LE':  'Learning Engagement',
  'D5-TC':  'Team Cohesion',
  'D5-WS':  'Workplace Safety',
};

const DOMAIN_LABELS = {
  D1: 'Character & Work Style',
  D2: 'Thinking & Problem Solving',
  D3: 'Drivers & Motivation',
  D4: 'Emotional Intelligence',
  D5: 'Workplace Effectiveness',
};

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
const trunc = (s, n = 8) => (s && typeof s === 'string' && s.length > n ? s.slice(0, n) : (s || ''));

const fmtDate = (iso, locale) => {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return d.toLocaleString(locale || undefined, {
      year: 'numeric', month: 'short', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
    });
  } catch { return '—'; }
};

const fmtNum = (n, digits = 1) => {
  if (n == null || Number.isNaN(n)) return '—';
  return Number(n).toFixed(digits);
};

const bandOf = (score) => {
  if (score == null || Number.isNaN(score)) return 'unknown';
  if (score >= 70) return 'strong';
  if (score >= 40) return 'moderate';
  return 'risk';
};

// Theme-aware (BUG-57): resolved from the --cg-* tokens on .cg-root.
const bandAccent = {
  strong:   'var(--cg-strong)',
  moderate: 'var(--cg-moderate)',
  risk:     'var(--cg-risk)',
  hidden:   'var(--cg-ink-4)',
  unknown:  'var(--cg-ink-4)',
};

function withOutputState(dim, outputStates = {}) {
  if (!dim) return dim;
  return {
    ...dim,
    output_state: outputStates[dim.dimension_id] || dim.output_state,
  };
}

/**
 * useCountUp — animate a numeric display from 0 → target with easing.
 * Re-runs whenever target changes. Returns the current frame value.
 * Used for the composite, band counts, and per-cell scores so the
 * dashboard "boots up" instead of slamming numbers in.
 */
function useCountUp(target, { duration = 900, decimals = 0 } = {}) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    // Intentional sync: when target clears, reset the animated frame to null.
    // No animation runs in this branch, so the RAF loop can't derive it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (target == null || Number.isNaN(target)) { setValue(null); return; }
    const start = performance.now();
    const from = 0;
    const to = Number(target);
    let raf;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const v = from + (to - from) * eased;
      setValue(decimals === 0 ? Math.round(v) : Number(v.toFixed(decimals)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, decimals]);
  return value;
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────
function SkeletonBlock({ h = 60, w = '100%' }) {
  return <div className="cg-skel" style={{ height: h, width: w }} />;
}

function CompositeTile({ scores, outputStates, t }) {
  const dims = scores?.dimension_scores || [];
  const visible = dims
    .map((d) => withOutputState(d, outputStates))
    .filter(isMeasuredDimension);
  // PRD Key Decision #4: no composite / total-person index. The tile shows how
  // many dimensions were measured, not an average of them.
  const avg = scores ? visible.length : null;

  // Confidence proportion: fraction of dims with HIGH confidence
  const highCount = visible.filter(
    (d) => d.confidence_band === 'HIGH'
  ).length;
  const highPct = visible.length > 0 ? (highCount / visible.length) * 100 : null;

  // Hooks must run unconditionally before any early return (rules-of-hooks).
  const animatedAvg = useCountUp(avg, { duration: 1100 });
  const animatedHigh = useCountUp(highPct, { duration: 900 });

  if (!scores) {
    return (
      <div className="cg-tile cg-tile-composite">
        <div className="cg-tile-label">{t('controlGrid.tiles.composite')}</div>
        <SkeletonBlock h={92} />
      </div>
    );
  }

  return (
    <div className="cg-tile cg-tile-composite cg-fade-in">
      <div className="cg-tile-label">{t('controlGrid.tiles.composite')}</div>
      <div className="cg-composite">
        <span className="cg-composite-num">
          {avg == null ? '—' : animatedAvg}
        </span>
      </div>
      <div className="cg-composite-cap">
        {t('controlGrid.tiles.compositeCaption', { count: visible.length })}
      </div>
      <div className="cg-composite-sub">
        <span>{t('controlGrid.tiles.highConfidence')}</span>
        <span>{highPct == null || animatedHigh == null ? '—' : `${animatedHigh}%`}</span>
      </div>
    </div>
  );
}

function BandCountsTile({ scores, outputStates, t }) {
  if (!scores) {
    return (
      <div className="cg-tile">
        <div className="cg-tile-label">{t('controlGrid.tiles.bands')}</div>
        <SkeletonBlock h={60} />
      </div>
    );
  }
  const dims = scores.dimension_scores || [];
  let strong = 0, mod = 0, risk = 0;
  for (const d of dims) {
    const measuredDim = withOutputState(d, outputStates);
    if (!isMeasuredDimension(measuredDim)) continue;
    const s = scoreValue(measuredDim);
    if (s >= 70) strong++;
    else if (s >= 40) mod++;
    else risk++;
  }
  return (
    <BandCountsTileInner strong={strong} mod={mod} risk={risk} t={t} />
  );
}

function BandCountsTileInner({ strong, mod, risk, t }) {
  const aStrong = useCountUp(strong, { duration: 1000 });
  const aMod = useCountUp(mod, { duration: 1100 });
  const aRisk = useCountUp(risk, { duration: 1200 });
  return (
    <div className="cg-tile cg-fade-in" style={{ animationDelay: '60ms' }}>
      <div className="cg-tile-label">{t('controlGrid.tiles.bands')}</div>
      <div className="cg-stat-row">
        <div className="cg-stat">
          <div className="cg-stat-num cg-stat-strong">{aStrong}</div>
          <div className="cg-stat-lbl">{t('controlGrid.tiles.strong')}</div>
          <div className="cg-stat-thresh">≥ 70</div>
        </div>
        <div className="cg-stat">
          <div className="cg-stat-num cg-stat-mod">{aMod}</div>
          <div className="cg-stat-lbl">{t('controlGrid.tiles.moderate')}</div>
          <div className="cg-stat-thresh">40–69</div>
        </div>
        <div className="cg-stat">
          <div className="cg-stat-num cg-stat-risk">{aRisk}</div>
          <div className="cg-stat-lbl">{t('controlGrid.tiles.atRisk')}</div>
          <div className="cg-stat-thresh">&lt; 40</div>
        </div>
      </div>
    </div>
  );
}

function ValidationTile({ governance, calibration, t }) {
  const validity = governance?.validity_state || '—';
  const qcCount = governance?.qc_flag_count;
  const totalCal = calibration?.library?.items_calibrated
    ?? (((calibration?.irt_2pl?.items_calibrated) || 0) + ((calibration?.ggum?.items_calibrated) || 0));
  const irt = calibration?.irt_2pl?.items_calibrated;
  const ggum = calibration?.ggum?.items_calibrated;

  return (
    <div className="cg-tile cg-fade-in" style={{ animationDelay: '120ms' }}>
      <div className="cg-tile-label">{t('controlGrid.tiles.validation')}</div>
      <div className="cg-val-row">
        <div className="cg-val-label">{t('controlGrid.tiles.validity')}</div>
        <div className={`cg-val-value cg-val-${(validity || '').toLowerCase().replace(/_/g, '-')}`}>
          {validity && validity !== '—' ? glossaryLabel(t, 'validityState', validity) : '—'}
        </div>
      </div>
      <div className="cg-val-row">
        <div className="cg-val-label">{t('controlGrid.tiles.qcFlags')}</div>
        <div className="cg-val-value">{qcCount == null ? '—' : qcCount}</div>
      </div>
      <div className="cg-val-row">
        <div className="cg-val-label">{t('controlGrid.tiles.calibrated')}</div>
        <div className="cg-val-value">
          {totalCal == null ? '—' : totalCal}
          <span className="cg-val-sub">
            {irt == null ? '' : ` · ${irt} IRT`}
            {ggum == null ? '' : ` · ${ggum} GGUM`}
          </span>
        </div>
      </div>
    </div>
  );
}

function DimensionCell({ dim, selected, onClick, outputState, index = 0, t, dimNameOf }) {
  const measuredDim = withOutputState(dim, { [dim.dimension_id]: outputState });
  const measured = isMeasuredDimension(measuredDim);
  const score = scoreValue(measuredDim);
  const band = measured ? bandOf(score) : 'hidden';
  const accent = bandAccent[band];
  const name = dimNameOf(dim.dimension_id);
  const animatedScore = useCountUp(score, { duration: 900 });

  return (
    <button
      type="button"
      className={`cg-cell cg-cell-in ${selected ? 'is-selected' : ''} ${!measured ? 'is-hidden' : ''}`}
      style={{ '--c': accent, animationDelay: `${Math.min(index * 22, 700)}ms` }}
      onClick={() => onClick(dim)}
    >
      <div className="cg-cell-head">
        <span className="cg-cell-id">{dim.dimension_id}</span>
        {dim.scoring_method && (
          <span className="cg-cell-method">{dim.scoring_method}</span>
        )}
      </div>
      <div className="cg-cell-name">{name}</div>
      <div className="cg-cell-score-row">
        {!measured ? (
          <span className="cg-cell-hidden-stamp">{outputState ? glossaryLabel(t, 'outputState', outputState) : t('controlGrid.cell.hidden')}</span>
        ) : (
          <>
            <span className="cg-cell-score">{score == null ? '—' : animatedScore}</span>
            {dim.confidence_band && (
              <span className="cg-cell-conf">{glossaryLabel(t, 'confidence', dim.confidence_band)}</span>
            )}
          </>
        )}
      </div>
      <div className="cg-cell-bar">
        <div
          className="cg-cell-bar-fill"
          style={{
            width: score == null || !measured ? '0%' : `${Math.min(100, Math.max(0, score))}%`,
            background: accent,
          }}
        />
      </div>
    </button>
  );
}

function DrilldownPanel({ dim, outputState, t, dimNameOf, domainNameOf }) {
  if (!dim) {
    return (
      <aside className="cg-drill">
        <div className="cg-drill-empty">
          <div className="cg-drill-empty-ico">◎</div>
          <div className="cg-drill-empty-title">{t('controlGrid.drill.emptyTitle')}</div>
          <div className="cg-drill-empty-sub">
            {t('controlGrid.drill.emptySub')}
          </div>
        </div>
      </aside>
    );
  }

  const name = dimNameOf(dim.dimension_id);
  const domainLabel = domainNameOf(dim.domain_id);
  const facets = dim.facet_scores ? Object.entries(dim.facet_scores) : [];
  const measuredDim = withOutputState(dim, { [dim.dimension_id]: outputState });
  const measured = isMeasuredDimension(measuredDim);
  const score = scoreValue(measuredDim);

  return (
    <aside className="cg-drill">
      <div className="cg-drill-head">
        <div className="cg-drill-id">{dim.dimension_id}</div>
        <div className="cg-drill-name">{name}</div>
        <div className="cg-drill-domain">
          {dim.domain_id}
          {domainLabel ? ` · ${domainLabel}` : ''}
        </div>
      </div>

      <div className="cg-drill-score">
        <span className="cg-drill-score-num">
          {measured && score != null ? Math.round(score) : '—'}
        </span>
        <span className="cg-drill-score-unit">{t('controlGrid.drill.scoreUnit')}</span>
      </div>

      <dl className="cg-drill-kv">
        <div><dt>{t('controlGrid.drill.kv.raw')}</dt><dd>{fmtNum(dim.raw_score, 2)}</dd></div>
        <div><dt>{t('controlGrid.drill.kv.standardized')}</dt><dd>{fmtNum(measured ? score : null, 1)}</dd></div>
        <div><dt>{t('controlGrid.drill.kv.se')}</dt><dd>{fmtNum(dim.standard_error, 3)}</dd></div>
        <div><dt>{t('controlGrid.drill.kv.items')}</dt><dd>{dim.item_count ?? '—'}</dd></div>
        <div><dt>{t('controlGrid.drill.kv.method')}</dt><dd>{dim.scoring_method || '—'}</dd></div>
        <div><dt>{t('controlGrid.drill.kv.confidence')}</dt><dd>{dim.confidence_band ? glossaryLabel(t, 'confidence', dim.confidence_band) : '—'}</dd></div>
        <div><dt>{t('controlGrid.drill.kv.mvFlag')}</dt><dd>{dim.mv_flag || '—'}</dd></div>
        <div><dt>{t('controlGrid.drill.kv.rqLevel')}</dt><dd>{dim.rq_level || '—'}</dd></div>
        <div><dt>{t('controlGrid.drill.kv.output')}</dt><dd>{outputState ? glossaryLabel(t, 'outputState', outputState) : '—'}</dd></div>
      </dl>

      <div className="cg-drill-section-label">{t('controlGrid.drill.facets')}</div>
      {facets.length === 0 ? (
        <div className="cg-drill-empty-facets">{t('controlGrid.drill.noFacets')}</div>
      ) : (
        <ul className="cg-drill-facets">
          {facets.map(([fid, fval]) => (
            <li key={fid}>
              <span className="cg-facet-id">{fid}</span>
              <span className="cg-facet-bar">
                <span
                  className="cg-facet-bar-fill"
                  style={{
                    width:
                      typeof fval === 'number'
                        ? `${Math.min(100, Math.max(0, fval))}%`
                        : '0%',
                  }}
                />
              </span>
              <span className="cg-facet-num">
                {typeof fval === 'number' ? fmtNum(fval, 1) : '—'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main page
// ─────────────────────────────────────────────────────────────────────────────
// Convert "D1-CE" -> "d1Ce" for glossary lookup.
function dimToGlossaryKey(code) {
  if (!code || typeof code !== 'string') return code;
  const [domain, suffix] = code.split('-');
  if (!suffix) return code;
  return `${domain.toLowerCase()}${suffix.charAt(0).toUpperCase()}${suffix.slice(1).toLowerCase()}`;
}

export default function ControlGrid() {
  // TODO(i18n): Page chrome localized. Internal labels still in English:
  //   - Validity status enum values (e.g. "VALID_RUN", "PASS_WITH_LIMITS")
  //   - Confidence band tags (HIGH/MEDIUM/LOW), MV flags, RQ levels (raw enum text)
  //   - Scoring method abbreviations (IRT/GGUM/etc.)
  //   - Run/engine version strings
  //   - Bottom-bar runbook calibration descriptors
  // These are operator-facing identifiers and would need a domain-specific
  // glossary pass; not blocking for the current locale parity work.
  const { t, i18n } = useTranslation('reports');
  const dimNameOf = (code) => t(`glossary:dimension.name.${dimToGlossaryKey(code)}`, { defaultValue: DIMENSION_NAMES[code] || code });
  const domainNameOf = (code) => t(`glossary:domain.${(code || '').toLowerCase()}`, { defaultValue: DOMAIN_LABELS[code] || '' });
  const [sessions, setSessions] = useState(null);          // null = loading
  const [sessionsError, setSessionsError] = useState('');
  const [selectedSessionId, setSelectedSessionId] = useState('');

  const [scores, setScores] = useState(null);
  const [scoresError, setScoresError] = useState('');
  const [scoresLoading, setScoresLoading] = useState(false);

  const [governance, setGovernance] = useState(null);
  const [calibration, setCalibration] = useState(null);

  const [selectedDim, setSelectedDim] = useState(null);
  const [clock, setClock] = useState(() => new Date());

  // Live tick
  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Load sessions
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('/sessions/admin/all?limit=200');
        if (cancelled) return;
        const list = Array.isArray(res.data) ? res.data : (res.data?.sessions || []);
        const completed = list
          .filter((s) => ['completed', 'expired', 'voided'].includes(s.status))
          .sort((a, b) => {
            const da = a.completed_at || a.started_at || '';
            const db = b.completed_at || b.started_at || '';
            return db.localeCompare(da);
          });
        setSessions(completed);
        if (completed.length > 0) {
          setSelectedSessionId(completed[0].id);
        }
      } catch (err) {
        if (!cancelled) {
          setSessionsError(translateError(err) || t('controlGrid.errors.loadSessions'));
          setSessions([]);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [t]);

  // Load calibration once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('/scoring/calibration');
        if (!cancelled) setCalibration(res.data);
      } catch {
        if (!cancelled) setCalibration(null);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Load scores + governance when session changes
  useEffect(() => {
    if (!selectedSessionId) return;
    let cancelled = false;
    setScoresLoading(true);
    setScoresError('');
    setScores(null);
    setGovernance(null);
    setSelectedDim(null);

    (async () => {
      try {
        const [scoresRes, govRes] = await Promise.allSettled([
          api.get(`/scoring/sessions/${selectedSessionId}/scores`),
          api.get(`/scoring/sessions/${selectedSessionId}/governance`),
        ]);
        if (cancelled) return;

        if (scoresRes.status === 'fulfilled') {
          setScores(scoresRes.value.data);
        } else {
          const err = scoresRes.reason;
          setScoresError(translateError(err) || t('controlGrid.errors.noScoringRun'));
        }

        if (govRes.status === 'fulfilled') {
          setGovernance(normalizeGovernance(govRes.value.data));
        } else {
          setGovernance(null);
        }
      } finally {
        if (!cancelled) setScoresLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [selectedSessionId, t]);

  const handleSelectDim = useCallback((dim) => {
    setSelectedDim((prev) => (prev?.dimension_id === dim.dimension_id ? null : dim));
  }, []);

  // Derived
  const currentSession = useMemo(
    () => (sessions || []).find((s) => s.id === selectedSessionId) || null,
    [sessions, selectedSessionId]
  );

  const sessionIndex = useMemo(() => {
    if (!sessions || !selectedSessionId) return null;
    const idx = sessions.findIndex((s) => s.id === selectedSessionId);
    return idx >= 0 ? { idx: idx + 1, total: sessions.length } : null;
  }, [sessions, selectedSessionId]);

  // Group dims by domain for the grid
  const dimensionGroups = useMemo(() => {
    const dims = scores?.dimension_scores || [];
    const groups = new Map();
    for (const d of dims) {
      const key = d.domain_id || 'UNKNOWN';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(d);
    }
    // sort domains alphabetically (D1, D2, D4, ...) and dims by id
    return Array.from(groups.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([domain, list]) => [
        domain,
        list.slice().sort((a, b) => a.dimension_id.localeCompare(b.dimension_id)),
      ]);
  }, [scores]);

  const outputStates = governance?.output_states || {};

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="cg-root">
      <div className="cg-shell">
        {/* ========== TOP BAR ========== */}
        <header className="cg-topbar">
          <div className="cg-brand">
            <div className="cg-brand-mark" />
            <div className="cg-brand-name">{t('controlGrid.brand.name')}</div>
            <div className="cg-brand-divider" />
            <div className="cg-brand-sub">{t('controlGrid.brand.sub')}</div>
          </div>

          <div className="cg-session-picker">
            <label className="cg-picker-label">{t('controlGrid.session.label')}</label>
            {sessions == null ? (
              <div className="cg-picker-loading">{t('controlGrid.session.loading')}</div>
            ) : sessions.length === 0 ? (
              <div className="cg-picker-loading">
                {sessionsError || t('controlGrid.session.noSessions')}
              </div>
            ) : (
              <select
                className="cg-select"
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {trunc(s.id, 8)} · {trunc(s.user_id, 8)} · {fmtDate(s.completed_at, i18n.language)}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="cg-run-meta">
            <span className="cg-meta-k">{t('controlGrid.meta.run')}</span>
            <span className="cg-meta-v">
              {scores?.scoring_run?.scoring_version
                ? `v${scores.scoring_run.scoring_version}`
                : '—'}
            </span>
            <span className="cg-meta-sep">·</span>
            <span className="cg-meta-k">{t('controlGrid.meta.engine')}</span>
            <span className="cg-meta-v">v1.0</span>
            <span className="cg-meta-sep">·</span>
            <span className="cg-live">{t('controlGrid.meta.live')}</span>
          </div>
        </header>

        {/* ========== HERO STRIP (tiles) ========== */}
        <section className="cg-hero">
          <CompositeTile scores={scoresLoading ? null : scores} outputStates={outputStates} t={t} />
          <BandCountsTile scores={scoresLoading ? null : scores} outputStates={outputStates} t={t} />
          <ValidationTile governance={governance} calibration={calibration} t={t} />
        </section>

        {/* ========== CANVAS ========== */}
        <section className="cg-canvas">
          <div className="cg-grid-wrap">
            <div className="cg-frame-header">
              <div className="cg-frame-id">
                <span className="cg-frame-id-strong">{t('controlGrid.frame.id')}</span>
                <span className="cg-frame-id-sep">//</span>
                <span>
                  {currentSession
                    ? `${trunc(currentSession.id, 8)} · ${t('controlGrid.frame.items', { answered: currentSession.answered_items ?? '—', total: currentSession.total_items ?? '—' })}`
                    : '—'}
                </span>
              </div>
              <div className="cg-frame-status">
                {scoresLoading
                  ? t('controlGrid.frame.status.loading')
                  : scoresError
                  ? t('controlGrid.frame.status.noRun')
                  : scores
                  ? t('controlGrid.frame.status.active')
                  : t('controlGrid.frame.status.idle')}
              </div>
            </div>

            {/* Loading / Error / Empty */}
            {scoresLoading && (
              <div className="cg-grid">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} className="cg-cell cg-cell-skel">
                    <SkeletonBlock h={86} />
                  </div>
                ))}
              </div>
            )}

            {!scoresLoading && scoresError && (
              <div className="cg-empty">
                <div className="cg-empty-title">{t('controlGrid.empty.noRunTitle')}</div>
                <div className="cg-empty-sub">{scoresError}</div>
                <div className="cg-empty-hint">
                  {t('controlGrid.empty.noRunHint')}
                </div>
              </div>
            )}

            {!scoresLoading && !scoresError && scores && dimensionGroups.length === 0 && (
              <div className="cg-empty">
                <div className="cg-empty-title">{t('controlGrid.empty.noDimsTitle')}</div>
                <div className="cg-empty-sub">
                  {t('controlGrid.empty.noDimsBody')}
                </div>
              </div>
            )}

            {!scoresLoading && !scoresError && dimensionGroups.length > 0 && (
              <div className="cg-groups">
                {dimensionGroups.map(([domain, dims]) => (
                  <div key={domain} className="cg-group">
                    <div className="cg-group-head">
                      <span className="cg-group-id">{domain}</span>
                      <span className="cg-group-name">
                        {domainNameOf(domain) || t('controlGrid.domain.fallback')}
                      </span>
                      <span className="cg-group-count">{t('controlGrid.groupCount', { count: dims.length })}</span>
                      <span className="cg-group-rule" />
                    </div>
                    <div className="cg-grid">
                      {dims.map((d, i) => (
                        <DimensionCell
                          key={d.dimension_id}
                          dim={d}
                          selected={selectedDim?.dimension_id === d.dimension_id}
                          onClick={handleSelectDim}
                          outputState={outputStates[d.dimension_id]}
                          index={i}
                          t={t}
                          dimNameOf={dimNameOf}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Drilldown */}
          <DrilldownPanel
            dim={selectedDim}
            outputState={selectedDim ? outputStates[selectedDim.dimension_id] : null}
            t={t}
            dimNameOf={dimNameOf}
            domainNameOf={domainNameOf}
          />
        </section>

        {/* ========== BOTTOM BAR ========== */}
        <footer className="cg-bottombar">
          <div className="cg-bottom-left">
            <a href="/dashboard" className="cg-bottom-link">{t('controlGrid.footer.dashboard')}</a>
            <span className="cg-meta-sep">·</span>
            <span className="cg-meta-k">
              {calibration?.library?.items_calibrated != null
                ? t('controlGrid.footer.calibratedAgainst', { count: calibration.library.items_calibrated })
                : t('controlGrid.footer.calibrationNone')}
            </span>
          </div>
          <div className="cg-bottom-center">
            {sessionIndex
              ? t('controlGrid.footer.session', { idx: sessionIndex.idx, total: sessionIndex.total })
              : t('controlGrid.footer.sessionEmpty')}
          </div>
          <div className="cg-bottom-right">
            <span className="cg-clock">{clock.toLocaleTimeString(i18n.language)}</span>
          </div>
        </footer>
      </div>

      {/* ========== STYLE ========== */}
      <style>{`
        /* Syra rebrand: every --cg-* token is a --sy-* token, so the grid
           follows light (:root) and dark (html.dark) without a second set.
           Dimension bands and validity are a person's results: they use the
           neutral confidence scale (--sy-conf-*), never red/green, and only
           as dots, bars and rims; numbers stay in --sy-text for contrast. */
        .cg-root {
          --cg-bg: transparent;
          --cg-panel: var(--sy-glass);
          --cg-panel-2: var(--sy-glass-2);
          --cg-cell-1: var(--sy-glass-2);
          --cg-cell-2: var(--sy-glass-3);
          --cg-ink: var(--sy-text);
          --cg-ink-2: color-mix(in srgb, var(--sy-text) 82%, var(--sy-muted));
          --cg-ink-3: var(--sy-muted);
          --cg-ink-4: var(--sy-muted);
          --cg-faint: var(--sy-faint);
          --cg-line: var(--sy-line);
          --cg-line-2: var(--sy-line-2);
          --cg-rim: var(--sy-rim);
          --cg-well: var(--sy-well);
          --cg-accent: var(--sy-pine-line);
          --cg-strong: var(--sy-conf-high);
          --cg-moderate: var(--sy-conf-mid);
          --cg-risk: var(--sy-conf-low);
          --cg-shadow: var(--sy-shadow);
          --cg-select: var(--sy-text);
        }

        .cg-root {
          position: fixed;
          top: 64px;
          /* follows the (foldable) rail instead of a hard-coded 248px */
          inset-inline-start: var(--app-sidebar-w, 248px);
          inset-inline-end: 0;
          bottom: 0;
          background: var(--cg-bg);
          color: var(--cg-ink);
          font-family: var(--sy-font);
          font-size: 14px;
          line-height: 1.45;
          -webkit-font-smoothing: antialiased;
          overflow: hidden;
          z-index: 5;
        }

        .cg-shell {
          position: relative;
          height: 100%;
          display: grid;
          grid-template-rows: auto auto minmax(0, 1fr) auto;
          gap: 16px;
          padding: 16px clamp(16px, 1.6vw, 28px);
        }

        /* Shared pane */
        .cg-topbar, .cg-tile, .cg-grid-wrap, .cg-drill, .cg-bottombar {
          background: var(--cg-panel);
          border: 1px solid var(--cg-rim);
          box-shadow: var(--cg-shadow);
        }

        /* Group label (DESIGN §4): 11.5px/700 .06em uppercase, muted */
        .cg-tile-label, .cg-picker-label, .cg-composite-cap, .cg-stat-lbl,
        .cg-val-label, .cg-drill-section-label, .cg-drill-kv dt, .cg-group-head,
        .cg-frame-header {
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: .06em;
          text-transform: uppercase;
          color: var(--cg-ink-3);
        }
        html[lang="ar"] .cg-root * { text-transform: none; }

        /* Top bar */
        .cg-topbar {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
          align-items: center;
          gap: 24px;
          min-height: 64px;
          padding: 10px 14px 10px 18px;
          border-radius: var(--sy-r-card);
        }
        .cg-brand { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .cg-brand-mark {
          width: 30px; height: 30px; flex: none;
          border-radius: 10px;
          background: var(--sy-ink);
          position: relative;
        }
        .cg-brand-mark::after {
          content: "";
          position: absolute; inset: 0; margin: auto;
          width: 8px; height: 8px; border-radius: 50%;
          background: var(--sy-butter);
        }
        .cg-brand-name {
          font-size: 19px;
          font-weight: 600;
          letter-spacing: -0.02em;
          white-space: nowrap;
        }
        .cg-brand-divider { width: 1px; height: 18px; background: var(--cg-line-2); }
        .cg-brand-sub {
          font-size: 12.5px;
          color: var(--cg-ink-3);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .cg-session-picker { display: flex; align-items: center; gap: 12px; justify-self: center; }
        .cg-picker-loading { font-size: 12.5px; color: var(--cg-ink-3); }
        .cg-select {
          font: 600 12.5px/1 var(--sy-font);
          font-variant-numeric: tabular-nums;
          color: var(--cg-ink);
          background: var(--cg-panel-2);
          border: 1px solid var(--cg-line-2);
          min-height: 38px;
          padding: 0 16px;
          border-radius: var(--sy-r-ctl);
          min-width: 360px;
          appearance: none;
          cursor: pointer;
          transition: border-color .15s ease;
        }
        .cg-select:hover { border-color: color-mix(in srgb, var(--sy-text) 36%, transparent); }
        .cg-select:focus { outline: none; border-color: var(--sy-text); }
        .cg-select:focus-visible { outline: 2px solid var(--sy-text); outline-offset: 2px; }
        .cg-select option { background: var(--sy-solid); color: var(--sy-text); }

        .cg-run-meta {
          justify-self: end;
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12.5px;
          font-variant-numeric: tabular-nums;
          color: var(--cg-ink-3);
          white-space: nowrap;
        }
        .cg-meta-k { color: var(--cg-ink-3); }
        .cg-meta-v { color: var(--cg-ink); font-weight: 600; }
        .cg-meta-sep { color: var(--cg-faint); }
        .cg-live {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 4px 10px;
          border-radius: var(--sy-r-ctl);
          background: var(--cg-well);
          color: var(--cg-ink);
          font-size: 12px;
          font-weight: 600;
        }
        .cg-live::before {
          content: "";
          width: 7px; height: 7px;
          border-radius: 50%;
          background: var(--cg-accent);
        }

        /* Hero */
        .cg-hero {
          display: grid;
          grid-template-columns: minmax(0, 1.15fr) minmax(0, 1.3fr) minmax(0, 1.1fr);
          gap: 16px;
        }
        .cg-tile {
          position: relative;
          padding: 18px 20px;
          border-radius: var(--sy-r-card);
        }
        .cg-tile-label { margin-bottom: 12px; }
        .cg-composite { display: flex; align-items: baseline; gap: 8px; }
        .cg-composite-num {
          font-size: 56px;
          font-weight: 600;
          line-height: .95;
          letter-spacing: -0.03em;
          font-variant-numeric: tabular-nums;
          color: var(--cg-ink);
        }
        .cg-composite-cap { margin-top: 6px; letter-spacing: 0; text-transform: none; font-weight: 500; font-size: 12.5px; }
        .cg-composite-sub {
          margin-top: 14px;
          padding-top: 10px;
          border-top: 1px solid var(--cg-line);
          display: flex;
          justify-content: space-between;
          font-size: 12.5px;
          color: var(--cg-ink-3);
          font-variant-numeric: tabular-nums;
        }
        .cg-composite-sub > span:last-child { color: var(--cg-ink); font-weight: 600; }

        .cg-stat-row {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
        }
        .cg-stat {
          background: var(--cg-well);
          border-radius: 18px;
          padding: 12px 10px 10px;
          text-align: center;
        }
        .cg-stat-num {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 30px;
          font-weight: 600;
          line-height: 1;
          letter-spacing: -0.02em;
          font-variant-numeric: tabular-nums;
          color: var(--cg-ink);
        }
        .cg-stat-num::before {
          content: "";
          width: 8px; height: 8px;
          border-radius: 50%;
          background: var(--tone);
        }
        .cg-stat-strong { --tone: var(--cg-strong); }
        .cg-stat-mod    { --tone: var(--cg-moderate); }
        .cg-stat-risk   { --tone: var(--cg-risk); }
        .cg-stat-lbl { margin-top: 8px; font-size: 11px; }
        .cg-stat-thresh {
          margin-top: 2px;
          font-size: 11px;
          color: var(--cg-ink-3);
          font-variant-numeric: tabular-nums;
        }

        .cg-val-row {
          display: grid;
          grid-template-columns: 120px minmax(0, 1fr);
          align-items: baseline;
          gap: 8px;
          padding: 8px 0;
          border-bottom: 1px solid var(--cg-line);
        }
        .cg-val-row:last-child { border-bottom: 0; }
        .cg-val-value {
          font-size: 15px;
          font-weight: 600;
          color: var(--cg-ink);
          font-variant-numeric: tabular-nums;
        }
        .cg-val-valid, .cg-val-pass, .cg-val-valid-run,
        .cg-val-pass-with-limits, .cg-val-limited,
        .cg-val-invalid, .cg-val-fail, .cg-val-blocked {
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }
        .cg-val-valid::before, .cg-val-pass::before, .cg-val-valid-run::before,
        .cg-val-pass-with-limits::before, .cg-val-limited::before,
        .cg-val-invalid::before, .cg-val-fail::before, .cg-val-blocked::before {
          content: "";
          width: 8px; height: 8px; flex: none;
          border-radius: 50%;
          background: var(--tone);
        }
        .cg-val-valid, .cg-val-pass, .cg-val-valid-run { --tone: var(--cg-strong); }
        .cg-val-pass-with-limits, .cg-val-limited { --tone: var(--cg-moderate); }
        .cg-val-invalid, .cg-val-fail, .cg-val-blocked { --tone: var(--cg-risk); }
        .cg-val-sub {
          font-size: 12px;
          font-weight: 500;
          color: var(--cg-ink-3);
          margin-inline-start: 8px;
        }

        /* Canvas */
        .cg-canvas {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 380px;
          gap: 16px;
          min-height: 0;
        }
        .cg-grid-wrap {
          border-radius: var(--sy-r-card);
          padding: 18px 20px 20px;
          overflow: auto;
          min-height: 0;
          scrollbar-width: thin;
          scrollbar-color: var(--cg-line-2) transparent;
        }
        .cg-grid-wrap::-webkit-scrollbar, .cg-drill::-webkit-scrollbar { width: 6px; height: 6px; }
        .cg-grid-wrap::-webkit-scrollbar-thumb, .cg-drill::-webkit-scrollbar-thumb { background: var(--cg-line-2); border-radius: 999px; }

        .cg-frame-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          min-height: 40px;
          margin-bottom: 14px;
          padding-bottom: 12px;
          border-bottom: 1px solid var(--cg-line);
        }
        .cg-frame-id { display: flex; gap: 10px; min-width: 0; font-variant-numeric: tabular-nums; }
        .cg-frame-id-strong { color: var(--cg-ink); }
        .cg-frame-id-sep { color: var(--cg-faint); }
        .cg-frame-status {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 4px 10px;
          border-radius: var(--sy-r-ctl);
          background: var(--cg-well);
          color: var(--cg-ink);
          letter-spacing: 0;
          text-transform: none;
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
        }
        .cg-frame-status::before {
          content: "";
          width: 7px; height: 7px;
          border-radius: 50%;
          background: var(--cg-accent);
        }

        .cg-groups { display: flex; flex-direction: column; gap: 22px; }
        .cg-group-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
        .cg-group-id { color: var(--cg-ink); }
        .cg-group-name { color: var(--cg-ink-3); letter-spacing: 0; text-transform: none; font-weight: 600; font-size: 13px; }
        .cg-group-count { color: var(--cg-ink-3); letter-spacing: 0; text-transform: none; font-weight: 500; font-size: 12px; }
        .cg-group-rule { flex: 1; height: 1px; background: var(--cg-line); }

        .cg-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
          gap: 10px;
        }
        @media (max-width: 1100px) {
          .cg-canvas { grid-template-columns: minmax(0, 1fr) 320px; }
          .cg-hero { grid-template-columns: minmax(0, 1fr); }
        }
        @media (max-width: 960px) {
          .cg-root { inset-inline-start: 0; }
        }
        @media (max-width: 820px) {
          .cg-grid { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
          .cg-canvas { grid-template-columns: minmax(0, 1fr); }
          .cg-topbar { grid-template-columns: minmax(0, 1fr); }
          .cg-session-picker, .cg-run-meta { justify-self: start; }
          .cg-select { min-width: 0; width: 100%; }
          /* Stacked layout: let the page scroll instead of squeezing rows into one viewport */
          .cg-root { overflow-y: auto; }
          .cg-shell { height: auto; min-height: 100%; grid-template-rows: none; grid-auto-rows: auto; }
        }
        /* Phones: 16px fields so iOS doesn't zoom; 44px hit areas on touch */
        @media (max-width: 760px) { .cg-select { font-size: 16px; } }
        @media (pointer: coarse) { .cg-select { min-height: 44px; } }

        /* Dimension cell: a tile (22px) whose state shows as a dot + meter */
        .cg-cell {
          --c: var(--cg-moderate);
          position: relative;
          overflow: hidden;
          background: var(--cg-cell-1);
          border: 1px solid var(--cg-line);
          border-radius: var(--sy-r-tile);
          padding: 12px 14px 12px;
          min-height: 118px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          cursor: pointer;
          text-align: start;
          color: var(--cg-ink);
          font: inherit;
          transition: transform .35s var(--sy-ease);
        }
        @media (hover: hover) {
          .cg-cell:hover { transform: translateY(-3px); background: var(--cg-cell-2); border-color: var(--cg-line-2); }
        }
        .cg-cell:active { transform: translateY(-1px); }
        .cg-cell:focus-visible { outline: 2px solid var(--sy-text); outline-offset: 2px; }
        .cg-cell.is-selected {
          background: var(--cg-cell-2);
          border-color: var(--cg-select);
          box-shadow: inset 0 0 0 1px var(--cg-select);
        }
        .cg-cell.is-hidden { opacity: .6; }
        .cg-cell.is-hidden:hover { transform: none; }

        /* entrance — staggered fade-up driven by inline animationDelay */
        .cg-cell-in {
          opacity: 0;
          animation: cgCellIn .55s var(--sy-ease) forwards;
        }
        @keyframes cgCellIn {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .cg-fade-in { animation: cgFadeIn .6s var(--sy-ease) both; }
        @keyframes cgFadeIn {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .cg-cell, .cg-cell-in, .cg-fade-in, .cg-skel { animation: none !important; transition: none !important; }
          .cg-cell-in { opacity: 1; transform: none; }
          .cg-cell:hover { transform: none; }
        }
        .cg-cell-skel { cursor: default; pointer-events: none; }
        .cg-cell-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
        .cg-cell-id {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: .04em;
          color: var(--cg-ink-3);
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .cg-cell-id::before {
          content: "";
          width: 7px; height: 7px;
          border-radius: 50%;
          background: var(--c);
        }
        .cg-cell-method {
          font-size: 10.5px;
          font-weight: 700;
          color: var(--cg-ink-3);
          padding: 2px 8px;
          background: var(--cg-well);
          border-radius: var(--sy-r-ctl);
        }
        .cg-cell-name {
          font-size: 14px;
          font-weight: 600;
          line-height: 1.25;
          letter-spacing: -0.01em;
          color: var(--cg-ink);
        }
        .cg-cell-score-row { display: flex; align-items: baseline; gap: 8px; margin-top: auto; }
        .cg-cell-score {
          font-size: 28px;
          font-weight: 600;
          line-height: 1;
          letter-spacing: -0.02em;
          color: var(--cg-ink);
          font-variant-numeric: tabular-nums;
        }
        .cg-cell-conf { font-size: 11.5px; font-weight: 600; color: var(--cg-ink-3); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .cg-cell-hidden-stamp {
          font-size: 11.5px;
          font-weight: 600;
          color: var(--cg-ink-3);
          border: 1px dashed var(--cg-line-2);
          border-radius: 10px;
          padding: 3px 10px;
        }
        .cg-cell-bar {
          height: 6px;
          background: var(--cg-well);
          border-radius: var(--sy-r-ctl);
          position: relative;
          overflow: hidden;
        }
        .cg-cell-bar-fill {
          position: absolute;
          top: 0; bottom: 0;
          inset-inline-start: 0;
          border-radius: var(--sy-r-ctl);
        }

        /* Drilldown */
        .cg-drill {
          border-radius: var(--sy-r-card);
          padding: 20px;
          overflow: auto;
          min-height: 0;
          scrollbar-width: thin;
          scrollbar-color: var(--cg-line-2) transparent;
        }
        .cg-drill-empty { text-align: center; padding: 56px 16px; color: var(--cg-ink-3); }
        .cg-drill-empty-ico { font-size: 28px; color: var(--cg-ink-3); opacity: .7; margin-bottom: 12px; }
        .cg-drill-empty-title { font-size: 16px; font-weight: 600; color: var(--cg-ink); margin-bottom: 6px; }
        .cg-drill-empty-sub { font-size: 13px; line-height: 1.5; color: var(--cg-ink-3); max-width: 300px; margin: 0 auto; }

        .cg-drill-head { padding-bottom: 16px; border-bottom: 1px solid var(--cg-line); margin-bottom: 16px; }
        .cg-drill-id {
          display: inline-flex;
          padding: 3px 10px;
          border-radius: var(--sy-r-ctl);
          background: var(--cg-well);
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: .04em;
          color: var(--cg-ink);
          margin-bottom: 8px;
        }
        .cg-drill-name { font-size: 22px; font-weight: 600; line-height: 1.2; letter-spacing: -0.02em; color: var(--cg-ink); }
        .cg-drill-domain { margin-top: 6px; font-size: 12.5px; color: var(--cg-ink-3); }

        .cg-drill-score { display: flex; align-items: baseline; gap: 8px; margin-bottom: 18px; }
        .cg-drill-score-num {
          font-size: 56px;
          font-weight: 600;
          line-height: .95;
          letter-spacing: -0.03em;
          color: var(--cg-ink);
          font-variant-numeric: tabular-nums;
        }
        .cg-drill-score-unit { font-size: 12.5px; color: var(--cg-ink-3); }

        .cg-drill-kv {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
          margin: 0 0 20px;
        }
        .cg-drill-kv > div { background: var(--cg-well); border-radius: 14px; padding: 10px 12px; min-width: 0; }
        .cg-drill-kv dt { font-size: 11px; margin-bottom: 4px; }
        .cg-drill-kv dd {
          margin: 0;
          font-size: 13.5px;
          font-weight: 600;
          color: var(--cg-ink);
          font-variant-numeric: tabular-nums;
          overflow-wrap: anywhere;
        }

        .cg-drill-section-label { margin-bottom: 10px; }
        .cg-drill-facets { list-style: none; display: flex; flex-direction: column; gap: 8px; padding: 0; margin: 0; }
        .cg-drill-facets li {
          display: grid;
          grid-template-columns: 120px minmax(0, 1fr) 40px;
          align-items: center;
          gap: 10px;
        }
        .cg-facet-id {
          font-size: 12px;
          font-weight: 600;
          color: var(--cg-ink-2);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .cg-facet-bar {
          height: 8px;
          background: var(--cg-well);
          border-radius: var(--sy-r-ctl);
          position: relative;
          overflow: hidden;
        }
        .cg-facet-bar-fill {
          position: absolute;
          top: 0; bottom: 0;
          inset-inline-start: 0;
          border-radius: var(--sy-r-ctl);
          background: var(--cg-strong);
        }
        .cg-facet-num {
          font-size: 12.5px;
          font-weight: 600;
          color: var(--cg-ink);
          text-align: end;
          font-variant-numeric: tabular-nums;
        }
        .cg-drill-empty-facets {
          font-size: 12.5px;
          color: var(--cg-ink-3);
          text-align: center;
          padding: 14px;
          border: 1px dashed var(--cg-line-2);
          border-radius: 14px;
        }

        /* Empty states (DESIGN §9.9) */
        .cg-empty { padding: 72px 24px; text-align: center; }
        .cg-empty-title { font-size: 17px; font-weight: 600; color: var(--cg-ink); margin-bottom: 6px; }
        .cg-empty-sub { font-size: 13px; color: var(--cg-ink-3); max-width: 420px; margin: 0 auto 10px; }
        .cg-empty-hint { font-size: 12.5px; color: var(--cg-ink-3); }

        /* Skeleton */
        .cg-skel {
          background: var(--cg-well);
          border-radius: 14px;
          animation: cgShimmer 1.6s ease-in-out infinite;
        }
        @keyframes cgShimmer {
          0%, 100% { opacity: 1; }
          50%      { opacity: .5; }
        }

        /* Bottom bar */
        .cg-bottombar {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
          align-items: center;
          gap: 12px;
          min-height: 44px;
          padding: 6px 18px;
          border-radius: var(--sy-r-ctl);
          font-size: 12.5px;
          color: var(--cg-ink-3);
          font-variant-numeric: tabular-nums;
        }
        .cg-bottom-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .cg-bottom-center { justify-self: center; color: var(--cg-ink-2); }
        .cg-bottom-right { justify-self: end; }
        .cg-bottom-link {
          color: var(--cg-ink);
          font-weight: 600;
          text-decoration: underline;
          text-decoration-color: var(--cg-line-2);
          text-underline-offset: 3px;
        }
        .cg-bottom-link:hover { text-decoration-color: currentColor; }
        .cg-clock { color: var(--cg-ink); font-weight: 600; }
      
        /* Arabic glyphs read smaller than Latin at the same size: lift every sub-13.5px label */
        html[lang="ar"] .cg-tile-label,
        html[lang="ar"] .cg-picker-label,
        html[lang="ar"] .cg-composite-cap,
        html[lang="ar"] .cg-stat-lbl,
        html[lang="ar"] .cg-val-label,
        html[lang="ar"] .cg-drill-section-label,
        html[lang="ar"] .cg-drill-kv dt,
        html[lang="ar"] .cg-group-head,
        html[lang="ar"] .cg-frame-header { font-size: 13.5px; }
        html[lang="ar"] .cg-brand-sub { font-size: 14px; }
        html[lang="ar"] .cg-picker-loading { font-size: 14px; }
        html[lang="ar"] .cg-select { font-size: 14px; }
        html[lang="ar"] .cg-run-meta { font-size: 14px; }
        html[lang="ar"] .cg-live { font-size: 13.5px; }
        html[lang="ar"] .cg-composite-cap { font-size: 14px; }
        html[lang="ar"] .cg-composite-sub { font-size: 14px; }
        html[lang="ar"] .cg-stat-lbl { font-size: 13.5px; }
        html[lang="ar"] .cg-stat-thresh { font-size: 13.5px; }
        html[lang="ar"] .cg-val-sub { font-size: 13.5px; }
        html[lang="ar"] .cg-frame-status { font-size: 13.5px; }
        html[lang="ar"] .cg-group-name { font-size: 14px; }
        html[lang="ar"] .cg-group-count { font-size: 13.5px; }
        html[lang="ar"] .cg-cell-id { font-size: 13.5px; }
        html[lang="ar"] .cg-cell-method { font-size: 13.5px; }
        html[lang="ar"] .cg-cell-conf { font-size: 13.5px; }
        html[lang="ar"] .cg-cell-hidden-stamp { font-size: 13.5px; }
        html[lang="ar"] .cg-drill-empty-sub { font-size: 14px; }
        html[lang="ar"] .cg-drill-id { font-size: 13.5px; }
        html[lang="ar"] .cg-drill-domain { font-size: 14px; }
        html[lang="ar"] .cg-drill-score-unit { font-size: 14px; }
        html[lang="ar"] .cg-drill-kv dt { font-size: 13.5px; }
        html[lang="ar"] .cg-facet-id { font-size: 13.5px; }
        html[lang="ar"] .cg-facet-num { font-size: 14px; }
        html[lang="ar"] .cg-drill-empty-facets { font-size: 14px; }
        html[lang="ar"] .cg-empty-sub { font-size: 14px; }
        html[lang="ar"] .cg-empty-hint { font-size: 14px; }
        html[lang="ar"] .cg-bottombar { font-size: 14px; }
      `}</style>
    </div>
  );
}
