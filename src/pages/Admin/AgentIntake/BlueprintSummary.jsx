import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { INTAKE_CATEGORIES } from '@/constants/intakeCategories';
import './BlueprintSummary.css';

/**
 * BlueprintSummary — rich after-finalize view of the freshly-created draft
 * RoleBlueprint. Shows role header, evidence recap per category, proposed
 * dimensions, excluded dimensions, and next-action CTAs.
 *
 * Props:
 *   blueprintId  UUID of the draft blueprint created by finalize
 *   evidence     raw session.evidence dict (10 category keys)
 *
 * The gate-check is run on-demand (dry-run). After a passing report, the
 * admin can Approve to transition the blueprint to `under_review`.
 */
export default function BlueprintSummary({ blueprintId, evidence = {} }) {
  const navigate = useNavigate();
  const [blueprint, setBlueprint] = useState(null);
  const [bpError, setBpError] = useState(null);
  const [loading, setLoading] = useState(true);

  const [gateReport, setGateReport] = useState(null);
  const [gatePending, setGatePending] = useState(false);
  const [gateError, setGateError] = useState(null);

  const [expandedEvidence, setExpandedEvidence] = useState({});
  const [showExcluded, setShowExcluded] = useState(false);

  // Fetch blueprint detail (including dimensions)
  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!blueprintId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await api.get(`/blueprints/${blueprintId}`);
        if (!cancelled) setBlueprint(res.data);
      } catch (e) {
        if (!cancelled) setBpError(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [blueprintId]);

  const runGates = useCallback(async () => {
    if (!blueprintId) return;
    setGatePending(true);
    setGateError(null);
    try {
      const res = await api.post(`/blueprints/${blueprintId}/gate-check`);
      setGateReport(res.data);
    } catch (e) {
      setGateError(e);
    } finally {
      setGatePending(false);
    }
  }, [blueprintId]);

  const openEditor = useCallback(() => {
    if (!blueprintId) return;
    navigate(`/admin/blueprints/${blueprintId}`);
  }, [blueprintId, navigate]);

  if (loading) {
    return (
      <div className="bps-shell bps-loading" aria-busy="true">
        Loading blueprint&hellip;
      </div>
    );
  }

  if (bpError || !blueprint) {
    return (
      <div className="bps-shell bps-error" role="alert">
        Failed to load blueprint: {bpError?.message ?? 'unknown error'}
      </div>
    );
  }

  const dims = blueprint.dimensions ?? [];
  const proposed = dims.filter((d) => !d.excluded);
  const excluded = dims.filter((d) => d.excluded);
  const confidencePct =
    typeof blueprint.confidence_score === 'number'
      ? `${Math.round(blueprint.confidence_score * 100)}%`
      : '—';

  const customizeDisabled = blueprint.approval_status !== 'approved';

  return (
    <div className="bps-shell">
      {/* ── HEADER ───────────────────────────────────────────── */}
      <section className="bps-header" aria-labelledby="bps-title">
        <div className="bps-header-main">
          <h1 id="bps-title" className="bps-title">
            {blueprint.role_title}
          </h1>
          <div className="bps-meta">
            <span>{blueprint.role_level}</span>
            <span className="bps-dot" aria-hidden="true">·</span>
            <span>{blueprint.job_family}</span>
            <span className="bps-dot" aria-hidden="true">·</span>
            <span>
              Confidence <strong>{confidencePct}</strong>
            </span>
          </div>
        </div>
        <span
          className={`bps-badge bps-badge-${blueprint.approval_status}`}
          aria-label={`Status ${blueprint.approval_status}`}
        >
          {blueprint.approval_status}
        </span>
      </section>

      {/* ── EVIDENCE RECAP ───────────────────────────────────── */}
      <section className="bps-section" aria-labelledby="bps-ev-heading">
        <header className="bps-section-head">
          <h2 id="bps-ev-heading">Evidence recap</h2>
          <span className="bps-section-meta">
            {INTAKE_CATEGORIES.length} categories captured
          </span>
        </header>
        <ul className="bps-ev-list">
          {INTAKE_CATEGORIES.map((cat) => {
            const data = evidence?.[cat.key] ?? null;
            const isOpen = !!expandedEvidence[cat.key];
            return (
              <li key={cat.key} className="bps-ev-row">
                <button
                  type="button"
                  className="bps-ev-toggle"
                  onClick={() =>
                    setExpandedEvidence((e) => ({
                      ...e,
                      [cat.key]: !e[cat.key],
                    }))
                  }
                  aria-expanded={isOpen}
                  aria-controls={`bps-ev-body-${cat.key}`}
                >
                  <span className="bps-ev-caret" aria-hidden="true">
                    {isOpen ? '▾' : '▸'}
                  </span>
                  <span className="bps-ev-name">{cat.name}</span>
                  <span className="bps-ev-summary">
                    {summariseEvidence(data)}
                  </span>
                </button>
                {isOpen && (
                  <pre
                    id={`bps-ev-body-${cat.key}`}
                    className="bps-ev-json"
                  >
                    {JSON.stringify(data ?? {}, null, 2)}
                  </pre>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* ── PROPOSED DIMENSIONS ──────────────────────────────── */}
      <section className="bps-section" aria-labelledby="bps-dim-heading">
        <header className="bps-section-head">
          <h2 id="bps-dim-heading">
            Proposed dimensions ({proposed.length})
          </h2>
        </header>
        {proposed.length === 0 ? (
          <p className="bps-empty">No dimensions proposed.</p>
        ) : (
          <table className="bps-dim-table">
            <thead>
              <tr>
                <th scope="col">Dimension</th>
                <th scope="col">Weight</th>
                <th scope="col">Target</th>
                <th scope="col">Conf.</th>
                <th scope="col">Rationale</th>
              </tr>
            </thead>
            <tbody>
              {proposed.map((d) => (
                <tr key={d.id} data-testid="bps-dim-row">
                  <td className="bps-dim-id">{d.dimension_id}</td>
                  <td>{formatNumber(d.weight, 2)}</td>
                  <td>{d.target_level ?? '—'}</td>
                  <td>
                    {typeof d.confidence === 'number'
                      ? formatNumber(d.confidence, 2)
                      : '—'}
                  </td>
                  <td
                    className="bps-dim-rationale"
                    title={d.rationale ?? ''}
                  >
                    {truncate(d.rationale, 80)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* ── EXCLUDED ─────────────────────────────────────────── */}
      {excluded.length > 0 && (
        <section className="bps-section" aria-labelledby="bps-excl-heading">
          <header className="bps-section-head">
            <button
              type="button"
              className="bps-collapse-btn"
              onClick={() => setShowExcluded((s) => !s)}
              aria-expanded={showExcluded}
            >
              <span className="bps-ev-caret" aria-hidden="true">
                {showExcluded ? '▾' : '▸'}
              </span>
              <h2 id="bps-excl-heading">
                Excluded dimensions ({excluded.length})
              </h2>
            </button>
          </header>
          {showExcluded && (
            <ul className="bps-excl-list">
              {excluded.map((d) => (
                <li key={d.id}>
                  <span className="bps-dim-id">{d.dimension_id}</span>
                  <span className="bps-excl-reason">
                    {d.rationale ?? 'no rationale recorded'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ── INLINE GATE REPORT ───────────────────────────────── */}
      {gateReport && (
        <section
          className="bps-section bps-gate-report"
          aria-labelledby="bps-gate-heading"
        >
          <header className="bps-section-head">
            <h2 id="bps-gate-heading">Validity gate report</h2>
            <span
              className={`bps-gate-verdict ${
                gateReport.overall_passed ? 'pass' : 'fail'
              }`}
            >
              {gateReport.overall_passed ? 'PASS' : 'BLOCKED'} ·{' '}
              {gateReport.validity_tier}
            </span>
          </header>
          <ul className="bps-gate-checks">
            {(gateReport.checks ?? []).map((c) => (
              <li key={c.name} className={c.passed ? 'pass' : 'fail'}>
                <span className="bps-gate-name">{c.name}</span>
                <span className="bps-gate-status">
                  {c.passed ? '✓' : '✗'} {c.severity}
                </span>
                {c.remediation && !c.passed && (
                  <span className="bps-gate-fix">{c.remediation}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {gateError && (
        <div className="bps-inline-error" role="alert">
          Gate check failed: {gateError.message ?? String(gateError)}
        </div>
      )}

      {/* ── NEXT ACTIONS ─────────────────────────────────────── */}
      <footer className="bps-actions" aria-label="Next actions">
        <button
          type="button"
          className="bps-btn bps-btn-primary"
          onClick={runGates}
          disabled={gatePending}
          data-testid="bps-run-gates"
        >
          {gatePending ? 'Running gates…' : 'Run validity gates'}
        </button>
        <button
          type="button"
          className="bps-btn bps-btn-ghost"
          onClick={openEditor}
          data-testid="bps-open-editor"
        >
          Open in editor
        </button>
        <span
          className="bps-btn-wrap"
          title={
            customizeDisabled
              ? 'Available after gates pass'
              : 'Customize the assessment form'
          }
        >
          <button
            type="button"
            className="bps-btn bps-btn-ghost"
            disabled={customizeDisabled}
            onClick={() =>
              navigate(`/admin/blueprints/${blueprintId}/form`)
            }
          >
            Customize form
          </button>
        </span>
      </footer>
    </div>
  );
}

// ── helpers ────────────────────────────────────────────────────
function summariseEvidence(data) {
  if (!data || typeof data !== 'object') return 'not captured';
  const flat = [];
  for (const v of Object.values(data)) {
    if (v === null || v === undefined) continue;
    if (Array.isArray(v)) {
      if (v.length === 0) continue;
      flat.push(v.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(', '));
    } else if (typeof v === 'string') {
      if (v.trim()) flat.push(v);
    } else if (typeof v === 'object') {
      flat.push(JSON.stringify(v));
    } else {
      flat.push(String(v));
    }
  }
  if (flat.length === 0) return 'not captured';
  return truncate(flat.join(' · '), 110);
}

function truncate(str, max) {
  if (!str) return '';
  const s = String(str);
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function formatNumber(n, digits) {
  if (typeof n !== 'number' || Number.isNaN(n)) return '—';
  return n.toFixed(digits);
}
