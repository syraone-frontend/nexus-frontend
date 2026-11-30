/**
 * BlueprintEditor.jsx
 * Multi-step form for creating / editing role blueprints.
 */

import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { confirmDialog } from '@/store/confirmStore';
import { gateCheck } from '@/api/blueprints';
import { createSessionForm } from '@/api/sessionForms';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import PageHeader from '@/components/common/PageHeader';
import { GateReportPanel } from '@/pages/Admin/Blueprints/GateReportPanel';
import { ValidityTierPill } from '@/components/ValidityTierPill';
import { DIMENSIONS, ALL_DIMENSION_IDS, DOMAIN_GROUPS } from './dimensions';
import { indexMap, remapDemands, pruneDemands } from './demandLinks';

// Backend-submitted enum values stay as English literals; only the rendered
// label is translated via t('admin:contextForm.jobFamily.*' / '.jobLevel.*').
const JOB_FAMILIES = [
  { value: 'Strategy', labelKey: 'contextForm.jobFamily.strategy' },
  { value: 'Operations', labelKey: 'contextForm.jobFamily.operations' },
  { value: 'Sales', labelKey: 'contextForm.jobFamily.sales' },
  { value: 'Product', labelKey: 'contextForm.jobFamily.product' },
  { value: 'Engineering', labelKey: 'contextForm.jobFamily.engineering' },
  { value: 'People', labelKey: 'contextForm.jobFamily.people' },
  { value: 'Finance', labelKey: 'contextForm.jobFamily.finance' },
  { value: 'Risk', labelKey: 'contextForm.jobFamily.risk' },
  { value: 'General Management', labelKey: 'contextForm.jobFamily.generalManagement' },
  { value: 'Other', labelKey: 'contextForm.jobFamily.other' },
];

const JOB_LEVELS = [
  { value: 'IC', labelKey: 'contextForm.jobLevel.ic' },
  { value: 'Professional', labelKey: 'contextForm.jobLevel.professional' },
  { value: 'Manager', labelKey: 'contextForm.jobLevel.manager' },
  { value: 'Senior Manager', labelKey: 'contextForm.jobLevel.seniorManager' },
  { value: 'Director', labelKey: 'contextForm.jobLevel.director' },
  { value: 'Executive', labelKey: 'contextForm.jobLevel.executive' },
];

const STEP_KEYS = [
  'roleIdentity',
  'outcomesTasks',
  'evidenceSources',
  'dimensions',
  'weightsTargets',
  'contextFlags',
  'reviewSubmit',
];

const INITIAL_FORM = {
  blueprint_code: '',
  role_title: '',
  role_level: '',
  job_family: '',
  critical_outcomes: '',
  critical_tasks: '',
  evidence_sources: '',
  confidence_score: '',
  context_flags: {
    regulated: false,
    innovation_heavy: false,
    high_stakes: false,
    customer_facing: false,
  },
  dimensions: {},
  excluded_dimensions: [],
  approval_status: 'draft',
  change_type: 'minor',
  change_summary: '',
};

// ---------------------------------------------------------------------------
// Helper functions for demand-tagging (used in Weights & Targets step)
// ---------------------------------------------------------------------------

/** Returns true if (source, index) is in this dim's addressed_demands. */
function isAddressed(dim, source, index) {
  return (dim.addressed_demands || []).some(a => a.source === source && a.index === index);
}

/** Returns a new addressed_demands array with the item toggled. */
function toggleDemandFor(dim, source, index) {
  const current = dim.addressed_demands || [];
  const exists = current.some(a => a.source === source && a.index === index);
  return exists
    ? current.filter(a => !(a.source === source && a.index === index))
    : [...current, { source, index }];
}

/** Computes client-side R_d for a dim given the current form state. */
function relevanceFor(dim, form) {
  const outcomes = (form.critical_outcomes || '').split('\n').filter(Boolean);
  const tasks = (form.critical_tasks || '').split('\n').filter(Boolean);
  const total = outcomes.length + tasks.length;
  if (total === 0) return '0.00';
  const unique = new Set((dim.addressed_demands || []).map(a => `${a.source}:${a.index}`));
  return (unique.size / total).toFixed(2);
}

// ---------------------------------------------------------------------------
// BQ Subscores sidebar panel
// ---------------------------------------------------------------------------
function BQSubscoresPanel({ subscores, bq, methodNotes, onRecompute }) {
  const { t } = useTranslation(['admin']);
  const rows = [
    { k: 'E_evidence',             labelKey: 'evidenceCompleteness', weight: 0.30 },
    { k: 'C_clarity',              labelKey: 'constructClarity',     weight: 0.25 },
    { k: 'S_sme_agreement',        labelKey: 'smeAgreement',         weight: 0.20 },
    { k: 'W_weight_justification', labelKey: 'weightJustification',  weight: 0.15 },
    { k: 'R_role_specificity',     labelKey: 'roleSpecificity',      weight: 0.10 },
  ];

  // J/M/S/P breakdown shown only when recompute-bq v2 was used
  const showEBreakdown = methodNotes?.E === 'v2_derived' && subscores;

  return (
    <div className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] p-[18px]">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[15px] font-semibold tracking-[-0.005em] text-sy-text">{t('admin:blueprint.editor.bq.heading')}</h3>
        <button
          onClick={onRecompute}
          className="text-xs rtl:text-[13px] font-semibold px-3 py-1 rounded-full border border-sy-line-2 bg-sy-glass text-sy-text hover:bg-sy-glass-2 transition-colors"
        >
          {t('admin:blueprint.editor.bq.recompute')}
        </button>
      </div>
      <div className="text-2xl font-semibold tracking-[-0.02em] tabular-nums text-sy-text mb-3">
        {bq != null ? bq.toFixed(3) : '—'}
      </div>
      <table className="w-full text-xs rtl:text-[13px]">
        <tbody>
          {rows.map((r) => (
            <tr key={r.k} className="border-t border-sy-line">
              <td className="py-1 text-sy-muted">{t(`admin:blueprint.editor.bq.${r.labelKey}`)}</td>
              <td className="py-1 text-right tabular-nums text-sy-text">
                {subscores?.[r.k] != null ? subscores[r.k].toFixed(2) : '—'}
              </td>
              <td className="py-1 text-right tabular-nums text-sy-muted">×{r.weight}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* E v2 breakdown: J / M / S / P */}
      {showEBreakdown && (
        <div className="mt-3 pt-3 border-t border-sy-line">
          <div className="text-xs rtl:text-[13px] text-sy-muted mb-2">{t('admin:blueprint.editor.bq.evidenceQualityV2')}</div>
          <div className="grid grid-cols-4 gap-1 text-xs rtl:text-[13px] text-center">
            {['J', 'M', 'S', 'P'].map((k) => (
              <div key={k}>
                <div className="text-sy-muted">{k}</div>
                <div className="tabular-nums text-sy-text">
                  {subscores[`evidence_${k}`] != null
                    ? subscores[`evidence_${k}`].toFixed(2)
                    : '—'}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-1 text-xs rtl:text-[13px] tabular-nums text-sy-muted text-center">
            {t('admin:blueprint.editor.bq.evidenceLetterE')} = {subscores.E_evidence != null ? subscores.E_evidence.toFixed(3) : '—'}
            {subscores.E_evidence != null && subscores.E_evidence < 0.50 && (
              <span className="ml-1 text-[var(--sy-butter-ink)]">{t('admin:blueprint.editor.bq.advisory')}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Client-side gate-failure computation
// ---------------------------------------------------------------------------
function computeGateFailures(form, t) {
  const failures = [];

  const evidenceLines = (form.evidence_sources || '').split('\n').filter(Boolean);
  if (!evidenceLines.length) failures.push(t('admin:blueprint.editor.gates.noEvidence'));

  const selectedDims = Object.entries(form.dimensions || {}).filter(([, v]) => v.enabled);
  if (selectedDims.length < 3) {
    const k = selectedDims.length === 1 ? 'tooFewDimensionsOne' : 'tooFewDimensionsOther';
    failures.push(t(`admin:blueprint.editor.gates.${k}`, { count: selectedDims.length }));
  }
  for (const [dimId, v] of selectedDims) {
    if (!(v.rationale || '').trim()) {
      failures.push(t('admin:blueprint.editor.gates.noRationale', { dimId }));
    }
  }

  const excluded = form.excluded_dimensions || [];
  for (const ex of excluded) {
    if (!(ex.rationale || '').trim()) {
      const dimId = ex.dimension_id || t('admin:blueprint.editor.gates.excludedUnsetLabel');
      failures.push(t('admin:blueprint.editor.gates.excludedNoRationale', { dimId }));
    }
  }

  return failures;
}

// ---------------------------------------------------------------------------
// Helper: compute R_d for a given dimension id using the current form state.
// Mirrors the relevanceFor() helper but operates on the dimensions map.
// ---------------------------------------------------------------------------
function rdForDim(dimId, form) {
  const outcomes = (form.critical_outcomes || '').split('\n').filter(Boolean);
  const tasks = (form.critical_tasks || '').split('\n').filter(Boolean);
  const total = outcomes.length + tasks.length;
  if (total === 0) return null;
  const dimState = form.dimensions?.[dimId];
  const addressed = dimState?.addressed_demands || [];
  const unique = new Set(addressed.map(a => `${a.source}:${a.index}`));
  return unique.size / total;
}

// ---------------------------------------------------------------------------
// ReviewersPanel — admin panel to manage blueprint reviewers & view agreement
// ---------------------------------------------------------------------------
function ReviewersPanel({ blueprintId, form, bqSubscores }) {
  const { t } = useTranslation(['admin']);
  const [reviewers, setReviewers] = useState([]);
  const [agreement, setAgreement] = useState(null);
  const [inviteUserId, setInviteUserId] = useState("");
  const [error, setError] = useState(null);

  async function load() {
    const [r, a] = await Promise.all([
      api.get(`/blueprints/${blueprintId}/reviewers`).then(x => x.data),
      api.get(`/blueprints/${blueprintId}/agreement`).then(x => x.data).catch(() => null),
    ]);
    setReviewers(r);
    setAgreement(a);
  }
  // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch-on-blueprintId-change; state is set after await, not synchronously during render
  useEffect(() => { load(); }, [blueprintId]);

  async function invite() {
    setError(null);
    try {
      await api.post(`/blueprints/${blueprintId}/reviewers`, { user_id: inviteUserId });
      setInviteUserId("");
      await load();
    } catch (e) {
      setError(translateError(e));
    }
  }

  async function uninvite(rid) {
    if (!(await confirmDialog(t('admin:blueprint.editor.reviewers.removeConfirm'), { destructive: true }))) return;
    await api.delete(`/blueprints/${blueprintId}/reviewers/${rid}`);
    await load();
  }

  const STATUS_COLORS = {
    invited: "bg-sy-well text-sy-text",
    submitted: "bg-[color-mix(in_srgb,var(--sy-pine)_16%,transparent)] text-[var(--sy-pine-line)]",
    withdrawn: "bg-sy-well text-sy-muted line-through",
  };

  const reviewerCountKey = agreement?.submitted_reviewer_count === 1
    ? 'reviewerCountOne'
    : 'reviewerCountOther';

  return (
    <div className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] p-[18px] mt-6">
      <h3 className="text-lg font-semibold tracking-[-0.015em] text-sy-text mb-3">{t('admin:blueprint.editor.reviewers.heading')}</h3>

      <div className="mb-4">
        {reviewers.length === 0 ? (
          <p className="text-sm text-sy-muted">{t('admin:blueprint.editor.reviewers.empty')}</p>
        ) : (
          <ul className="space-y-2">
            {reviewers.map(r => (
              <li key={r.id} className="flex items-center justify-between text-sm">
                <span className="font-mono text-sy-text">{r.user_id.slice(0, 8)}…</span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs rtl:text-[13px] font-semibold ${STATUS_COLORS[r.status]}`}>
                  {t(`admin:blueprint.editor.reviewers.status.${r.status}`, { defaultValue: r.status })}
                  {r.is_legacy ? ` ${t('admin:blueprint.editor.reviewers.legacy')}` : ""}
                </span>
                {r.status !== "submitted" && (
                  <button onClick={() => uninvite(r.id)} className="text-xs rtl:text-[13px] font-semibold text-sy-bad hover:underline">
                    {t('admin:blueprint.editor.reviewers.remove')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <input
          value={inviteUserId}
          onChange={e => setInviteUserId(e.target.value)}
          placeholder={t('admin:blueprint.editor.reviewers.invitePlaceholder')}
          className="flex-1 min-w-0 basis-[200px] min-h-[44px] px-4 py-2 rounded-[14px] border border-sy-line-2 bg-sy-glass-2 text-sm text-sy-text placeholder:text-sy-faint focus:border-sy-text focus:outline-none"
        />
        <button onClick={invite} disabled={!inviteUserId}
                className="min-h-[42px] pointer-coarse:min-h-11 px-4 py-2 rounded-full bg-sy-ink text-sy-on-ink text-sm font-semibold hover:brightness-115 disabled:opacity-45 disabled:cursor-not-allowed">
          {t('admin:blueprint.editor.reviewers.inviteCta')}
        </button>
      </div>
      {error && <div className="text-sm text-sy-bad mb-2">{JSON.stringify(error)}</div>}

      {/* E breakdown card — shown when subscores contain evidence components */}
      {bqSubscores && (bqSubscores.evidence_J != null || bqSubscores.E_evidence != null) && (
        <div className="rounded-tile bg-sy-well p-3 mb-4">
          <div className="text-sm font-semibold text-sy-text mb-2">{t('admin:blueprint.editor.reviewers.evidenceQualityHeading')}</div>
          <div className="grid grid-cols-4 gap-2 text-xs rtl:text-[13px] text-center">
            {['J', 'M', 'S', 'P'].map(k => (
              <div key={k}>
                <div className="text-sy-muted">{k}</div>
                <div className="tabular-nums text-sy-text">
                  {bqSubscores[`evidence_${k}`] != null
                    ? bqSubscores[`evidence_${k}`].toFixed(2)
                    : '—'}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 text-xs rtl:text-[13px] text-sy-muted text-center">
            {t('admin:blueprint.editor.reviewers.eComposite')} <strong className="tabular-nums text-sy-text">
              {bqSubscores.E_evidence != null ? bqSubscores.E_evidence.toFixed(3) : '—'}
            </strong>
            {bqSubscores.E_evidence != null && bqSubscores.E_evidence < 0.50 && (
              <span className="ml-2 text-[var(--sy-butter-ink)]">{t('admin:blueprint.editor.reviewers.advisoryThreshold')}</span>
            )}
          </div>
        </div>
      )}

      {agreement && agreement.submitted_reviewer_count >= 2 && (
        <div className="border-t border-sy-line pt-3">
          <div className="text-sm text-sy-muted mb-2">
            {t('admin:blueprint.editor.reviewers.meanAgreement')} <strong className="tabular-nums text-sy-text">{agreement.mean_A?.toFixed(3)}</strong>
            <span className="ml-2 text-sy-muted">
              {t(`admin:blueprint.editor.reviewers.${reviewerCountKey}`, { count: agreement.submitted_reviewer_count })}
            </span>
          </div>
          <table className="w-full text-xs rtl:text-[13px] tabular-nums">
            <thead>
              <tr className="text-sy-muted font-semibold border-b border-sy-line">
                <th className="text-left py-1">{t('admin:blueprint.editor.reviewers.table.dimension')}</th>
                <th className="text-right">{t('admin:blueprint.editor.reviewers.table.agreement')}</th>
                <th className="text-right">{t('admin:blueprint.editor.reviewers.table.relevance')}</th>
                <th className="text-right">{t('admin:blueprint.editor.reviewers.table.endorse')}</th>
                <th className="text-right">{t('admin:blueprint.editor.reviewers.table.reject')}</th>
                <th className="text-right">{t('admin:blueprint.editor.reviewers.table.abstain')}</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(agreement.per_dimension).map(([dim, b]) => {
                const rd = form ? rdForDim(dim, form) : null;
                const rdLow = rd != null && rd < 0.20;
                return (
                  <tr key={dim} className="border-t border-sy-line hover:bg-sy-well">
                    <td className="py-1 text-sy-text">{dim}</td>
                    <td className="text-right">{b.A_d.toFixed(2)}</td>
                    <td className={`text-right ${rdLow ? 'text-[var(--sy-butter-ink)] font-semibold' : 'text-sy-text'}`}>
                      {rd != null ? rd.toFixed(2) : '—'}
                    </td>
                    <td className="text-right">{b.endorse}</td>
                    <td className="text-right">{b.reject}</td>
                    <td className="text-right">{b.abstain}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export default function BlueprintEditor() {
  const { t } = useTranslation(['admin', 'glossary']);
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = !!id;

  const [step, setStep] = useState(0);
  const [form, setForm] = useState(INITIAL_FORM);
  // critical_tasks may be {name, importance} objects; the textarea edits names
  // only, so we remember each task's importance by name to round-trip it on save.
  const taskImportanceRef = useRef({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // BQ sidebar state
  const [bqScore, setBqScore] = useState(null);
  const [bqSubscores, setBqSubscores] = useState(null);
  const [bqMethodNotes, setBqMethodNotes] = useState(null);

  // Gate errors from submit-review 422
  const [gateErrors, setGateErrors] = useState(null);

  // Gate check (dry-run) state
  const [gateReport, setGateReport] = useState(null);
  const [gateLoading, setGateLoading] = useState(false);
  const [gateError, setGateError] = useState(null);

  useEffect(() => {
    if (!isEditing) return;
    (async () => {
      try {
        const res = await api.get(`/blueprints/${id}`);
        const bp = res.data;
        const dims = {};
        (bp.dimensions || []).forEach((d) => {
          dims[d.dimension_id] = {
            enabled: !d.excluded,
            weight: d.weight,
            target_level: d.target_level || '',
            rationale: d.rationale || '',
            excluded: d.excluded,
            addressed_demands: d.addressed_demands || [],
          };
        });
        setForm({
          blueprint_code: bp.blueprint_code,
          role_title: bp.role_title,
          role_level: bp.role_level,
          job_family: bp.job_family,
          critical_outcomes: (bp.critical_outcomes || []).join('\n'),
          // Tasks can be {name, importance} objects — show names (never
          // "[object Object]") and stash importance for round-trip on save.
          critical_tasks: (bp.critical_tasks || [])
            .map((task) => {
              if (task && typeof task === 'object') {
                const nm = String(task.name ?? '').trim();
                if (nm) taskImportanceRef.current[nm] = Number(task.importance) || 3;
                return nm;
              }
              return String(task ?? '').trim();
            })
            .filter(Boolean)
            .join('\n'),
          evidence_sources: (bp.evidence_sources || []).join('\n'),
          confidence_score: bp.confidence_score != null ? String(bp.confidence_score) : '',
          context_flags: bp.context_flags || INITIAL_FORM.context_flags,
          dimensions: dims,
          excluded_dimensions: bp.excluded_dimensions || [],
          approval_status: bp.approval_status || 'draft',
          change_type: 'minor',
          change_summary: '',
        });
      } catch {
        setError(t('admin:blueprint.editor.loadFailed'));
      }
    })();
  }, [id, isEditing, t]);

  const set = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  // Outcomes/tasks textareas: addressed_demands link to items BY POSITION in
  // the rendered list (split + filter(Boolean)), so when lines are removed or
  // moved, carry every dimension's links along (dropping links to removed
  // lines). Otherwise they point at the wrong item, or past the end (a 422
  // on save).
  const setDemandList = (key, val) =>
    setForm((prev) => {
      const kind = key === 'critical_outcomes' ? 'outcome' : 'task';
      const before = (prev[key] || '').split('\n').filter(Boolean);
      const after = (val || '').split('\n').filter(Boolean);
      const maps = { [kind]: indexMap(before, after) };
      const dimensions = Object.fromEntries(
        Object.entries(prev.dimensions || {}).map(([dimId, d]) => [
          dimId,
          d?.addressed_demands?.length ? { ...d, addressed_demands: remapDemands(d.addressed_demands, maps) } : d,
        ]),
      );
      return { ...prev, [key]: val, dimensions };
    });

  const setDim = (dimId, field, val) => {
    setForm((prev) => ({
      ...prev,
      dimensions: {
        ...prev.dimensions,
        [dimId]: {
          ...(prev.dimensions[dimId] || { enabled: false, weight: 1.0, target_level: '', rationale: '', excluded: false, addressed_demands: [] }),
          [field]: val,
        },
      },
    }));
  };

  const toggleDim = (dimId) => {
    const current = form.dimensions[dimId];
    if (current?.enabled) {
      setDim(dimId, 'enabled', false);
    } else {
      setDim(dimId, 'enabled', true);
    }
  };

  // Excluded dimensions helpers
  const addExcluded = () =>
    setForm((f) => ({
      ...f,
      excluded_dimensions: [...(f.excluded_dimensions || []), { dimension_id: '', rationale: '' }],
    }));

  const updateExcluded = (idx, key, value) =>
    setForm((f) => {
      const next = [...(f.excluded_dimensions || [])];
      next[idx] = { ...next[idx], [key]: value };
      return { ...f, excluded_dimensions: next };
    });

  const removeExcluded = (idx) =>
    setForm((f) => ({
      ...f,
      excluded_dimensions: (f.excluded_dimensions || []).filter((_, i) => i !== idx),
    }));

  const buildPayload = () => {
    const lines = (text) => text.split('\n').map((s) => s.trim()).filter(Boolean);
    // Demand links index the RENDERED lists (filter(Boolean), untrimmed); map
    // them onto the trimmed lists being sent and drop anything out of range,
    // which the backend would reject with a 422.
    const shown = (text) => (text || '').split('\n').filter(Boolean);
    const sentOutcomes = lines(form.critical_outcomes || '');
    const sentTasks = lines(form.critical_tasks || '');
    const demandMaps = {
      outcome: indexMap(shown(form.critical_outcomes), sentOutcomes),
      task: indexMap(shown(form.critical_tasks), sentTasks),
    };
    const fixDemands = (demands) =>
      pruneDemands(remapDemands(demands, demandMaps), sentOutcomes.length, sentTasks.length);
    const dims = Object.entries(form.dimensions)
      .filter(([, v]) => v.enabled)
      .map(([dimId, v]) => ({
        dimension_id: dimId,
        weight: Number(v.weight) || 1.0,
        required: true,
        target_level: v.target_level ? Number(v.target_level) : null,
        rationale: v.rationale || null,
        excluded: false,
        addressed_demands: fixDemands(v.addressed_demands || []),
      }));

    const payload = {
      blueprint_code: form.blueprint_code,
      role_title: form.role_title,
      role_level: form.role_level,
      job_family: form.job_family,
      critical_outcomes: sentOutcomes,
      // Round-trip as {name, importance} objects, restoring each task's
      // remembered importance (default 3 for newly-typed tasks).
      critical_tasks: sentTasks.map((name) => ({
        name,
        importance: taskImportanceRef.current[name] ?? 3,
      })),
      evidence_sources: lines(form.evidence_sources),
      confidence_score: form.confidence_score ? Number(form.confidence_score) : null,
      context_flags: form.context_flags,
      dimensions: dims,
      excluded_dimensions: (form.excluded_dimensions || []).filter(
        (ex) => ex.dimension_id || ex.rationale
      ),
    };

    // Include version change fields on non-draft PUT
    if (isEditing && form.approval_status !== 'draft') {
      if (form.change_type) payload.change_type = form.change_type;
      if (form.change_summary) payload.change_summary = form.change_summary;
    }

    return payload;
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = buildPayload();
      if (isEditing) {
        await api.put(`/blueprints/${id}`, payload);
      } else {
        await api.post('/blueprints', payload);
      }
      navigate('/admin/blueprints');
    } catch (err) {
      const data = err.response?.data;
      // Structured gate 422s carry a top-level GATE_* error_code and a dict
      // detail (rule_violated / missing / gate_report) — show the gate panel.
      if (typeof data?.error_code === 'string' && data.error_code.startsWith('GATE_')
          && data.detail && typeof data.detail === 'object') {
        setGateErrors(data.detail);
      } else {
        setError(translateError(err));
      }
    } finally {
      setLoading(false);
    }
  };

  // Recompute BQ from API (edit mode only) — uses POST /recompute-bq (v2: real E + J/M/S/P)
  const recomputeBQ = async () => {
    if (!isEditing) return;
    try {
      const res = await api.post(`/blueprints/${id}/recompute-bq`);
      const data = res.data;
      setBqScore(data.bq ?? null);
      setBqSubscores(data.subscores ?? null);
      setBqMethodNotes(data.method_notes ?? null);
    } catch {
      // ignore silently
    }
  };

  // Dry-run gate check
  const handleRunGateCheck = async () => {
    if (!id) return; // guard — unsaved blueprint
    setGateLoading(true);
    setGateError(null);
    try {
      const report = await gateCheck(id);
      setGateReport(report);
    } catch (e) {
      setGateError(e);
    } finally {
      setGateLoading(false);
    }
  };

  // "Customize Form" flow (Task E-9)
  const [showBaseFormPicker, setShowBaseFormPicker] = useState(false);
  const [baseForms, setBaseForms] = useState([]);
  const [baseFormsLoading, setBaseFormsLoading] = useState(false);
  const [baseFormsError, setBaseFormsError] = useState(null);
  const [selectedBaseFormId, setSelectedBaseFormId] = useState('');
  const [cloneLoading, setCloneLoading] = useState(false);
  const [cloneError, setCloneError] = useState(null);
  // 'customize' (default) | 'assign' — which action the picker will perform
  const [pickerMode, setPickerMode] = useState('customize');

  const openBaseFormPicker = async (mode = 'customize') => {
    setPickerMode(mode);
    setShowBaseFormPicker(true);
    setCloneError(null);
    if (baseForms.length > 0) return;
    setBaseFormsLoading(true);
    setBaseFormsError(null);
    try {
      const res = await api.get('/forms');
      const list = Array.isArray(res.data) ? res.data : [];
      setBaseForms(list);
      if (list.length > 0) setSelectedBaseFormId(list[0].id);
    } catch (e) {
      setBaseFormsError(translateError(e));
    } finally {
      setBaseFormsLoading(false);
    }
  };

  const confirmCloneSessionForm = async () => {
    if (!selectedBaseFormId) {
      setCloneError(t('admin:blueprint.editor.customizeForm.selectBaseFormError'));
      return;
    }
    setCloneLoading(true);
    setCloneError(null);
    try {
      const sf = await createSessionForm({
        blueprintId: id,
        baseFormId: selectedBaseFormId,
      });
      navigate(`/admin/session-forms/${sf.id}`);
    } catch (e) {
      setCloneError(translateError(e));
    } finally {
      setCloneLoading(false);
    }
  };

  // Assign-directly flow — skips customization; routes to Sessions with form_id prefilled
  const confirmAssignDirectly = () => {
    if (!selectedBaseFormId) {
      setCloneError(t('admin:blueprint.editor.customizeForm.selectBaseFormError'));
      return;
    }
    const params = new URLSearchParams({
      form_id: selectedBaseFormId,
      blueprint_id: id,
    });
    navigate(`/admin/sessions?${params.toString()}`);
  };

  // "Request Review" flow
  const [reviewLoading, setReviewLoading] = useState(false);

  const requestReview = async () => {
    setGateErrors(null);
    setReviewLoading(true);
    try {
      // Save current state first so backend is up to date
      const payload = buildPayload();
      await api.put(`/blueprints/${id}`, payload);

      await api.post(`/blueprints/${id}/submit-review`, { reason: 'ready for review' });
      navigate('/admin/blueprints');
    } catch (e) {
      if (e?.response?.status === 422) {
        const body = e.response.data;
        setGateErrors(body?.detail || body);
        return;
      }
      setGateErrors({ message: translateError(e) });
    } finally {
      setReviewLoading(false);
    }
  };

  // Gate checks (client-side)
  const gateFailureList = computeGateFailures(form, t);
  const gateReportBlocked = gateReport && gateReport.overall_passed === false;
  const canRequestReview =
    isEditing &&
    form.approval_status === 'draft' &&
    gateFailureList.length === 0 &&
    !gateReportBlocked;

  const enabledDimCount = Object.values(form.dimensions).filter((d) => d.enabled).length;

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-start gap-3">
        <PageHeader
          title={isEditing ? t('admin:blueprint.editor.editAssessment') : t('admin:blueprint.editor.newAssessment')}
          subtitle={t('admin:blueprint.editor.stepIndicator', {
            current: step + 1,
            total: STEP_KEYS.length,
            label: t(`admin:blueprint.editor.steps.${STEP_KEYS[step]}`),
          })}
          glowColor="violet"
        />
        {isEditing && form.approval_status && (
          <div className="mt-1 flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full bg-sy-well px-2.5 py-0.5 text-xs rtl:text-[13px] font-semibold capitalize ${
              { draft: 'text-sy-text [--dot:var(--sy-butter)]',
                under_review: 'text-sy-text [--dot:var(--sy-butter)]',
                approved: 'text-sy-text [--dot:var(--sy-pine-line)]',
                validated: 'text-sy-text [--dot:var(--sy-pine-line)]',
                deprecated: 'text-sy-muted [--dot:var(--sy-faint)]',
                archived: 'text-sy-muted [--dot:var(--sy-faint)]',
              }[form.approval_status] || 'text-sy-muted [--dot:var(--sy-faint)]'
            }`}>
              <span aria-hidden="true" className="h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--dot)]" />
              {(() => {
                const k = form.approval_status === 'under_review' ? 'underReview' : form.approval_status;
                return t(`admin:blueprint.editor.approvalStatus.${k}`, {
                  defaultValue: form.approval_status.replace('_', ' '),
                });
              })()}
            </span>
            {gateReport && <ValidityTierPill tier={gateReport.validity_tier} />}
          </div>
        )}
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-1">
        {STEP_KEYS.map((stepKey, i) => (
          <button
            key={stepKey}
            onClick={() => setStep(i)}
            className={`flex-1 rounded-full py-1 pointer-coarse:py-3 text-center text-[10px] rtl:text-[11.5px] font-semibold tabular-nums transition-colors duration-200 ${
              i === step
                ? 'bg-sy-ink text-sy-on-ink'
                : i < step
                  ? 'bg-sy-well text-sy-muted'
                  : 'bg-transparent text-sy-muted'
            }`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      {/* Gate errors from 422 */}
      {gateErrors && (
        <div className="mb-4 p-3 rounded-tile border bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] border-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)]">
          <div className="font-semibold text-sy-bad">{t('admin:blueprint.editor.gateErrorsTitle')}</div>
          <div className="text-sm text-sy-text">{gateErrors.message || gateErrors.rule_violated}</div>
          {Array.isArray(gateErrors.missing) && gateErrors.missing.length > 0 && (
            <ul className="text-xs rtl:text-[13px] text-sy-text mt-1">
              {gateErrors.missing.map((m) => (
                <li key={m}>• {m}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-tile border bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] border-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)] p-3 text-sm text-sy-bad">
          {error}
        </div>
      )}

      {/* Main layout: form + BQ sidebar */}
      <div className="flex gap-4 items-start">
        {/* Form card */}
        <div className="flex-1 min-w-0">
          <Card className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)]">
            <CardContent className="space-y-4 pt-6">
              {/* Step 0: Role Identity */}
              {step === 0 && (
                <>
                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">{t('admin:blueprint.editor.fields.assessmentCodeLabel')}</Label>
                    <Input
                      value={form.blueprint_code}
                      onChange={(e) => set('blueprint_code', e.target.value)}
                      placeholder={t('admin:blueprint.editor.fields.assessmentCodePlaceholder')}
                      disabled={isEditing}
                      className="rounded-[14px] bg-sy-glass-2 border-sy-line-2 text-sy-text focus-visible:border-sy-text focus-visible:ring-0 placeholder:text-sy-faint"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">{t('admin:blueprint.common.roleTitleLabel')}</Label>
                    <Input
                      value={form.role_title}
                      onChange={(e) => set('role_title', e.target.value)}
                      placeholder={t('admin:blueprint.editor.fields.roleTitlePlaceholder')}
                      className="rounded-[14px] bg-sy-glass-2 border-sy-line-2 text-sy-text focus-visible:border-sy-text focus-visible:ring-0 placeholder:text-sy-faint"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-[var(--text-muted)]">{t('admin:blueprint.common.jobFamilyLabel')}</Label>
                      <select
                        value={form.job_family}
                        onChange={(e) => set('job_family', e.target.value)}
                        className="w-full rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3 py-2 text-sm text-[var(--text-primary)] focus:border-sy-text focus:outline-none"
                      >
                        <option value="">{t('admin:blueprint.common.selectPlaceholder')}</option>
                        {JOB_FAMILIES.map((f) => (
                          <option key={f.value} value={f.value}>{t(`admin:${f.labelKey}`)}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[var(--text-muted)]">{t('admin:blueprint.common.roleLevelLabel')}</Label>
                      <select
                        value={form.role_level}
                        onChange={(e) => set('role_level', e.target.value)}
                        className="w-full rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3 py-2 text-sm text-[var(--text-primary)] focus:border-sy-text focus:outline-none"
                      >
                        <option value="">{t('admin:blueprint.common.selectPlaceholder')}</option>
                        {JOB_LEVELS.map((l) => (
                          <option key={l.value} value={l.value}>{t(`admin:${l.labelKey}`)}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {/* Step 1: Outcomes & Tasks */}
              {step === 1 && (
                <>
                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">{t('admin:blueprint.common.criticalOutcomesLabel')}</Label>
                    <p className="text-xs rtl:text-[13px] text-[var(--text-faint)]">{t('admin:blueprint.editor.fields.criticalOutcomesHelp')}</p>
                    <textarea
                      value={form.critical_outcomes}
                      onChange={(e) => setDemandList('critical_outcomes', e.target.value)}
                      rows={5}
                      className="w-full rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3 py-2 text-sm text-[var(--text-primary)] focus:border-sy-text focus:outline-none placeholder:text-sy-faint"
                      placeholder={t('admin:blueprint.editor.fields.criticalOutcomesPlaceholder')}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">{t('admin:blueprint.editor.fields.criticalTasksLabel')}</Label>
                    <p className="text-xs rtl:text-[13px] text-[var(--text-faint)]">{t('admin:blueprint.editor.fields.criticalTasksHelp')}</p>
                    <textarea
                      value={form.critical_tasks}
                      onChange={(e) => setDemandList('critical_tasks', e.target.value)}
                      rows={5}
                      className="w-full rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3 py-2 text-sm text-[var(--text-primary)] focus:border-sy-text focus:outline-none placeholder:text-sy-faint"
                      placeholder={t('admin:blueprint.editor.fields.criticalTasksPlaceholder')}
                    />
                  </div>
                </>
              )}

              {/* Step 2: Evidence Sources */}
              {step === 2 && (
                <>
                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">{t('admin:blueprint.editor.fields.evidenceSourcesLabel')}</Label>
                    <p className="text-xs rtl:text-[13px] text-[var(--text-faint)]">{t('admin:blueprint.editor.fields.evidenceSourcesHelp')}</p>
                    <textarea
                      value={form.evidence_sources}
                      onChange={(e) => set('evidence_sources', e.target.value)}
                      rows={5}
                      className="w-full rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3 py-2 text-sm text-[var(--text-primary)] focus:border-sy-text focus:outline-none placeholder:text-sy-faint"
                      placeholder={t('admin:blueprint.editor.fields.evidenceSourcesPlaceholder')}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">{t('admin:blueprint.editor.fields.confidenceScoreLabel')}</Label>
                    <p className="text-xs rtl:text-[13px] text-[var(--text-faint)]">{t('admin:blueprint.editor.fields.confidenceScoreHelp')}</p>
                    <Input
                      type="number"
                      min="0"
                      max="1"
                      step="0.05"
                      value={form.confidence_score}
                      onChange={(e) => set('confidence_score', e.target.value)}
                      placeholder={t('admin:blueprint.editor.fields.confidenceScorePlaceholder')}
                      className="rounded-[14px] bg-sy-glass-2 border-sy-line-2 text-sy-text focus-visible:border-sy-text focus-visible:ring-0 placeholder:text-sy-faint"
                    />
                  </div>
                </>
              )}

              {/* Step 3: Dimension Selection */}
              {step === 3 && (
                <>
                  <p className="text-sm text-[var(--text-faint)]">
                    {t('admin:blueprint.editor.dimensions.selectionHelp', { count: enabledDimCount })}
                  </p>
                  <div className="space-y-4">
                    {DOMAIN_GROUPS.map(({ domain, i18nKey }) => (
                      <div key={domain}>
                        <h3 className="mb-2 text-sm font-semibold text-[var(--text-muted)]">
                          {t(`admin:blueprint.editor.domains.${i18nKey}`)}
                        </h3>
                        <div className="grid grid-cols-2 gap-2">
                          {DIMENSIONS.filter((d) => d.domain === domain).map((dim) => {
                            const checked = form.dimensions[dim.id]?.enabled || false;
                            return (
                              <label
                                key={dim.id}
                                className={`flex cursor-pointer items-center gap-2 rounded-[14px] border p-2.5 text-sm transition-colors duration-200 ${
                                  checked
                                    ? 'border-sy-text bg-sy-well text-sy-text'
                                    : 'border-sy-line hover:border-sy-line-2 hover:bg-sy-well text-sy-muted'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleDim(dim.id)}
                                  className="h-4 w-4 rounded accent-[var(--sy-ink)]"
                                />
                                <span>
                                  <span className="font-mono text-xs rtl:text-[13px] text-[var(--text-faint)]">{dim.id}</span>{' '}
                                  {t(`glossary:dimension.name.${dim.nameKey}`)}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Excluded dimensions sub-section */}
                  <div className="mt-6">
                    <h4 className="text-sm font-semibold tracking-[-0.005em] text-sy-text mb-1">{t('admin:blueprint.editor.dimensions.excludedHeading')}</h4>
                    <p className="text-xs rtl:text-[13px] text-sy-muted mb-3">
                      {t('admin:blueprint.editor.dimensions.excludedHelp')}
                    </p>
                    {(form.excluded_dimensions || []).map((ex, idx) => (
                      <div key={idx} className="flex gap-2 mb-2 items-start">
                        <select
                          value={ex.dimension_id}
                          onChange={(e) => updateExcluded(idx, 'dimension_id', e.target.value)}
                          className="rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-2 py-1.5 text-xs rtl:text-[13px] text-[var(--text-primary)] focus:border-sy-text focus:outline-none min-w-[140px]"
                        >
                          <option value="">{t('admin:blueprint.editor.dimensions.excludedSelectPlaceholder')}</option>
                          {ALL_DIMENSION_IDS.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                        <textarea
                          value={ex.rationale}
                          onChange={(e) => updateExcluded(idx, 'rationale', e.target.value)}
                          placeholder={t('admin:blueprint.editor.dimensions.excludedRationalePlaceholder')}
                          rows={2}
                          className="flex-1 rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3 py-1.5 text-xs rtl:text-[13px] text-[var(--text-primary)] placeholder:text-sy-faint focus:border-sy-text focus:outline-none"
                        />
                        <button
                          onClick={() => removeExcluded(idx)}
                          className="mt-0.5 rounded-full px-3 py-1.5 text-xs rtl:text-[13px] font-semibold text-sy-bad border border-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)] hover:bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] transition-colors"
                        >
                          {t('admin:blueprint.editor.dimensions.removeExcluded')}
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={addExcluded}
                      className="text-xs rtl:text-[13px] font-semibold px-3 py-1.5 rounded-full border border-sy-line-2 bg-sy-glass text-sy-text hover:bg-sy-glass-2 transition-colors"
                    >
                      {t('admin:blueprint.editor.dimensions.addExcluded')}
                    </button>
                  </div>
                </>
              )}

              {/* Step 4: Weights & Targets */}
              {step === 4 && (
                <>
                  <p className="text-sm text-[var(--text-faint)]">
                    {t('admin:blueprint.editor.dimensions.weightsTargetsHelp')}
                  </p>
                  {Object.entries(form.dimensions)
                    .filter(([, v]) => v.enabled)
                    .map(([dimId, val]) => {
                      const dimDef = DIMENSIONS.find((d) => d.id === dimId);
                      return (
                        <div key={dimId} className="rounded-tile border border-[var(--sy-rim)] bg-sy-glass p-3 space-y-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs rtl:text-[13px] text-[var(--text-faint)]">{dimId}</span>
                            <span className="text-sm font-medium text-[var(--text-secondary)]">
                              {dimDef?.nameKey ? t(`glossary:dimension.name.${dimDef.nameKey}`) : ''}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <Label className="text-xs rtl:text-[13px] text-[var(--text-faint)]">{t('admin:blueprint.editor.dimensions.weightLabel')}</Label>
                              <Input
                                type="number"
                                min="0"
                                max="5"
                                step="0.1"
                                value={val.weight}
                                onChange={(e) => setDim(dimId, 'weight', e.target.value)}
                                className="rounded-[14px] bg-sy-glass-2 border-sy-line-2 text-sy-text focus-visible:border-sy-text focus-visible:ring-0"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs rtl:text-[13px] text-[var(--text-faint)]">{t('admin:blueprint.editor.dimensions.targetLevelLabel')}</Label>
                              <Input
                                type="number"
                                min="0"
                                max="5"
                                step="0.1"
                                value={val.target_level}
                                onChange={(e) => setDim(dimId, 'target_level', e.target.value)}
                                placeholder={t('admin:blueprint.editor.dimensions.targetLevelPlaceholder')}
                                className="rounded-[14px] bg-sy-glass-2 border-sy-line-2 text-sy-text focus-visible:border-sy-text focus-visible:ring-0 placeholder:text-sy-faint"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs rtl:text-[13px] text-[var(--text-faint)]">{t('admin:blueprint.editor.dimensions.rationaleLabel')}</Label>
                              <Input
                                value={val.rationale}
                                onChange={(e) => setDim(dimId, 'rationale', e.target.value)}
                                placeholder={t('admin:blueprint.editor.dimensions.rationalePlaceholder')}
                                className="rounded-[14px] bg-sy-glass-2 border-sy-line-2 text-sy-text focus-visible:border-sy-text focus-visible:ring-0 placeholder:text-sy-faint"
                              />
                            </div>
                          </div>

                          {/* Demand-tagging matrix */}
                          {(() => {
                            const outcomes = (form.critical_outcomes || '').split('\n').filter(Boolean);
                            const tasks = (form.critical_tasks || '').split('\n').filter(Boolean);
                            const rd = relevanceFor(val, form);
                            const rdNum = parseFloat(rd);
                            return (
                              <div className="mt-3 p-3 rounded-[14px] bg-sy-well">
                                <div className="text-xs rtl:text-[13px] text-sy-muted mb-2 flex items-center gap-2">
                                  <span>{t('admin:blueprint.editor.dimensions.addressedHeader')}</span>
                                  <span className="tabular-nums text-sy-muted">
                                    {t('admin:blueprint.editor.dimensions.rdSummary', { rd, total: outcomes.length + tasks.length })}
                                  </span>
                                  {rdNum < 0.20 && (
                                    <span className="px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--sy-butter)_22%,transparent)] text-[var(--sy-butter-ink)] text-[10px] rtl:text-[11.5px] font-semibold">
                                      {t('admin:blueprint.editor.dimensions.lowRelevance')}
                                    </span>
                                  )}
                                </div>
                                {outcomes.length > 0 && (
                                  <div className="mb-2">
                                    <div className="text-xs rtl:text-[13px] text-sy-muted mb-1">{t('admin:blueprint.editor.dimensions.outcomesHeader')}</div>
                                    {outcomes.map((o, i) => (
                                      <label key={`o-${i}`} className="flex items-start gap-2 text-xs rtl:text-[13px] text-sy-text mb-1 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={isAddressed(val, 'outcome', i)}
                                          onChange={() => setDim(dimId, 'addressed_demands', toggleDemandFor(val, 'outcome', i))}
                                          className="mt-0.5 accent-[var(--sy-ink)]"
                                        />
                                        <span>{o}</span>
                                      </label>
                                    ))}
                                  </div>
                                )}
                                {tasks.length > 0 && (
                                  <div>
                                    <div className="text-xs rtl:text-[13px] text-sy-muted mb-1">{t('admin:blueprint.editor.dimensions.tasksHeader')}</div>
                                    {tasks.map((task, i) => (
                                      <label key={`t-${i}`} className="flex items-start gap-2 text-xs rtl:text-[13px] text-sy-text mb-1 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={isAddressed(val, 'task', i)}
                                          onChange={() => setDim(dimId, 'addressed_demands', toggleDemandFor(val, 'task', i))}
                                          className="mt-0.5 accent-[var(--sy-ink)]"
                                        />
                                        <span>{task}</span>
                                      </label>
                                    ))}
                                  </div>
                                )}
                                {outcomes.length === 0 && tasks.length === 0 && (
                                  <p className="text-xs rtl:text-[13px] text-sy-muted italic">
                                    {t('admin:blueprint.editor.dimensions.noDemands')}
                                  </p>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      );
                    })}
                  {enabledDimCount === 0 && (
                    <p className="text-sm text-[var(--text-faint)] italic">{t('admin:blueprint.editor.dimensions.emptyDimensions')}</p>
                  )}

                  {/* Version change fields — non-draft edits only */}
                  {isEditing && form.approval_status !== 'draft' && (
                    <div className="mt-4 p-3 rounded-tile bg-sy-well">
                      <h4 className="text-sm font-semibold tracking-[-0.005em] text-sy-text mb-2">{t('admin:blueprint.editor.versionChange.heading')}</h4>
                      <div className="space-y-2">
                        <select
                          value={form.change_type || 'minor'}
                          onChange={(e) => setForm((f) => ({ ...f, change_type: e.target.value }))}
                          className="w-full rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3 py-2 text-sm text-sy-text focus:border-sy-text focus:outline-none"
                        >
                          <option value="patch">{t('admin:blueprint.editor.versionChange.patch')}</option>
                          <option value="minor">{t('admin:blueprint.editor.versionChange.minor')}</option>
                          <option value="major">{t('admin:blueprint.editor.versionChange.major')}</option>
                        </select>
                        <textarea
                          value={form.change_summary || ''}
                          onChange={(e) => setForm((f) => ({ ...f, change_summary: e.target.value }))}
                          placeholder={t('admin:blueprint.editor.versionChange.summaryPlaceholder')}
                          rows={3}
                          className="w-full rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3 py-2 text-sm text-sy-text placeholder:text-sy-faint focus:border-sy-text focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Step 5: Context Flags */}
              {step === 5 && (
                <>
                  <p className="text-sm text-[var(--text-faint)]">{t('admin:blueprint.editor.dimensions.contextFlagsHelp')}</p>
                  <div className="space-y-2">
                    {[
                      { key: 'regulated', i18nKey: 'regulated' },
                      { key: 'innovation_heavy', i18nKey: 'innovationHeavy' },
                      { key: 'high_stakes', i18nKey: 'highStakes' },
                      { key: 'customer_facing', i18nKey: 'customerFacing' },
                    ].map((flag) => (
                      <label
                        key={flag.key}
                        className="flex items-center gap-2 rounded-[14px] border border-sy-line p-3 cursor-pointer hover:border-sy-line-2 hover:bg-sy-well transition-colors duration-200 text-sy-text"
                      >
                        <input
                          type="checkbox"
                          checked={form.context_flags[flag.key] || false}
                          onChange={(e) =>
                            set('context_flags', { ...form.context_flags, [flag.key]: e.target.checked })
                          }
                          className="h-4 w-4 rounded accent-[var(--sy-ink)]"
                        />
                        <span className="text-sm">{t(`admin:blueprint.common.flag.${flag.i18nKey}`)}</span>
                      </label>
                    ))}
                  </div>
                </>
              )}

              {/* Step 6: Review & Submit */}
              {step === 6 && (
                <>
                  <div className="space-y-3 text-sm">
                    <div className="grid grid-cols-2 gap-x-8 gap-y-1">
                      <span className="text-[var(--text-faint)]">{t('admin:blueprint.editor.review.code')}</span>
                      <span className="font-medium text-[var(--text-primary)]">{form.blueprint_code || t('admin:blueprint.editor.review.missingValue')}</span>
                      <span className="text-[var(--text-faint)]">{t('admin:blueprint.editor.review.title')}</span>
                      <span className="font-medium text-[var(--text-primary)]">{form.role_title || t('admin:blueprint.editor.review.missingValue')}</span>
                      <span className="text-[var(--text-faint)]">{t('admin:blueprint.editor.review.family')}</span>
                      <span className="text-[var(--text-secondary)]">{form.job_family || t('admin:blueprint.editor.review.missingValue')}</span>
                      <span className="text-[var(--text-faint)]">{t('admin:blueprint.editor.review.level')}</span>
                      <span className="text-[var(--text-secondary)]">{form.role_level || t('admin:blueprint.editor.review.missingValue')}</span>
                      <span className="text-[var(--text-faint)]">{t('admin:blueprint.editor.review.confidence')}</span>
                      <span className="text-[var(--text-secondary)]">{form.confidence_score || t('admin:blueprint.editor.review.missingValue')}</span>
                    </div>
                    <Separator className="bg-transparent" />
                    <div>
                      <h4 className="font-medium text-[var(--text-primary)]">{t('admin:blueprint.editor.review.criticalOutcomes')}</h4>
                      <ul className="ml-4 list-disc text-[var(--text-muted)]">
                        {form.critical_outcomes.split('\n').filter(Boolean).map((o, i) => (
                          <li key={i}>{o}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-medium text-[var(--text-primary)]">{t('admin:blueprint.editor.review.criticalTasks')}</h4>
                      <ol className="ml-4 list-decimal text-[var(--text-muted)]">
                        {form.critical_tasks.split('\n').filter(Boolean).map((task, i) => (
                          <li key={i}>{task}</li>
                        ))}
                      </ol>
                    </div>
                    <div>
                      <h4 className="font-medium text-[var(--text-primary)]">{t('admin:blueprint.editor.review.evidenceSources')}</h4>
                      <ul className="ml-4 list-disc text-[var(--text-muted)]">
                        {form.evidence_sources.split('\n').filter(Boolean).map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <Separator className="bg-transparent" />
                    <div>
                      <h4 className="font-medium text-[var(--text-primary)]">{t('admin:blueprint.editor.review.dimensionsCount', { count: enabledDimCount })}</h4>
                      <div className="mt-1 space-y-1">
                        {Object.entries(form.dimensions)
                          .filter(([, v]) => v.enabled)
                          .map(([dimId, v]) => (
                            <div key={dimId} className="flex items-center gap-3 rounded bg-transparent px-2 py-1 text-xs rtl:text-[13px]">
                              <span className="font-mono font-semibold text-sy-text">{dimId}</span>
                              <span className="text-[var(--text-muted)]">{t('admin:blueprint.editor.review.weightShort', { weight: v.weight })}</span>
                              {v.target_level && <span className="text-[var(--text-muted)]">{t('admin:blueprint.editor.review.targetShort', { target: v.target_level })}</span>}
                              {v.rationale && <span className="text-[var(--text-faint)] truncate max-w-[200px]">{v.rationale}</span>}
                            </div>
                          ))}
                      </div>
                    </div>
                    {(form.excluded_dimensions || []).filter((ex) => ex.dimension_id).length > 0 && (
                      <div>
                        <h4 className="font-medium text-[var(--text-primary)]">{t('admin:blueprint.editor.review.excludedDimensions')}</h4>
                        <div className="mt-1 space-y-1">
                          {(form.excluded_dimensions || [])
                            .filter((ex) => ex.dimension_id)
                            .map((ex, i) => (
                              <div key={i} className="flex items-start gap-3 rounded bg-transparent px-2 py-1 text-xs rtl:text-[13px]">
                                <span className="font-mono font-semibold text-sy-muted line-through shrink-0">{ex.dimension_id}</span>
                                <span className="text-[var(--text-faint)]">{ex.rationale || t('admin:blueprint.editor.review.noRationale')}</span>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                    <Separator className="bg-transparent" />
                    <div>
                      <h4 className="font-medium text-[var(--text-primary)]">{t('admin:blueprint.editor.review.contextFlags')}</h4>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {Object.entries(form.context_flags)
                          .filter(([, v]) => v)
                          .map(([k]) => {
                            const i18nKey = {
                              regulated: 'regulated',
                              innovation_heavy: 'innovationHeavy',
                              high_stakes: 'highStakes',
                              customer_facing: 'customerFacing',
                            }[k];
                            return (
                              <span key={k} className="rounded-full bg-transparent px-2 py-0.5 text-xs rtl:text-[13px] capitalize text-[var(--text-muted)]">
                                {i18nKey ? t(`admin:blueprint.common.flag.${i18nKey}`) : k.replace('_', ' ')}
                              </span>
                            );
                          })}
                        {Object.values(form.context_flags).every((v) => !v) && (
                          <span className="text-[var(--text-faint)] text-xs rtl:text-[13px]">{t('admin:blueprint.editor.review.noFlagsSelected')}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* "Why is this blocked?" disclosure */}
                  {gateFailureList.length > 0 && (
                    <details className="text-sm text-sy-muted mt-4 rounded-tile bg-sy-well p-3">
                      <summary className="cursor-pointer font-semibold text-sy-text">{t('admin:blueprint.editor.gates.whyBlocked')}</summary>
                      <ul className="ml-4 mt-2 list-disc space-y-1">
                        {gateFailureList.map((f, i) => (
                          <li key={i} className="text-xs rtl:text-[13px]">{f}</li>
                        ))}
                      </ul>
                    </details>
                  )}

                  {/* ── Verification section ────────────────────────────── */}
                  <Separator className="bg-[var(--divider)] mt-6" />
                  <div className="mt-4 space-y-3">
                    <h4 className="font-medium text-[var(--text-primary)]">{t('admin:blueprint.editor.verification.heading')}</h4>
                    {!isEditing && (
                      <p className="text-xs rtl:text-[13px] text-[var(--text-faint)]">{t('admin:blueprint.editor.verification.saveFirst')}</p>
                    )}
                    {isEditing && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={gateLoading}
                        onClick={handleRunGateCheck}
                        className="rounded-full border border-sy-line-2 bg-sy-glass text-sy-text hover:bg-sy-glass-2"
                      >
                        {gateLoading ? t('admin:blueprint.editor.verification.running') : t('admin:blueprint.editor.verification.runGateCheck')}
                      </Button>
                    )}
                    <GateReportPanel
                      report={gateReport}
                      loading={gateLoading}
                      error={gateError}
                    />
                  </div>

                  {/* Customize Form CTA — only on approved/validated blueprints */}
                  {isEditing && ['approved', 'validated'].includes(form.approval_status) && (
                    <div className="mt-6 rounded-tile border border-[color-mix(in_srgb,var(--sy-pine)_30%,transparent)] bg-[color-mix(in_srgb,var(--sy-pine)_7%,transparent)] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="font-medium text-[var(--text-primary)]">{t('admin:blueprint.editor.customizeForm.heading')}</h4>
                          <p className="text-xs rtl:text-[13px] text-[var(--text-faint)] mt-1">
                            {t('admin:blueprint.editor.customizeForm.description')}
                          </p>
                        </div>
                        {!showBaseFormPicker && (
                          <div className="shrink-0 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openBaseFormPicker('customize')}
                              className="px-4 py-2 rounded-full text-sm font-semibold bg-sy-ink text-sy-on-ink hover:brightness-115"
                            >
                              {t('admin:blueprint.editor.customizeForm.customizeCta')}
                            </button>
                            <button
                              type="button"
                              onClick={() => openBaseFormPicker('assign')}
                              className="px-4 py-2 text-sm font-semibold rounded-full border border-sy-line-2 bg-sy-glass text-sy-text hover:bg-sy-glass-2"
                            >
                              {t('admin:blueprint.editor.customizeForm.assignCta')}
                            </button>
                          </div>
                        )}
                      </div>

                      {showBaseFormPicker && (
                        <div className="mt-4 space-y-3">
                          <Label htmlFor="base-form-select" className="text-xs rtl:text-[13px] text-[var(--text-muted)]">
                            {t('admin:blueprint.editor.customizeForm.baseFormLabel')}
                          </Label>
                          {baseFormsLoading && (
                            <p className="text-xs rtl:text-[13px] text-[var(--text-faint)]">{t('admin:blueprint.editor.customizeForm.loadingForms')}</p>
                          )}
                          {baseFormsError && (
                            <div className="space-y-2">
                              <p className="text-xs rtl:text-[13px] text-sy-bad">{baseFormsError}</p>
                              <Input
                                id="base-form-select"
                                placeholder={t('admin:blueprint.editor.customizeForm.formUuidPlaceholder')}
                                value={selectedBaseFormId}
                                onChange={(e) => setSelectedBaseFormId(e.target.value)}
                              />
                            </div>
                          )}
                          {!baseFormsLoading && !baseFormsError && baseForms.length === 0 && (
                            <div className="space-y-2">
                              <p className="text-xs rtl:text-[13px] text-[var(--text-faint)]">{t('admin:blueprint.editor.customizeForm.noFormsHint')}</p>
                              <Input
                                id="base-form-select"
                                placeholder={t('admin:blueprint.editor.customizeForm.noFormsPlaceholder')}
                                value={selectedBaseFormId}
                                onChange={(e) => setSelectedBaseFormId(e.target.value)}
                              />
                            </div>
                          )}
                          {!baseFormsLoading && !baseFormsError && baseForms.length > 0 && (
                            <select
                              id="base-form-select"
                              value={selectedBaseFormId}
                              onChange={(e) => setSelectedBaseFormId(e.target.value)}
                              className="w-full rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3 py-2 text-sm text-[var(--text-primary)]"
                            >
                              {baseForms.map((f) => (
                                <option key={f.id} value={f.id} className="bg-sy-solid text-sy-text">
                                  {f.name || f.code || f.id}
                                </option>
                              ))}
                            </select>
                          )}
                          {cloneError && (
                            <p className="text-xs rtl:text-[13px] text-sy-bad">{cloneError}</p>
                          )}
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={pickerMode === 'assign' ? confirmAssignDirectly : confirmCloneSessionForm}
                              disabled={cloneLoading || !selectedBaseFormId}
                              className={`px-4 py-2 rounded-full text-sm font-semibold ${
                                cloneLoading || !selectedBaseFormId
                                  ? 'bg-sy-well text-sy-muted cursor-not-allowed'
                                  : 'bg-sy-ink text-sy-on-ink hover:brightness-115'
                              }`}
                            >
                              {pickerMode === 'assign'
                                ? t('admin:blueprint.editor.customizeForm.continueToAssign')
                                : (cloneLoading
                                    ? t('admin:blueprint.editor.customizeForm.creating')
                                    : t('admin:blueprint.editor.customizeForm.createSessionForm'))}
                            </button>
                            <button
                              type="button"
                              onClick={() => { setShowBaseFormPicker(false); setCloneError(null); }}
                              disabled={cloneLoading}
                              className="px-4 py-2 text-sm font-semibold rounded-full border border-sy-line-2 bg-sy-glass text-sy-text hover:bg-sy-glass-2"
                            >
                              {t('admin:blueprint.editor.customizeForm.cancel')}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* BQ Subscores sidebar — always visible */}
        <div className="w-56 shrink-0">
          <BQSubscoresPanel
            bq={bqScore}
            subscores={bqSubscores}
            methodNotes={bqMethodNotes}
            onRecompute={recomputeBQ}
          />
        </div>
      </div>

      {/* Reviewers panel — edit mode only */}
      {isEditing && (
        <ReviewersPanel
          blueprintId={id}
          form={form}
          bqSubscores={bqSubscores}
          bqMethodNotes={bqMethodNotes}
        />
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={() => step > 0 ? setStep(step - 1) : navigate('/admin/blueprints')}
          className="rounded-full border border-sy-line-2 bg-sy-glass text-sy-text hover:bg-sy-glass-2"
        >
          {step === 0 ? t('admin:blueprint.editor.actions.cancel') : t('admin:blueprint.editor.actions.back')}
        </Button>
        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-2">
            {step < STEP_KEYS.length - 1 ? (
              <Button
                onClick={() => setStep(step + 1)}
                className="rounded-full bg-sy-ink text-sy-on-ink hover:bg-sy-ink hover:brightness-115"
              >
                {t('admin:blueprint.editor.actions.next')}
              </Button>
            ) : (
              <>
                <Button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="rounded-full bg-sy-ink text-sy-on-ink hover:bg-sy-ink hover:brightness-115"
                >
                  {loading
                    ? t('admin:blueprint.editor.actions.saving')
                    : isEditing
                      ? t('admin:blueprint.editor.actions.updateAssessment')
                      : t('admin:blueprint.editor.actions.createAssessment')}
                </Button>
                {isEditing && (
                  <div className="flex flex-col items-end gap-1">
                    <button
                      onClick={requestReview}
                      disabled={!canRequestReview || reviewLoading}
                      className={`px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
                        canRequestReview && !reviewLoading
                          ? 'bg-sy-pine text-sy-on-pine hover:brightness-115'
                          : 'bg-sy-well text-sy-muted cursor-not-allowed'
                      }`}
                    >
                      {reviewLoading
                        ? t('admin:blueprint.editor.actions.submitting')
                        : t('admin:blueprint.editor.actions.requestReview')}
                    </button>
                    {gateReportBlocked && (
                      <span className="text-xs rtl:text-[13px] text-sy-bad">{t('admin:blueprint.editor.actions.fixFailingGates')}</span>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
