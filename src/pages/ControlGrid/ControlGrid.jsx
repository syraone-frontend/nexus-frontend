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
      {/* sweeping reflection — sits above the background, below the content */}
      <span className="cg-cell-sweep" aria-hidden="true" />
      {/* corner glints (TL/BR) — light up on hover */}
      <span className="cg-cell-glint cg-cell-glint-tl" aria-hidden="true" />
      <span className="cg-cell-glint cg-cell-glint-br" aria-hidden="true" />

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
      <div className="cg-layer cg-layer-grain" />
      <div className="cg-layer cg-layer-grid" />
      <div className="cg-layer cg-layer-vignette" />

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
        /* Imports happen at app load; IBM Plex + Instrument Serif are assumed
           to be available project-wide. If not, the fallbacks are acceptable. */

        /* BUG-57: the grid was hard-coded dark, so light mode showed a black
           page. Colours are tokens: dark keeps the original values, light
           (html:not(.dark)) maps to the app surfaces with >=4.5:1 text. */
        .cg-root {
          --cg-bg: #07080C;
          --cg-panel: #0A0B11;
          --cg-panel-2: #0E1018;
          --cg-cell-1: #11141C;
          --cg-cell-2: #14171F;
          --cg-cell-3: #16191F;
          --cg-ink: #F2F3F8;
          --cg-ink-2: #C8CBD6;
          --cg-ink-3: #8389A0;
          --cg-ink-4: #525873;
          --cg-sep: #2E3245;
          --cg-line: rgba(255,255,255,0.07);
          --cg-line-2: rgba(255,255,255,0.12);
          --cg-line-3: rgba(255,255,255,0.22);
          --cg-tint-1: rgba(255,255,255,0.02);
          --cg-tint-2: rgba(255,255,255,0.04);
          --cg-tint-3: rgba(255,255,255,0.06);
          --cg-accent: #4DE5D2;
          --cg-strong: #6BE89A;
          --cg-moderate: #FFC857;
          --cg-risk: #FF9356;
          --cg-red: #FF5370;
          --cg-violet: #B58CFF;
          --cg-head-top: rgba(20,23,31,.6);
          --cg-head-bottom: rgba(10,11,17,.4);
          --cg-scrim: rgba(10,11,17,.55);
          --cg-vignette: rgba(0,0,0,.55);
        }
        html:not(.dark) .cg-root {
          --cg-bg: var(--surface-base);
          --cg-panel: var(--surface-raised);
          --cg-panel-2: var(--surface-elevated);
          --cg-cell-1: #F4F7F9;
          --cg-cell-2: #FFFFFF;
          --cg-cell-3: #FFFFFF;
          --cg-ink: #1A2332;
          --cg-ink-2: #334457;
          --cg-ink-3: #4E5E72;
          --cg-ink-4: #5A6B7D;
          --cg-sep: #B9C4CF;
          --cg-line: rgba(26,35,50,0.10);
          --cg-line-2: rgba(26,35,50,0.16);
          --cg-line-3: rgba(26,35,50,0.28);
          --cg-tint-1: rgba(26,35,50,0.02);
          --cg-tint-2: rgba(26,35,50,0.04);
          --cg-tint-3: rgba(26,35,50,0.06);
          --cg-accent: #0F7468;
          --cg-strong: #1C7049;
          --cg-moderate: #8A5208;
          --cg-risk: #A6461A;
          --cg-red: #B3261E;
          --cg-violet: #5B3FB5;
          --cg-head-top: rgba(244,247,249,.9);
          --cg-head-bottom: rgba(237,241,244,.7);
          --cg-scrim: rgba(237,241,244,.7);
          --cg-vignette: rgba(26,35,50,.10);
        }

        .cg-root {
          position: fixed;
          top: 64px;
          left: 248px;
          right: 0;
          bottom: 0;
          background: var(--cg-bg);
          color: var(--cg-ink);
          font-family: "IBM Plex Sans", -apple-system, system-ui, sans-serif;
          font-size: 14px;
          line-height: 1.4;
          -webkit-font-smoothing: antialiased;
          overflow: hidden;
          z-index: 5;
        }

        /* Atmospheric layers */
        .cg-layer { position: absolute; inset: 0; pointer-events: none; }
        .cg-layer-grain {
          z-index: 2;
          opacity: 0.05;
          mix-blend-mode: overlay;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
        }
        .cg-layer-grid {
          z-index: 1;
          background-image:
            linear-gradient(to right, var(--cg-tint-2) 1px, transparent 1px),
            linear-gradient(to bottom, var(--cg-tint-2) 1px, transparent 1px);
          background-size: 64px 64px;
          mask-image: radial-gradient(ellipse at center, black 30%, transparent 80%);
          -webkit-mask-image: radial-gradient(ellipse at center, black 30%, transparent 80%);
        }
        .cg-layer-vignette {
          z-index: 2;
          background:
            radial-gradient(ellipse at top left, color-mix(in srgb, var(--cg-accent) 6%, transparent), transparent 50%),
            radial-gradient(ellipse at bottom right, color-mix(in srgb, var(--cg-violet) 5%, transparent), transparent 60%),
            radial-gradient(ellipse at center, transparent 30%, var(--cg-vignette) 100%);
        }

        .cg-shell {
          position: relative;
          z-index: 10;
          height: 100%;
          display: grid;
          grid-template-rows: 56px auto 1fr 40px;
        }

        /* Top bar */
        .cg-topbar {
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          align-items: center;
          padding: 0 24px;
          gap: 24px;
          border-bottom: 1px solid var(--cg-line);
          background: linear-gradient(to bottom, var(--cg-head-top), var(--cg-head-bottom));
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
        }
        .cg-brand {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .cg-brand-mark {
          width: 26px;
          height: 26px;
          border-radius: 50%;
          border: 1px solid var(--cg-line-3);
          background:
            radial-gradient(circle at 30% 30%, var(--cg-accent) 0%, transparent 45%),
            radial-gradient(circle at 70% 60%, var(--cg-violet) 0%, transparent 45%),
            var(--cg-panel-2);
          box-shadow: 0 0 12px color-mix(in srgb, var(--cg-accent) 25%, transparent);
        }
        .cg-brand-name {
          font-family: "Instrument Serif", "Times New Roman", serif;
          font-size: 22px;
          letter-spacing: 0.01em;
        }
        .cg-brand-divider {
          width: 1px;
          height: 18px;
          background: var(--cg-line-2);
        }
        .cg-brand-sub {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 10px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--cg-ink-3);
        }

        .cg-session-picker {
          display: flex;
          align-items: center;
          gap: 12px;
          justify-self: center;
        }
        .cg-picker-label {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 10px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--cg-ink-3);
        }
        .cg-picker-loading {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 11px;
          color: var(--cg-ink-3);
        }
        .cg-select {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 11px;
          letter-spacing: 0.06em;
          color: var(--cg-ink);
          background: var(--cg-panel-2);
          border: 1px solid var(--cg-line-2);
          padding: 7px 12px;
          border-radius: 2px;
          min-width: 360px;
          appearance: none;
          cursor: pointer;
          transition: border-color .2s;
        }
        .cg-select:hover { border-color: var(--cg-accent); }
        .cg-select:focus { outline: none; border-color: var(--cg-accent); box-shadow: 0 0 0 1px color-mix(in srgb, var(--cg-accent) 40%, transparent); }
        .cg-select option { background: var(--cg-panel-2); color: var(--cg-ink); }

        .cg-run-meta {
          justify-self: end;
          display: flex;
          align-items: center;
          gap: 10px;
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 10.5px;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--cg-ink-3);
        }
        .cg-meta-k { color: var(--cg-ink-4); }
        .cg-meta-v { color: var(--cg-ink); }
        .cg-meta-sep { color: var(--cg-sep); }
        .cg-live {
          color: var(--cg-strong);
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .cg-live::before {
          content: "";
          width: 7px; height: 7px;
          border-radius: 50%;
          background: var(--cg-strong);
          box-shadow: 0 0 6px var(--cg-strong);
          animation: cgPulse 2.4s ease-out infinite;
        }
        @keyframes cgPulse {
          0%   { box-shadow: 0 0 0 0 color-mix(in srgb, var(--cg-strong) 60%, transparent); }
          70%  { box-shadow: 0 0 0 7px color-mix(in srgb, var(--cg-strong) 0%, transparent); }
          100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--cg-strong) 0%, transparent); }
        }

        /* Hero */
        .cg-hero {
          display: grid;
          grid-template-columns: 1.15fr 1.3fr 1.1fr;
          gap: 1px;
          background: var(--cg-line);
          border-bottom: 1px solid var(--cg-line);
          padding: 0;
        }
        .cg-tile {
          background: var(--cg-panel);
          padding: 22px 28px;
          position: relative;
        }
        .cg-tile-label {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 9.5px;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: var(--cg-ink-4);
          margin-bottom: 12px;
        }
        .cg-tile-composite { }
        .cg-composite {
          display: flex;
          align-items: baseline;
          gap: 8px;
        }
        .cg-composite-num {
          font-family: "Instrument Serif", "Times New Roman", serif;
          font-size: 82px;
          line-height: 0.85;
          letter-spacing: -0.04em;
          font-feature-settings: "tnum" 1;
          background: linear-gradient(135deg, var(--cg-ink) 30%, var(--cg-accent) 100%);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
        .cg-composite-unit {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 13px;
          color: var(--cg-ink-3);
          letter-spacing: 0.06em;
        }
        .cg-composite-cap {
          margin-top: 4px;
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 9.5px;
          text-transform: uppercase;
          letter-spacing: 0.16em;
          color: var(--cg-ink-4);
        }
        .cg-composite-bar {
          margin-top: 14px;
          height: 2px;
          background: var(--cg-line);
          position: relative;
          overflow: hidden;
        }
        .cg-composite-bar-fill {
          position: absolute;
          inset: 0 auto 0 0;
          background: linear-gradient(to right, var(--cg-accent), var(--cg-violet));
          box-shadow: 0 0 12px color-mix(in srgb, var(--cg-accent) 50%, transparent);
          transition: width .5s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .cg-composite-sub {
          margin-top: 10px;
          display: flex;
          justify-content: space-between;
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 10px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--cg-ink-3);
        }

        .cg-stat-row {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1px;
          background: var(--cg-line);
          border: 1px solid var(--cg-line);
        }
        .cg-stat {
          background: var(--cg-panel);
          padding: 14px 10px 12px;
          text-align: center;
        }
        .cg-stat-num {
          font-family: "Instrument Serif", serif;
          font-size: 38px;
          line-height: 1;
          font-feature-settings: "tnum" 1;
        }
        .cg-stat-strong { color: var(--cg-strong); }
        .cg-stat-mod    { color: var(--cg-moderate); }
        .cg-stat-risk   { color: var(--cg-risk); }
        .cg-stat-lbl {
          margin-top: 8px;
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 9px;
          text-transform: uppercase;
          letter-spacing: 0.18em;
          color: var(--cg-ink-3);
        }
        .cg-stat-thresh {
          margin-top: 3px;
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 8.5px;
          letter-spacing: 0.12em;
          color: var(--cg-ink-4);
        }

        .cg-val-row {
          display: grid;
          grid-template-columns: 110px 1fr;
          align-items: baseline;
          padding: 6px 0;
          border-bottom: 1px dashed var(--cg-line);
        }
        .cg-val-row:last-child { border-bottom: 0; }
        .cg-val-label {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 9.5px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--cg-ink-4);
        }
        .cg-val-value {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 16px;
          color: var(--cg-ink);
          letter-spacing: 0.03em;
        }
        .cg-val-valid, .cg-val-pass, .cg-val-valid-run {
          color: var(--cg-strong);
        }
        .cg-val-pass-with-limits, .cg-val-limited {
          color: var(--cg-moderate);
        }
        .cg-val-invalid, .cg-val-fail, .cg-val-blocked {
          color: var(--cg-red);
        }
        .cg-val-sub {
          font-size: 10px;
          color: var(--cg-ink-3);
          margin-left: 8px;
          letter-spacing: 0.06em;
        }

        /* Canvas */
        .cg-canvas {
          display: grid;
          grid-template-columns: 1fr 380px;
          gap: 1px;
          background: var(--cg-line);
          overflow: hidden;
          min-height: 0;
        }
        .cg-grid-wrap {
          background: var(--cg-bg);
          padding: 22px 28px 20px;
          overflow: auto;
          scrollbar-width: thin;
          scrollbar-color: var(--cg-line-3) transparent;
        }
        .cg-grid-wrap::-webkit-scrollbar { width: 6px; height: 6px; }
        .cg-grid-wrap::-webkit-scrollbar-thumb { background: var(--cg-line-3); border-radius: 2px; }

        .cg-frame-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 18px;
          padding-bottom: 12px;
          border-bottom: 1px dashed var(--cg-line);
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 10px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
        }
        .cg-frame-id {
          display: flex;
          gap: 10px;
          color: var(--cg-ink-3);
        }
        .cg-frame-id-strong { color: var(--cg-ink); }
        .cg-frame-id-sep { color: var(--cg-sep); }
        .cg-frame-status {
          color: var(--cg-accent);
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }
        .cg-frame-status::before {
          content: "";
          width: 6px; height: 6px;
          background: var(--cg-accent);
          border-radius: 50%;
          box-shadow: 0 0 6px var(--cg-accent);
        }

        .cg-groups {
          display: flex;
          flex-direction: column;
          gap: 22px;
        }
        .cg-group { }
        .cg-group-head {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 12px;
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 9.5px;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: var(--cg-ink-3);
        }
        .cg-group-id { color: var(--cg-ink); }
        .cg-group-name { color: var(--cg-ink-3); }
        .cg-group-count { color: var(--cg-ink-4); }
        .cg-group-rule {
          flex: 1;
          height: 1px;
          background: var(--cg-line);
        }

        .cg-grid {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 8px;
        }
        @media (max-width: 1400px) {
          .cg-grid { grid-template-columns: repeat(4, 1fr); }
        }
        @media (max-width: 1100px) {
          .cg-grid { grid-template-columns: repeat(3, 1fr); }
          .cg-canvas { grid-template-columns: 1fr 320px; }
          .cg-hero { grid-template-columns: 1fr; }
        }
        @media (max-width: 820px) {
          .cg-grid { grid-template-columns: repeat(2, 1fr); }
          .cg-canvas { grid-template-columns: 1fr; }
          .cg-root { left: 0; }
        }

        .cg-cell {
          --c: var(--cg-moderate);
          position: relative;
          overflow: hidden;
          background:
            linear-gradient(135deg,
              color-mix(in srgb, var(--c) 14%, transparent),
              color-mix(in srgb, var(--c) 4%, transparent) 60%,
              transparent),
            var(--cg-cell-1);
          border: 1px solid color-mix(in srgb, var(--c) 22%, var(--cg-line));
          padding: 12px 12px 10px;
          min-height: 108px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          cursor: pointer;
          text-align: left;
          color: var(--cg-ink);
          font: inherit;
          transform: translateY(0);
          transition:
            transform .35s cubic-bezier(0.16, 1, 0.3, 1),
            border-color .35s,
            box-shadow .45s,
            background .35s;
        }
        .cg-cell:hover {
          transform: translateY(-3px) scale(1.012);
          border-color: var(--c);
          background:
            linear-gradient(135deg,
              color-mix(in srgb, var(--c) 22%, transparent),
              color-mix(in srgb, var(--c) 8%, transparent) 60%,
              transparent),
            var(--cg-cell-2);
          box-shadow:
            0 0 0 1px color-mix(in srgb, var(--c) 35%, transparent),
            0 0 28px color-mix(in srgb, var(--c) 45%, transparent),
            0 0 80px color-mix(in srgb, var(--c) 22%, transparent),
            0 18px 40px -20px color-mix(in srgb, var(--c) 50%, transparent);
          z-index: 3;
        }
        .cg-cell:hover .cg-cell-score {
          transform: scale(1.06);
          text-shadow:
            0 0 8px color-mix(in srgb, var(--c) 90%, transparent),
            0 0 32px color-mix(in srgb, var(--c) 60%, transparent),
            0 0 64px color-mix(in srgb, var(--c) 35%, transparent);
        }
        .cg-cell:hover .cg-cell-glint-tl,
        .cg-cell:hover .cg-cell-glint-br {
          opacity: 1;
        }
        .cg-cell:hover .cg-cell-sweep {
          transform: translateX(220%) skewX(-18deg);
        }
        .cg-cell:active {
          transform: translateY(-1px) scale(0.99);
          transition-duration: .12s;
        }
        .cg-cell.is-selected {
          border-color: var(--c);
          background:
            linear-gradient(135deg,
              color-mix(in srgb, var(--c) 24%, transparent),
              color-mix(in srgb, var(--c) 9%, transparent) 60%,
              transparent),
            var(--cg-cell-3);
          box-shadow:
            inset 0 0 0 1px var(--c),
            inset 0 0 22px color-mix(in srgb, var(--c) 18%, transparent),
            0 0 40px color-mix(in srgb, var(--c) 60%, transparent),
            0 0 100px color-mix(in srgb, var(--c) 28%, transparent);
          animation: cgSelectPulse 2.4s ease-out infinite;
        }
        .cg-cell.is-selected .cg-cell-glint-tl,
        .cg-cell.is-selected .cg-cell-glint-br {
          opacity: 1;
        }
        .cg-cell.is-hidden {
          opacity: 0.45;
          filter: grayscale(0.6);
        }
        .cg-cell.is-hidden:hover {
          transform: none;
          box-shadow: none;
          opacity: 0.55;
        }

        /* sweeping reflection — starts off-screen left, slides across on hover */
        .cg-cell-sweep {
          position: absolute;
          top: 0;
          left: -60%;
          width: 50%;
          height: 100%;
          pointer-events: none;
          background: linear-gradient(
            105deg,
            transparent,
            color-mix(in srgb, var(--c) 18%, transparent) 40%,
            color-mix(in srgb, white 14%, transparent) 50%,
            color-mix(in srgb, var(--c) 18%, transparent) 60%,
            transparent);
          transform: translateX(0) skewX(-18deg);
          transition: transform 1.1s cubic-bezier(0.2, 0.7, 0.2, 1);
          z-index: 1;
          mix-blend-mode: screen;
        }

        /* corner glints — small TL/BR diagonals that light up on hover/select */
        .cg-cell-glint {
          position: absolute;
          width: 14px;
          height: 14px;
          pointer-events: none;
          opacity: 0;
          transition: opacity .35s ease-out;
          z-index: 2;
        }
        .cg-cell-glint-tl {
          top: 5px; left: 5px;
          border-top: 1px solid var(--c);
          border-left: 1px solid var(--c);
          box-shadow: -2px -2px 8px color-mix(in srgb, var(--c) 60%, transparent);
        }
        .cg-cell-glint-br {
          bottom: 5px; right: 5px;
          border-bottom: 1px solid var(--c);
          border-right: 1px solid var(--c);
          box-shadow: 2px 2px 8px color-mix(in srgb, var(--c) 60%, transparent);
        }

        /* entrance — staggered fade-up driven by inline animationDelay */
        .cg-cell-in {
          opacity: 0;
          transform: translateY(14px);
          animation: cgCellIn .7s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes cgCellIn {
          from { opacity: 0; transform: translateY(14px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        @keyframes cgSelectPulse {
          0%   { box-shadow:
                   inset 0 0 0 1px var(--c),
                   inset 0 0 22px color-mix(in srgb, var(--c) 18%, transparent),
                   0 0 40px color-mix(in srgb, var(--c) 60%, transparent),
                   0 0 100px color-mix(in srgb, var(--c) 28%, transparent); }
          50%  { box-shadow:
                   inset 0 0 0 1px var(--c),
                   inset 0 0 28px color-mix(in srgb, var(--c) 28%, transparent),
                   0 0 56px color-mix(in srgb, var(--c) 75%, transparent),
                   0 0 130px color-mix(in srgb, var(--c) 38%, transparent); }
          100% { box-shadow:
                   inset 0 0 0 1px var(--c),
                   inset 0 0 22px color-mix(in srgb, var(--c) 18%, transparent),
                   0 0 40px color-mix(in srgb, var(--c) 60%, transparent),
                   0 0 100px color-mix(in srgb, var(--c) 28%, transparent); }
        }

        /* tile entrance fade-up */
        .cg-fade-in {
          animation: cgFadeIn .8s cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        @keyframes cgFadeIn {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        @media (prefers-reduced-motion: reduce) {
          .cg-cell, .cg-cell-in, .cg-fade-in,
          .cg-cell.is-selected { animation: none !important; transition: none !important; }
          .cg-cell-in { opacity: 1; transform: none; }
        }
        .cg-cell-skel {
          cursor: default;
          pointer-events: none;
        }
        .cg-cell-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .cg-cell-id {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 9.5px;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--cg-ink-2);
        }
        .cg-cell-method {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 8.5px;
          letter-spacing: 0.1em;
          color: var(--cg-ink-4);
          padding: 1px 5px;
          border: 1px solid var(--cg-line);
          border-radius: 1px;
        }
        .cg-cell-name {
          font-family: "Instrument Serif", serif;
          font-size: 15px;
          line-height: 1.2;
          color: var(--cg-ink);
          letter-spacing: -0.005em;
        }
        .cg-cell-score-row {
          display: flex;
          align-items: baseline;
          gap: 8px;
          margin-top: auto;
        }
        .cg-cell-score {
          font-family: "Instrument Serif", serif;
          font-size: 30px;
          line-height: 1;
          color: var(--c);
          font-feature-settings: "tnum" 1;
          text-shadow: 0 0 18px color-mix(in srgb, var(--c) 40%, transparent);
          display: inline-block;
          transform-origin: left center;
          transition: transform .35s cubic-bezier(0.16, 1, 0.3, 1),
                      text-shadow .45s ease-out;
          will-change: transform;
        }
        /* keep cell content above the sweep + glints */
        .cg-cell-head, .cg-cell-name, .cg-cell-score-row, .cg-cell-bar {
          position: relative;
          z-index: 4;
        }
        .cg-cell-conf {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 8.5px;
          letter-spacing: 0.12em;
          color: var(--cg-ink-3);
          text-transform: uppercase;
        }
        .cg-cell-hidden-stamp {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 10px;
          letter-spacing: 0.18em;
          color: var(--cg-ink-4);
          border: 1px dashed var(--cg-ink-4);
          padding: 3px 8px;
          text-transform: uppercase;
        }
        .cg-cell-bar {
          height: 2px;
          background: var(--cg-line);
          position: relative;
          overflow: hidden;
        }
        .cg-cell-bar-fill {
          position: absolute;
          top: 0; bottom: 0; left: 0;
          transition: width .5s cubic-bezier(0.16, 1, 0.3, 1);
        }

        /* Drilldown */
        .cg-drill {
          background: var(--cg-panel);
          padding: 24px 22px;
          overflow: auto;
          scrollbar-width: thin;
          scrollbar-color: var(--cg-line-3) transparent;
        }
        .cg-drill::-webkit-scrollbar { width: 6px; }
        .cg-drill::-webkit-scrollbar-thumb { background: var(--cg-line-3); border-radius: 2px; }

        .cg-drill-empty {
          text-align: center;
          padding: 60px 16px;
          color: var(--cg-ink-3);
        }
        .cg-drill-empty-ico {
          font-size: 32px;
          color: var(--cg-accent);
          opacity: 0.5;
          margin-bottom: 16px;
        }
        .cg-drill-empty-title {
          font-family: "Instrument Serif", serif;
          font-size: 18px;
          color: var(--cg-ink-2);
          margin-bottom: 8px;
        }
        .cg-drill-empty-sub {
          font-size: 12px;
          line-height: 1.5;
          color: var(--cg-ink-4);
          max-width: 260px;
          margin: 0 auto;
        }

        .cg-drill-head {
          padding-bottom: 18px;
          border-bottom: 1px solid var(--cg-line);
          margin-bottom: 18px;
        }
        .cg-drill-id {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 10px;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: var(--cg-accent);
          margin-bottom: 6px;
        }
        .cg-drill-name {
          font-family: "Instrument Serif", serif;
          font-size: 24px;
          line-height: 1.2;
          color: var(--cg-ink);
          letter-spacing: -0.01em;
        }
        .cg-drill-domain {
          margin-top: 6px;
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 9.5px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: var(--cg-ink-4);
        }

        .cg-drill-score {
          display: flex;
          align-items: baseline;
          gap: 8px;
          margin-bottom: 20px;
        }
        .cg-drill-score-num {
          font-family: "Instrument Serif", serif;
          font-size: 64px;
          line-height: 0.85;
          color: var(--cg-ink);
          letter-spacing: -0.03em;
          font-feature-settings: "tnum" 1;
        }
        .cg-drill-score-unit {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 12px;
          color: var(--cg-ink-3);
          letter-spacing: 0.06em;
        }

        .cg-drill-kv {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1px;
          background: var(--cg-line);
          border: 1px solid var(--cg-line);
          margin-bottom: 22px;
        }
        .cg-drill-kv > div {
          background: var(--cg-panel);
          padding: 10px 12px;
        }
        .cg-drill-kv dt {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 8.5px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: var(--cg-ink-4);
          margin-bottom: 4px;
        }
        .cg-drill-kv dd {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 12px;
          color: var(--cg-ink);
          letter-spacing: 0.02em;
        }

        .cg-drill-section-label {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 9.5px;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: var(--cg-ink-4);
          margin-bottom: 10px;
        }
        .cg-drill-facets {
          list-style: none;
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding: 0;
          margin: 0;
        }
        .cg-drill-facets li {
          display: grid;
          grid-template-columns: 120px 1fr 40px;
          align-items: center;
          gap: 10px;
        }
        .cg-facet-id {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 10px;
          color: var(--cg-ink-2);
          letter-spacing: 0.04em;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .cg-facet-bar {
          height: 3px;
          background: var(--cg-line);
          position: relative;
          overflow: hidden;
        }
        .cg-facet-bar-fill {
          position: absolute;
          top: 0; bottom: 0; left: 0;
          background: linear-gradient(to right, var(--cg-accent), var(--cg-violet));
          box-shadow: 0 0 8px color-mix(in srgb, var(--cg-accent) 40%, transparent);
        }
        .cg-facet-num {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 11px;
          color: var(--cg-ink);
          text-align: right;
          font-feature-settings: "tnum" 1;
        }
        .cg-drill-empty-facets {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 10px;
          color: var(--cg-ink-4);
          text-align: center;
          padding: 14px;
          border: 1px dashed var(--cg-line);
        }

        /* Empty states */
        .cg-empty {
          padding: 80px 24px;
          text-align: center;
        }
        .cg-empty-title {
          font-family: "Instrument Serif", serif;
          font-size: 22px;
          color: var(--cg-ink-2);
          margin-bottom: 8px;
        }
        .cg-empty-sub {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 11px;
          color: var(--cg-ink-3);
          letter-spacing: 0.04em;
          max-width: 420px;
          margin: 0 auto 10px;
        }
        .cg-empty-hint {
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 10px;
          color: var(--cg-ink-4);
          letter-spacing: 0.14em;
          text-transform: uppercase;
        }

        /* Skeleton */
        .cg-skel {
          background: linear-gradient(90deg,
            var(--cg-tint-1) 0%,
            var(--cg-tint-3) 50%,
            var(--cg-tint-1) 100%);
          background-size: 200% 100%;
          animation: cgShimmer 1.6s linear infinite;
          border-radius: 2px;
        }
        @keyframes cgShimmer {
          0%   { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }

        /* Bottom bar */
        .cg-bottombar {
          display: grid;
          grid-template-columns: 1fr auto 1fr;
          align-items: center;
          padding: 0 24px;
          border-top: 1px solid var(--cg-line);
          background: var(--cg-scrim);
          backdrop-filter: blur(8px);
          font-family: "IBM Plex Mono", "IBM Plex Sans Arabic", monospace;
          font-size: 10px;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: var(--cg-ink-3);
        }
        .cg-bottom-left { display: flex; align-items: center; gap: 12px; }
        .cg-bottom-center { justify-self: center; color: var(--cg-ink-2); }
        .cg-bottom-right { justify-self: end; }
        .cg-bottom-link {
          color: var(--cg-accent);
          text-decoration: none;
          transition: color .2s;
        }
        .cg-bottom-link:hover { color: var(--cg-violet); }
        .cg-clock {
          color: var(--cg-ink);
          font-feature-settings: "tnum" 1;
          letter-spacing: 0.08em;
        }
      `}</style>
    </div>
  );
}
