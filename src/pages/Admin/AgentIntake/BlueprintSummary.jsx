import { useEffect, useState, useCallback, Fragment } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
import { createSessionForm } from '@/api/sessionForms';
import { useIntakeCategories } from '@/constants/intakeCategories';
import { labelOf, truncate, summariseEvidence, formatField, fieldLabel } from './evidenceSummary';
import { toGlossaryKey } from '@/i18n/enumLabel';
import './BlueprintSummary.css';

function humanizeKey(k) {
  return String(k).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}


function ReadableEvidence({ data }) {
  const { t } = useTranslation('admin');
  if (!data || (typeof data === 'object' && !Array.isArray(data) && Object.keys(data).length === 0)) {
    return <div className="bps-ev-empty">{t('agentIntake.summary.noDataCaptured')}</div>;
  }
  if (typeof data !== 'object') {
    return <div className="bps-ev-plain">{String(data)}</div>;
  }
  if (Array.isArray(data)) {
    return (
      <ul className="bps-ev-bullets">
        {data.map((item, i) => (
          <li key={i}>
            {typeof item === 'object' && item !== null ? (
              <ReadableEvidence data={item} />
            ) : (
              String(item)
            )}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <dl className="bps-ev-dl">
      {Object.entries(data).map(([k, v]) => {
        if (v === null || v === undefined || (typeof v === 'string' && !v.trim())) return null;
        if (Array.isArray(v) && v.length === 0) return null;
        const isPrimitive = typeof v !== 'object';
        const primaryLabel = !isPrimitive ? labelOf(v) : null;
        // BUG-56: localised field names and human values (scales, enum codes,
        // years) instead of humanised keys and raw codes.
        const primitiveText = !isPrimitive
          ? null
          : typeof v === 'boolean'
            ? t(v ? 'agentIntake.evidence.yes' : 'agentIntake.evidence.no')
            : formatField(k, v, t, { inline: false });
        return (
          <Fragment key={k}>
            <dt>{fieldLabel(k, t)}</dt>
            <dd>
              {isPrimitive ? (
                primitiveText
              ) : Array.isArray(v) ? (
                <ul className="bps-ev-bullets">
                  {v.map((it, i) => (
                    <li key={i}>
                      {typeof it === 'object' && it !== null ? labelOf(it) || <ReadableEvidence data={it} /> : formatField(k, [it], t)}
                    </li>
                  ))}
                </ul>
              ) : primaryLabel ? (
                primaryLabel
              ) : (
                <ReadableEvidence data={v} />
              )}
            </dd>
          </Fragment>
        );
      })}
    </dl>
  );
}

/**
 * BlueprintSummary — rich after-finalize view of the freshly-created
 * assessment template. Shows role header, evidence recap per category,
 * proposed dimensions, excluded dimensions, the auto-run gate verdict,
 * and next-action CTAs.
 *
 * The finalize endpoint already auto-runs validity gates and (when they
 * pass) auto-promotes the assessment template to `approved`. When a
 * compatible base form exists finalize also auto-creates a SessionForm
 * with weight-derived defaults and returns `session_form_id`. The summary
 * therefore renders an action plan tuned to the gate verdict:
 *
 *   approved + session_form_id → primary CTA "Configure assessment"
 *                                 secondary "Use defaults · assign now"
 *                                 tertiary "Open in editor"
 *   approved, no session_form_id → fallback: base-form picker (legacy path)
 *   blocked   → primary CTA "Open in editor", inline gate report
 *
 * Props:
 *   blueprintId UUID of the assessment template created by finalize
 *   evidence    raw session.evidence dict (10 category keys)
 *   gateReport  serialised GateReport from finalize response
 *   approved    boolean - true when gates passed and status is approved
 *   blueprint   pre-fetched blueprint detail (optional, saves a round-trip)
 *   sessionFormId UUID of the auto-created SessionForm (or null)
 */
export default function BlueprintSummary({
  blueprintId,
  evidence = {},
  gateReport: initialGateReport = null,
  approved: initialApproved = null,
  blueprint: initialBlueprint = null,
  sessionFormId = null,
}) {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation(['admin', 'glossary']);
  const intakeCategories = useIntakeCategories();
  const [blueprint, setBlueprint] = useState(initialBlueprint);
  const [bpError, setBpError] = useState(null);
  const [loading, setLoading] = useState(!initialBlueprint);

  const [expandedEvidence, setExpandedEvidence] = useState({});
  const [showExcluded, setShowExcluded] = useState(false);

  // Inline base-form picker state
  const [forms, setForms] = useState([]);
  const [formsLoading, setFormsLoading] = useState(false);
  const [formsError, setFormsError] = useState(null);
  const [selectedFormId, setSelectedFormId] = useState(null);
  const [showFormPicker, setShowFormPicker] = useState(false);
  // The base-form picker drives two flows: 'assign' (use a global form as-is)
  // and 'customize' (clone a per-session SessionForm, then edit its questions).
  const [pickerMode, setPickerMode] = useState('assign');
  const [creatingForm, setCreatingForm] = useState(false);

  const gateReport = initialGateReport;
  // Approved is true when the finalize response told us so explicitly, OR
  // (fallback for stale callers) when the loaded blueprint is in approved status.
  const approved =
    typeof initialApproved === 'boolean'
      ? initialApproved
      : blueprint?.approval_status === 'approved';

  // Fetch blueprint detail (only when finalize didn't include it)
  useEffect(() => {
    if (initialBlueprint) {
      setBlueprint(initialBlueprint);
      setLoading(false);
      return undefined;
    }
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
  }, [blueprintId, initialBlueprint]);

  // Fetch compatible base forms once the user opens the assign panel
  const ensureForms = useCallback(async () => {
    if (forms.length > 0 || formsLoading) return;
    setFormsLoading(true);
    setFormsError(null);
    try {
      const res = await api.get('/forms');
      const list = Array.isArray(res.data) ? res.data : [];
      setForms(list);
      if (list.length > 0 && !selectedFormId) {
        setSelectedFormId(list[0].id);
      }
    } catch (e) {
      setFormsError(e);
    } finally {
      setFormsLoading(false);
    }
  }, [forms.length, formsLoading, selectedFormId]);

  const openAssignPanel = useCallback(async () => {
    setPickerMode('assign');
    setShowFormPicker(true);
    await ensureForms();
  }, [ensureForms]);

  const confirmAssign = useCallback(() => {
    if (!selectedFormId || !blueprintId) return;
    const params = new URLSearchParams({
      form_id: selectedFormId,
      blueprint_id: blueprintId,
    });
    navigate(`/admin/sessions?${params.toString()}`);
  }, [selectedFormId, blueprintId, navigate]);

  const openCustomize = useCallback(async () => {
    if (!blueprintId) return;
    setPickerMode('customize');
    setShowFormPicker(true);
    await ensureForms();
  }, [blueprintId, ensureForms]);

  // Clone the chosen base form into a per-session SessionForm, then open its
  // editor so the admin can remove / reorder / author questions for this run.
  const confirmCustomize = useCallback(async () => {
    if (!selectedFormId || !blueprintId || creatingForm) return;
    setCreatingForm(true);
    setFormsError(null);
    try {
      const sf = await createSessionForm({
        blueprintId,
        baseFormId: selectedFormId,
      });
      navigate(`/admin/session-forms/${sf.id}`);
    } catch (e) {
      setFormsError(e);
    } finally {
      setCreatingForm(false);
    }
  }, [selectedFormId, blueprintId, creatingForm, navigate]);

  const openEditor = useCallback(() => {
    if (!blueprintId) return;
    navigate(`/admin/blueprints/${blueprintId}`);
  }, [blueprintId, navigate]);

  const openConfigure = useCallback(() => {
    if (!sessionFormId) return;
    navigate(`/admin/session-forms/${sessionFormId}`);
  }, [sessionFormId, navigate]);

  const assignWithDefaults = useCallback(() => {
    if (!sessionFormId) return;
    const params = new URLSearchParams({ session_form_id: sessionFormId });
    navigate(`/admin/sessions?${params.toString()}`);
  }, [sessionFormId, navigate]);

  if (loading) {
    return (
      <div className="bps-shell bps-loading" aria-busy="true">
        {t('agentIntake.summaryLoading')}
      </div>
    );
  }

  if (bpError || !blueprint) {
    return (
      <div className="bps-shell bps-error" role="alert">
        {t('agentIntake.summaryLoadFailed', { message: bpError?.message ?? t('agentIntake.summary.unknownError') })}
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

  const tier = gateReport?.validity_tier ?? null;
  // Humanise the validity-tier enum (no raw snake_case in the UI).
  const humanTier = (tt) =>
    tt
      ? t(`agentIntake.summary.tierLabel.${tt}`, { defaultValue: tt.replace(/_/g, ' ') })
      : null;
  // Only a genuine selection_ready tier reads as "ready"; everything else
  // (advisory_only / blocked) is honestly advisory.
  const statusPillLabel = approved
    ? tier === 'selection_ready'
      ? t('agentIntake.summary.statusReady')
      : t('agentIntake.summary.statusReadyAdvisory')
    : t('agentIntake.summary.statusReviewNeeded');

  // Domain rollup: distinct D-prefixes of the proposed dimensions.
  const domainOf = (id) => (id || '').split('-')[0];
  const proposedDomains = [...new Set(proposed.map((d) => domainOf(d.dimension_id)).filter(Boolean))].sort();

  return (
    <div className="bps-shell">
      {/* ── HEADER ───────────────────────────────────────────── */}
      <section className="bps-header" aria-labelledby="bps-title">
        <div className="bps-header-main">
          <h1 id="bps-title" className="bps-title">
            {pickAr(blueprint, 'role_title', i18n.language)}
          </h1>
          <div className="bps-meta">
            <span>
              {blueprint.role_level
                ? t(`contextForm.jobLevel.${toGlossaryKey(blueprint.role_level)}`, {
                    defaultValue: blueprint.role_level,
                  })
                : null}
            </span>
            <span className="bps-dot" aria-hidden="true">·</span>
            <span>{pickAr(blueprint, 'job_family', i18n.language)}</span>
            <span className="bps-dot" aria-hidden="true">·</span>
            <span>
              {t('agentIntake.summary.confidenceLabel')} <strong>{confidencePct}</strong>
            </span>
          </div>
        </div>
        <span
          className={`bps-badge bps-badge-${approved ? 'approved' : 'draft'}`}
          aria-label={t('agentIntake.summary.statusAriaLabel', { label: statusPillLabel })}
          data-testid="bps-status-pill"
        >
          {statusPillLabel}
        </span>
      </section>

      {/* ── EVIDENCE RECAP ───────────────────────────────────── */}
      <section className="bps-section" aria-labelledby="bps-ev-heading">
        <header className="bps-section-head">
          <h2 id="bps-ev-heading">{t('agentIntake.summary.evidenceHeading')}</h2>
          <span className="bps-section-meta">
            {t('agentIntake.summary.categoriesCaptured', { count: intakeCategories.length })}
          </span>
        </header>
        <ul className="bps-ev-list">
          {intakeCategories.map((cat) => {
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
                    {isOpen ? '\u25BE' : '\u25B8'}
                  </span>
                  <span className="bps-ev-name">{cat.name}</span>
                  <span className="bps-ev-summary">
                    {summariseEvidence(data, t)}
                  </span>
                </button>
                {isOpen && (
                  <div
                    id={`bps-ev-body-${cat.key}`}
                    className="bps-ev-body"
                  >
                    <ReadableEvidence data={data} />
                  </div>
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
            {t('agentIntake.summary.proposedDimensions', { count: proposed.length })}
          </h2>
          {proposed.length > 0 && (
            <span className="bps-section-meta" data-testid="bps-domain-count">
              {t('agentIntake.summary.domainCount', { count: proposedDomains.length })}
            </span>
          )}
        </header>
        {proposed.length > 0 && (
          <div className="bps-domain-rollup">
            {proposedDomains.map((dom) => {
              const n = proposed.filter((d) => domainOf(d.dimension_id) === dom).length;
              return (
                <span key={dom} className="bps-domain-chip">
                  <strong>{dom}</strong> {domainLabel(dom, t)} · {n}
                </span>
              );
            })}
          </div>
        )}
        {proposed.length === 0 ? (
          <p className="bps-empty">{t('agentIntake.summary.noDimensionsProposed')}</p>
        ) : (
          <table className="bps-dim-table">
            <thead>
              <tr>
                <th scope="col">{t('agentIntake.summary.table.dimension')}</th>
                <th scope="col">{t('agentIntake.summary.table.weight')}</th>
                <th scope="col">{t('agentIntake.summary.table.target')}</th>
                <th scope="col">{t('agentIntake.summary.table.confidence')}</th>
                <th scope="col">{t('agentIntake.summary.table.rationale')}</th>
              </tr>
            </thead>
            <tbody>
              {proposed.map((d) => {
                const dimLabel = dimensionLabel(d.dimension_id, t);
                return (
                  <tr key={d.id} data-testid="bps-dim-row">
                    <td className="bps-dim-id">
                      <span>{d.dimension_id}</span>
                      {dimLabel !== d.dimension_id && (
                        <span className="bps-dim-name">{dimLabel}</span>
                      )}
                    </td>
                    <td>{formatNumber(d.weight, 2)}</td>
                    <td>{d.target_level ?? '—'}</td>
                    <td>
                      {typeof d.confidence === 'number'
                        ? formatNumber(d.confidence, 2)
                        : '—'}
                    </td>
                    <td
                      className="bps-dim-rationale"
                      title={localizeRationale(d, t, i18n.language)}
                    >
                      {truncate(localizeRationale(d, t, i18n.language), 120)}
                    </td>
                  </tr>
                );
              })}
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
                {showExcluded ? '\u25BE' : '\u25B8'}
              </span>
              <h2 id="bps-excl-heading">
                {t('agentIntake.summary.excludedDimensions', { count: excluded.length })}
              </h2>
            </button>
          </header>
          {showExcluded && (
            <ul className="bps-excl-list">
              {excluded.map((d) => (
                <li key={d.id}>
                  <span className="bps-dim-id">{d.dimension_id}</span>
                  <span className="bps-excl-reason">
                    {d.rationale ?? t('agentIntake.summary.noRationaleRecorded')}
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
          data-testid="bps-gate-report"
        >
          <header className="bps-section-head">
            <h2 id="bps-gate-heading">{t('agentIntake.summary.gateReportHeading')}</h2>
            <span
              className={`bps-gate-verdict ${
                gateReport.overall_passed ? 'pass' : 'fail'
              }`}
            >
              {gateReport.overall_passed ? t('agentIntake.summary.gateVerdictPass') : t('agentIntake.summary.gateVerdictBlocked')} ·{' '}
              {humanTier(gateReport.validity_tier)}
            </span>
          </header>
          <ul className="bps-gate-checks">
            {(gateReport.checks ?? []).map((c) => (
              <li key={c.name} className={c.passed ? 'pass' : 'fail'}>
                <span className="bps-gate-name">{gateCheckLabel(c.name, t)}</span>
                <span className="bps-gate-status">
                  {c.passed ? '\u2713' : '\u2717'} {gateSeverityLabel(c.severity, t)}
                </span>
                {c.remediation && !c.passed && (
                  <span className="bps-gate-fix">{gateRemediationLabel(c.remediation, t)}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── INLINE BASE-FORM PICKER (when assigning) ─────────── */}
      {approved && showFormPicker && (
        <section
          className="bps-section bps-form-picker"
          aria-labelledby="bps-pick-heading"
          data-testid="bps-form-picker"
        >
          <header className="bps-section-head">
            <h2 id="bps-pick-heading">{t('agentIntake.summary.formPicker.heading')}</h2>
            <button
              type="button"
              className="bps-collapse-btn"
              onClick={() => setShowFormPicker(false)}
              aria-label={t('agentIntake.summary.formPicker.cancelAriaLabel')}
            >
              {t('agentIntake.summary.formPicker.cancel')}
            </button>
          </header>
          {formsLoading && <p className="bps-empty">{t('agentIntake.summary.formPicker.loadingForms')}</p>}
          {formsError && (
            <p className="bps-inline-error">
              {t('agentIntake.summary.formPicker.formsLoadFailed', { message: formsError.message ?? t('agentIntake.summary.unknownError') })}
            </p>
          )}
          {!formsLoading && !formsError && forms.length === 0 && (
            <p className="bps-empty">
              {t('agentIntake.summary.formPicker.noPublishedForms')}
            </p>
          )}
          {!formsLoading && forms.length > 0 && (
            <div className="bps-form-picker-body">
              <label
                htmlFor="bps-form-select"
                className="bps-form-picker-label"
              >
                {t('agentIntake.summary.formPicker.formLabel')}
              </label>
              <select
                id="bps-form-select"
                className="bps-form-picker-select"
                value={selectedFormId ?? ''}
                onChange={(e) => setSelectedFormId(e.target.value)}
                data-testid="bps-form-select"
              >
                {forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              {pickerMode === 'customize' ? (
                <button
                  type="button"
                  className="bps-btn bps-btn-primary"
                  onClick={confirmCustomize}
                  disabled={!selectedFormId || creatingForm}
                  data-testid="bps-confirm-customize"
                >
                  {t('agentIntake.summary.formPicker.continueToCustomize')}
                </button>
              ) : (
                <button
                  type="button"
                  className="bps-btn bps-btn-primary"
                  onClick={confirmAssign}
                  disabled={!selectedFormId}
                  data-testid="bps-confirm-assign"
                >
                  {t('agentIntake.summary.formPicker.continueToAssign')}
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* ── NEXT ACTIONS ─────────────────────────────────────── */}
      <footer className="bps-actions" aria-label={t('agentIntake.summary.actions.ariaLabel')}>
        {approved ? (
          sessionFormId ? (
            <>
              <button
                type="button"
                className="bps-btn bps-btn-primary"
                onClick={openConfigure}
                data-testid="bps-configure-assessment"
              >
                {t('agentIntake.summary.actions.configureAssessment')}
              </button>
              <button
                type="button"
                className="bps-btn bps-btn-ghost"
                onClick={assignWithDefaults}
                data-testid="bps-assign-defaults"
              >
                {t('agentIntake.summary.actions.useDefaults')}
              </button>
              <button
                type="button"
                className="bps-btn bps-btn-link"
                onClick={openEditor}
                data-testid="bps-open-editor"
              >
                {t('agentIntake.summary.actions.openInEditor')}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="bps-btn bps-btn-primary"
                onClick={openAssignPanel}
                data-testid="bps-assign-candidate"
                disabled={showFormPicker}
              >
                {t('agentIntake.summary.actions.assignToCandidate')}
              </button>
              <button
                type="button"
                className="bps-btn bps-btn-ghost"
                onClick={openCustomize}
                data-testid="bps-customize"
              >
                {t('agentIntake.summary.actions.customizeQuestions')}
              </button>
              <button
                type="button"
                className="bps-btn bps-btn-link"
                onClick={openEditor}
                data-testid="bps-open-editor"
              >
                {t('agentIntake.summary.actions.openInEditor')}
              </button>
            </>
          )
        ) : (
          <button
            type="button"
            className="bps-btn bps-btn-primary"
            onClick={openEditor}
            data-testid="bps-open-editor"
          >
            {t('agentIntake.summary.actions.openInEditor')}
          </button>
        )}
      </footer>
    </div>
  );
}

// ── helpers ────────────────────────────────────────────────────


function formatNumber(n, digits) {
  if (typeof n !== 'number' || Number.isNaN(n)) return '—';
  return n.toFixed(digits);
}

function dimensionKey(id) {
  const [domain, rawCode] = String(id || '').split('-');
  if (!domain || !rawCode) return '';
  const code = rawCode.toLowerCase();
  return `${domain.toLowerCase()}${code.charAt(0).toUpperCase()}${code.slice(1)}`;
}

function dimensionLabel(id, t) {
  const key = dimensionKey(id);
  return key ? t(`glossary:dimension.name.${key}`, { defaultValue: id }) : id;
}

function domainLabel(id, t) {
  const key = String(id || '').toLowerCase();
  return t(`glossary:domain.${key}`, { defaultValue: id });
}

function gateCheckLabel(name, t) {
  return t(`agentIntake.summary.gates.checks.${name}`, {
    defaultValue: humanizeKey(name),
  });
}

function gateSeverityLabel(severity, t) {
  return t(`agentIntake.summary.gates.severity.${severity}`, {
    defaultValue: humanizeKey(severity),
  });
}

function gateRemediationLabel(remediation, t) {
  if (!remediation) return '';
  const text = String(remediation);
  if (text.includes('Evidence sources are thin')) {
    return t('agentIntake.summary.gates.remediation.evidenceThin', { defaultValue: text });
  }
  return text;
}

/* The intake agent's translation pass stores Arabic variants of the authored
   prose alongside the English source (rationale_ar, role_title_ar, ...).
   Prefer the variant in Arabic; the English stays canonical. */
function pickAr(row, field, lang) {
  const base = row?.[field] == null ? '' : String(row[field]);
  if (!String(lang || '').startsWith('ar')) return base;
  const ar = row?.[`${field}_ar`];
  return ar && String(ar).trim() ? String(ar) : base;
}

const RATIONALE_KEYS = [
  ['Conscientious Execution', 'd1Ce'],
  ['Interpersonal Orientation', 'd1Io'],
  ['Decision Complexity', 'd2Dc'],
  ['Achievement Drive', 'd3Ad'],
  ['Relationship Management', 'd4Rm'],
  ['Social Awareness', 'd4So'],
  ['Execution Discipline', 'd5Ed'],
];

function localizeRationale(dim, t, lang) {
  // A real translated rationale wins outright. The phrase table below only ever
  // matched the mock client's canned strings, so free LLM prose fell through to
  // English -- which is what an Arabic admin was seeing.
  const translated = pickAr(dim, 'rationale', lang);
  const raw = dim?.rationale ? String(dim.rationale) : '';
  if (translated && translated !== raw) return translated;
  const match = RATIONALE_KEYS.find(([phrase]) => raw.includes(phrase));
  if (!match) return raw;
  return t(`agentIntake.summary.rationale.${match[1]}`, {
    defaultValue: raw,
    dimension: dimensionLabel(dim.dimension_id, t),
  });
}
