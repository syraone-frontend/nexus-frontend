/**
 * BlueprintEditor.jsx
 * Multi-step form for creating / editing role blueprints.
 */

import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '@/services/api';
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

const JOB_FAMILIES = [
  'Strategy', 'Operations', 'Sales', 'Product', 'Engineering',
  'People', 'Finance', 'Risk', 'General Management', 'Other',
];

const JOB_LEVELS = [
  'IC', 'Professional', 'Manager', 'Senior Manager', 'Director', 'Executive',
];

const DIMENSIONS = [
  { id: 'D1-CE', label: 'Conscientiousness & Execution', domain: 'D1 Personality' },
  { id: 'D1-EO', label: 'Emotional Openness', domain: 'D1 Personality' },
  { id: 'D1-ES', label: 'Emotional Stability', domain: 'D1 Personality' },
  { id: 'D1-IN', label: 'Intellectual Curiosity', domain: 'D1 Personality' },
  { id: 'D1-IO', label: 'Interpersonal Orientation', domain: 'D1 Personality' },
  { id: 'D1-SA', label: 'Self-Assurance', domain: 'D1 Personality' },
  { id: 'D2-AR', label: 'Abstract Reasoning', domain: 'D2 Cognitive' },
  { id: 'D2-DC', label: 'Decision Calibration', domain: 'D2 Cognitive' },
  { id: 'D2-LA', label: 'Learning Agility', domain: 'D2 Cognitive' },
  { id: 'D2-NR', label: 'Numerical Reasoning', domain: 'D2 Cognitive' },
  { id: 'D2-SST', label: 'Systems Thinking', domain: 'D2 Cognitive' },
  { id: 'D2-VR', label: 'Verbal Reasoning', domain: 'D2 Cognitive' },
  { id: 'D4-RC', label: 'Relational Capital', domain: 'D4 Leadership' },
  { id: 'D4-RM', label: 'Resource Management', domain: 'D4 Leadership' },
  { id: 'D4-SA', label: 'Strategic Alignment', domain: 'D4 Leadership' },
  { id: 'D4-SO', label: 'Stakeholder Orientation', domain: 'D4 Leadership' },
  { id: 'D4-SR', label: 'Self-Regulation', domain: 'D4 Leadership' },
  { id: 'D4-TC', label: 'Team Catalysis', domain: 'D4 Leadership' },
];

const ALL_DIMENSION_IDS = DIMENSIONS.map((d) => d.id);

const STEPS = [
  'Role Identity',
  'Outcomes & Tasks',
  'Evidence Sources',
  'Dimensions',
  'Weights & Targets',
  'Context Flags',
  'Review & Submit',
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
  const rows = [
    { k: 'E_evidence',             label: 'Evidence completeness', weight: 0.30 },
    { k: 'C_clarity',              label: 'Construct clarity',     weight: 0.25 },
    { k: 'S_sme_agreement',        label: 'SME agreement',         weight: 0.20 },
    { k: 'W_weight_justification', label: 'Weight justification',  weight: 0.15 },
    { k: 'R_role_specificity',     label: 'Role-level specificity', weight: 0.10 },
  ];

  // J/M/S/P breakdown shown only when recompute-bq v2 was used
  const showEBreakdown = methodNotes?.E === 'v2_derived' && subscores;

  return (
    <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-zinc-200">Blueprint Quality</h3>
        <button
          onClick={onRecompute}
          className="text-xs px-2 py-1 rounded bg-zinc-700 hover:bg-zinc-600 text-zinc-300 transition-colors"
        >
          Recompute
        </button>
      </div>
      <div className="text-2xl font-bold text-zinc-100 mb-3">
        {bq != null ? bq.toFixed(3) : '—'}
      </div>
      <table className="w-full text-xs">
        <tbody>
          {rows.map((r) => (
            <tr key={r.k} className="border-t border-zinc-800">
              <td className="py-1 text-zinc-400">{r.label}</td>
              <td className="py-1 text-right text-zinc-300">
                {subscores?.[r.k] != null ? subscores[r.k].toFixed(2) : '—'}
              </td>
              <td className="py-1 text-right text-zinc-500">×{r.weight}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* E v2 breakdown: J / M / S / P */}
      {showEBreakdown && (
        <div className="mt-3 pt-3 border-t border-zinc-800">
          <div className="text-xs text-zinc-400 mb-2">Evidence Quality (v2)</div>
          <div className="grid grid-cols-4 gap-1 text-xs text-center">
            {['J', 'M', 'S', 'P'].map((k) => (
              <div key={k}>
                <div className="text-zinc-500">{k}</div>
                <div className="text-zinc-200">
                  {subscores[`evidence_${k}`] != null
                    ? subscores[`evidence_${k}`].toFixed(2)
                    : '—'}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-1 text-xs text-zinc-500 text-center">
            E = {subscores.E_evidence != null ? subscores.E_evidence.toFixed(3) : '—'}
            {subscores.E_evidence != null && subscores.E_evidence < 0.50 && (
              <span className="ml-1 text-amber-400">(advisory)</span>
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
function computeGateFailures(form) {
  const failures = [];

  const evidenceLines = (form.evidence_sources || '').split('\n').filter(Boolean);
  if (!evidenceLines.length) failures.push('No evidence sources');

  const selectedDims = Object.entries(form.dimensions || {}).filter(([, v]) => v.enabled);
  if (selectedDims.length < 3) {
    failures.push(`Only ${selectedDims.length} dimension${selectedDims.length === 1 ? '' : 's'} selected (need 3+)`);
  }
  for (const [dimId, v] of selectedDims) {
    if (!(v.rationale || '').trim()) {
      failures.push(`Dimension ${dimId} has no rationale`);
    }
  }

  const excluded = form.excluded_dimensions || [];
  for (const ex of excluded) {
    if (!(ex.rationale || '').trim()) {
      failures.push(`Excluded dimension ${ex.dimension_id || '(unset)'} has no rationale`);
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
function ReviewersPanel({ blueprintId, form, bqSubscores, bqMethodNotes }) {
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
  useEffect(() => { load(); }, [blueprintId]);

  async function invite() {
    setError(null);
    try {
      await api.post(`/blueprints/${blueprintId}/reviewers`, { user_id: inviteUserId });
      setInviteUserId("");
      await load();
    } catch (e) {
      setError(e.response?.data?.detail || e.message);
    }
  }

  async function uninvite(rid) {
    if (!confirm("Remove this reviewer?")) return;
    await api.delete(`/blueprints/${blueprintId}/reviewers/${rid}`);
    await load();
  }

  const STATUS_COLORS = {
    invited: "bg-zinc-700 text-zinc-200",
    submitted: "bg-emerald-700 text-emerald-100",
    withdrawn: "bg-zinc-800 text-zinc-500 line-through",
  };

  return (
    <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4 mt-6">
      <h3 className="text-lg font-semibold text-zinc-100 mb-3">Reviewers</h3>

      <div className="mb-4">
        {reviewers.length === 0 ? (
          <p className="text-sm text-zinc-400">No reviewers invited yet.</p>
        ) : (
          <ul className="space-y-2">
            {reviewers.map(r => (
              <li key={r.id} className="flex items-center justify-between text-sm">
                <span className="font-mono text-zinc-300">{r.user_id.slice(0, 8)}…</span>
                <span className={`px-2 py-0.5 rounded text-xs ${STATUS_COLORS[r.status]}`}>
                  {r.status}{r.is_legacy ? " (legacy)" : ""}
                </span>
                {r.status !== "submitted" && (
                  <button onClick={() => uninvite(r.id)} className="text-xs text-rose-400">Remove</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex gap-2 mb-4">
        <input
          value={inviteUserId}
          onChange={e => setInviteUserId(e.target.value)}
          placeholder="User UUID to invite"
          className="flex-1 px-2 py-1 rounded bg-zinc-800 border border-zinc-700 text-sm"
        />
        <button onClick={invite} disabled={!inviteUserId}
                className="px-3 py-1 rounded bg-emerald-700 disabled:bg-zinc-700 text-sm">
          Invite
        </button>
      </div>
      {error && <div className="text-sm text-rose-300 mb-2">{JSON.stringify(error)}</div>}

      {/* E breakdown card — shown when subscores contain evidence components */}
      {bqSubscores && (bqSubscores.evidence_J != null || bqSubscores.E_evidence != null) && (
        <div className="rounded border border-zinc-700 bg-zinc-950 p-3 mb-4">
          <div className="text-sm font-semibold text-zinc-200 mb-2">Evidence Quality (E)</div>
          <div className="grid grid-cols-4 gap-2 text-xs text-center">
            {['J', 'M', 'S', 'P'].map(k => (
              <div key={k}>
                <div className="text-zinc-500">{k}</div>
                <div className="text-zinc-200">
                  {bqSubscores[`evidence_${k}`] != null
                    ? bqSubscores[`evidence_${k}`].toFixed(2)
                    : '—'}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-2 text-xs text-zinc-400 text-center">
            E_composite = <strong className="text-zinc-200">
              {bqSubscores.E_evidence != null ? bqSubscores.E_evidence.toFixed(3) : '—'}
            </strong>
            {bqSubscores.E_evidence != null && bqSubscores.E_evidence < 0.50 && (
              <span className="ml-2 text-amber-400">(advisory threshold not met)</span>
            )}
          </div>
        </div>
      )}

      {agreement && agreement.submitted_reviewer_count >= 2 && (
        <div className="border-t border-zinc-700 pt-3">
          <div className="text-sm text-zinc-400 mb-2">
            Mean agreement (A̅): <strong className="text-zinc-200">{agreement.mean_A?.toFixed(3)}</strong>
            <span className="ml-2 text-zinc-500">({agreement.submitted_reviewer_count} reviewers)</span>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-zinc-400 border-b border-zinc-800">
                <th className="text-left py-1">Dimension</th>
                <th className="text-right">A_d</th>
                <th className="text-right">R_d</th>
                <th className="text-right">Endorse</th>
                <th className="text-right">Reject</th>
                <th className="text-right">Abstain</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(agreement.per_dimension).map(([dim, b]) => {
                const rd = form ? rdForDim(dim, form) : null;
                const rdLow = rd != null && rd < 0.20;
                return (
                  <tr key={dim} className="border-t border-zinc-800">
                    <td className="py-1 text-zinc-300">{dim}</td>
                    <td className="text-right">{b.A_d.toFixed(2)}</td>
                    <td className={`text-right ${rdLow ? 'text-rose-400' : 'text-zinc-300'}`}>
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
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = !!id;

  const [step, setStep] = useState(0);
  const [form, setForm] = useState(INITIAL_FORM);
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
          critical_tasks: (bp.critical_tasks || []).join('\n'),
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
        setError('Failed to load assessment');
      }
    })();
  }, [id, isEditing]);

  const set = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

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
    const dims = Object.entries(form.dimensions)
      .filter(([, v]) => v.enabled)
      .map(([dimId, v]) => ({
        dimension_id: dimId,
        weight: Number(v.weight) || 1.0,
        required: true,
        target_level: v.target_level ? Number(v.target_level) : null,
        rationale: v.rationale || null,
        excluded: false,
        addressed_demands: v.addressed_demands || [],
      }));

    const payload = {
      blueprint_code: form.blueprint_code,
      role_title: form.role_title,
      role_level: form.role_level,
      job_family: form.job_family,
      critical_outcomes: lines(form.critical_outcomes),
      critical_tasks: lines(form.critical_tasks),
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
      setError(err.response?.data?.detail || 'Failed to save assessment');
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
      setBaseFormsError(e?.response?.data?.detail || e.message || 'Failed to load forms');
    } finally {
      setBaseFormsLoading(false);
    }
  };

  const confirmCloneSessionForm = async () => {
    if (!selectedBaseFormId) {
      setCloneError('Please select a base form');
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
      setCloneError(e?.response?.data?.detail || e.message || 'Failed to create session form');
    } finally {
      setCloneLoading(false);
    }
  };

  // Assign-directly flow — skips customization; routes to Sessions with form_id prefilled
  const confirmAssignDirectly = () => {
    if (!selectedBaseFormId) {
      setCloneError('Please select a base form');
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

      const token = api.defaults?.headers?.common?.Authorization?.replace('Bearer ', '');
      const resp = await fetch(`/api/v1/blueprints/${id}/submit-review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ reason: 'ready for review' }),
      });

      if (resp.status === 422) {
        const body = await resp.json();
        setGateErrors(body.detail || body);
        return;
      }
      if (!resp.ok) {
        throw new Error(await resp.text());
      }
      navigate('/admin/blueprints');
    } catch (e) {
      setGateErrors({ message: String(e) });
    } finally {
      setReviewLoading(false);
    }
  };

  // Gate checks (client-side)
  const gateFailureList = computeGateFailures(form);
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
          title={isEditing ? 'Edit Assessment' : 'New Assessment'}
          subtitle={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}
          glowColor="violet"
        />
        {isEditing && form.approval_status && (
          <div className="mt-1 flex items-center gap-2">
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
              { draft: 'bg-transparent text-[var(--text-muted)]',
                under_review: 'bg-sky-400/10 text-sky-400',
                approved: 'bg-emerald-400/10 text-emerald-400',
                validated: 'bg-emerald-400/10 text-emerald-400',
                deprecated: 'bg-orange-400/10 text-orange-400',
                archived: 'bg-transparent text-[var(--text-faint)]',
              }[form.approval_status] || 'bg-transparent text-[var(--text-muted)]'
            }`}>
              {form.approval_status.replace('_', ' ')}
            </span>
            {gateReport && <ValidityTierPill tier={gateReport.validity_tier} />}
          </div>
        )}
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-1">
        {STEPS.map((label, i) => (
          <button
            key={label}
            onClick={() => setStep(i)}
            className={`flex-1 rounded-full py-1 text-center text-[10px] font-medium transition-all duration-200 ${
              i === step
                ? 'bg-cyan-400 text-black'
                : i < step
                  ? 'bg-white/[0.1] text-[var(--text-muted)]'
                  : 'bg-transparent text-[var(--text-faint)]'
            }`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      {/* Gate errors from 422 */}
      {gateErrors && (
        <div className="mb-4 p-3 rounded bg-red-900/40 border border-red-700">
          <div className="font-semibold text-red-200">Cannot submit for review:</div>
          <div className="text-sm text-red-100">{gateErrors.message || gateErrors.rule_violated}</div>
          {Array.isArray(gateErrors.missing) && gateErrors.missing.length > 0 && (
            <ul className="text-xs text-red-200 mt-1">
              {gateErrors.missing.map((m) => (
                <li key={m}>• {m}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-md border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-400">
          {error}
        </div>
      )}

      {/* Main layout: form + BQ sidebar */}
      <div className="flex gap-4 items-start">
        {/* Form card */}
        <div className="flex-1 min-w-0">
          <Card className="bg-transparent border-[var(--divider)]">
            <CardContent className="space-y-4 pt-6">
              {/* Step 0: Role Identity */}
              {step === 0 && (
                <>
                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">Assessment Code</Label>
                    <Input
                      value={form.blueprint_code}
                      onChange={(e) => set('blueprint_code', e.target.value)}
                      placeholder="e.g. ENG-SR-001"
                      disabled={isEditing}
                      className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">Role Title</Label>
                    <Input
                      value={form.role_title}
                      onChange={(e) => set('role_title', e.target.value)}
                      placeholder="e.g. Senior Software Engineer"
                      className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-[var(--text-muted)]">Job Family</Label>
                      <select
                        value={form.job_family}
                        onChange={(e) => set('job_family', e.target.value)}
                        className="w-full rounded-md border border-[var(--divider)] bg-transparent px-3 py-2 text-sm text-[var(--text-primary)] shadow-sm focus:border-cyan-400/50 focus:outline-none"
                      >
                        <option value="">Select...</option>
                        {JOB_FAMILIES.map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[var(--text-muted)]">Role Level</Label>
                      <select
                        value={form.role_level}
                        onChange={(e) => set('role_level', e.target.value)}
                        className="w-full rounded-md border border-[var(--divider)] bg-transparent px-3 py-2 text-sm text-[var(--text-primary)] shadow-sm focus:border-cyan-400/50 focus:outline-none"
                      >
                        <option value="">Select...</option>
                        {JOB_LEVELS.map((l) => (
                          <option key={l} value={l}>{l}</option>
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
                    <Label className="text-[var(--text-muted)]">Critical Outcomes</Label>
                    <p className="text-xs text-[var(--text-faint)]">One outcome per line. What must this role achieve?</p>
                    <textarea
                      value={form.critical_outcomes}
                      onChange={(e) => set('critical_outcomes', e.target.value)}
                      rows={5}
                      className="w-full rounded-md border border-[var(--divider)] bg-transparent px-3 py-2 text-sm text-[var(--text-primary)] shadow-sm focus:border-cyan-400/50 focus:outline-none placeholder:text-[var(--text-mute2)]"
                      placeholder="Deliver high-quality code on schedule&#10;Mentor junior engineers&#10;Drive architectural decisions"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">Critical Tasks (ranked)</Label>
                    <p className="text-xs text-[var(--text-faint)]">One task per line, in priority order.</p>
                    <textarea
                      value={form.critical_tasks}
                      onChange={(e) => set('critical_tasks', e.target.value)}
                      rows={5}
                      className="w-full rounded-md border border-[var(--divider)] bg-transparent px-3 py-2 text-sm text-[var(--text-primary)] shadow-sm focus:border-cyan-400/50 focus:outline-none placeholder:text-[var(--text-mute2)]"
                      placeholder="Code review&#10;System design&#10;Sprint planning&#10;Technical documentation"
                    />
                  </div>
                </>
              )}

              {/* Step 2: Evidence Sources */}
              {step === 2 && (
                <>
                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">Evidence Sources</Label>
                    <p className="text-xs text-[var(--text-faint)]">One source per line. What data informs this assessment?</p>
                    <textarea
                      value={form.evidence_sources}
                      onChange={(e) => set('evidence_sources', e.target.value)}
                      rows={5}
                      className="w-full rounded-md border border-[var(--divider)] bg-transparent px-3 py-2 text-sm text-[var(--text-primary)] shadow-sm focus:border-cyan-400/50 focus:outline-none placeholder:text-[var(--text-mute2)]"
                      placeholder="360-degree feedback&#10;Technical assessment scores&#10;Performance reviews&#10;SME interviews"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">SME Confidence Score (0-1)</Label>
                    <p className="text-xs text-[var(--text-faint)]">How confident are SMEs in this assessment definition?</p>
                    <Input
                      type="number"
                      min="0"
                      max="1"
                      step="0.05"
                      value={form.confidence_score}
                      onChange={(e) => set('confidence_score', e.target.value)}
                      placeholder="0.80"
                      className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
                    />
                  </div>
                </>
              )}

              {/* Step 3: Dimension Selection */}
              {step === 3 && (
                <>
                  <p className="text-sm text-[var(--text-faint)]">
                    Select dimensions relevant to this role. {enabledDimCount} selected.
                  </p>
                  <div className="space-y-4">
                    {['D1 Personality', 'D2 Cognitive', 'D4 Leadership'].map((domain) => (
                      <div key={domain}>
                        <h3 className="mb-2 text-sm font-semibold text-[var(--text-muted)]">{domain}</h3>
                        <div className="grid grid-cols-2 gap-2">
                          {DIMENSIONS.filter((d) => d.domain === domain).map((dim) => {
                            const checked = form.dimensions[dim.id]?.enabled || false;
                            return (
                              <label
                                key={dim.id}
                                className={`flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm transition-all duration-200 ${
                                  checked
                                    ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-400'
                                    : 'border-[var(--divider)] hover:border-[var(--divider-strong)] text-[var(--text-muted)]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleDim(dim.id)}
                                  className="h-4 w-4 rounded accent-cyan-400"
                                />
                                <span>
                                  <span className="font-mono text-xs text-[var(--text-faint)]">{dim.id}</span>{' '}
                                  {dim.label}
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
                    <h4 className="text-sm font-semibold text-zinc-200 mb-1">Explicitly Excluded Dimensions</h4>
                    <p className="text-xs text-zinc-400 mb-3">
                      Dimensions you have deliberately left out must have a written rationale (spec governance rule: no hidden logic).
                    </p>
                    {(form.excluded_dimensions || []).map((ex, idx) => (
                      <div key={idx} className="flex gap-2 mb-2 items-start">
                        <select
                          value={ex.dimension_id}
                          onChange={(e) => updateExcluded(idx, 'dimension_id', e.target.value)}
                          className="rounded-md border border-[var(--divider)] bg-transparent px-2 py-1.5 text-xs text-[var(--text-primary)] focus:border-cyan-400/50 focus:outline-none min-w-[140px]"
                        >
                          <option value="">Select dimension…</option>
                          {ALL_DIMENSION_IDS.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                        <textarea
                          value={ex.rationale}
                          onChange={(e) => updateExcluded(idx, 'rationale', e.target.value)}
                          placeholder="Why is this dimension excluded from this role?"
                          rows={2}
                          className="flex-1 rounded-md border border-[var(--divider)] bg-transparent px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-mute2)] focus:border-cyan-400/50 focus:outline-none"
                        />
                        <button
                          onClick={() => removeExcluded(idx)}
                          className="mt-0.5 rounded-md px-2 py-1.5 text-xs text-rose-400 border border-rose-400/30 hover:bg-rose-400/10 transition-colors"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={addExcluded}
                      className="text-xs text-cyan-400 border border-cyan-400/30 rounded-md px-3 py-1.5 hover:bg-cyan-400/10 transition-colors"
                    >
                      + Add excluded dimension
                    </button>
                  </div>
                </>
              )}

              {/* Step 4: Weights & Targets */}
              {step === 4 && (
                <>
                  <p className="text-sm text-[var(--text-faint)]">
                    Set weight, target level, and rationale for each selected dimension.
                  </p>
                  {Object.entries(form.dimensions)
                    .filter(([, v]) => v.enabled)
                    .map(([dimId, val]) => {
                      const dimDef = DIMENSIONS.find((d) => d.id === dimId);
                      return (
                        <div key={dimId} className="rounded-md border border-[var(--divider)] p-3 space-y-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-[var(--text-faint)]">{dimId}</span>
                            <span className="text-sm font-medium text-[var(--text-secondary)]">{dimDef?.label}</span>
                          </div>
                          <div className="grid grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <Label className="text-xs text-[var(--text-faint)]">Weight</Label>
                              <Input
                                type="number"
                                min="0"
                                max="5"
                                step="0.1"
                                value={val.weight}
                                onChange={(e) => setDim(dimId, 'weight', e.target.value)}
                                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)]"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs text-[var(--text-faint)]">Target Level</Label>
                              <Input
                                type="number"
                                min="0"
                                max="5"
                                step="0.1"
                                value={val.target_level}
                                onChange={(e) => setDim(dimId, 'target_level', e.target.value)}
                                placeholder="e.g. 3.5"
                                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs text-[var(--text-faint)]">Rationale</Label>
                              <Input
                                value={val.rationale}
                                onChange={(e) => setDim(dimId, 'rationale', e.target.value)}
                                placeholder="Why this weight?"
                                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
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
                              <div className="mt-3 p-3 rounded bg-zinc-900 border border-zinc-800">
                                <div className="text-xs text-zinc-400 mb-2 flex items-center gap-2">
                                  <span>Critical demands this dimension addresses</span>
                                  <span className="text-zinc-500">
                                    R_d = {rd} ({outcomes.length + tasks.length} total)
                                  </span>
                                  {rdNum < 0.20 && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-rose-900/60 text-rose-300 text-[10px] font-medium">
                                      Low relevance
                                    </span>
                                  )}
                                </div>
                                {outcomes.length > 0 && (
                                  <div className="mb-2">
                                    <div className="text-xs text-zinc-500 mb-1">Outcomes:</div>
                                    {outcomes.map((o, i) => (
                                      <label key={`o-${i}`} className="flex items-start gap-2 text-xs text-zinc-300 mb-1 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={isAddressed(val, 'outcome', i)}
                                          onChange={() => setDim(dimId, 'addressed_demands', toggleDemandFor(val, 'outcome', i))}
                                          className="mt-0.5 accent-cyan-400"
                                        />
                                        <span>{o}</span>
                                      </label>
                                    ))}
                                  </div>
                                )}
                                {tasks.length > 0 && (
                                  <div>
                                    <div className="text-xs text-zinc-500 mb-1">Tasks:</div>
                                    {tasks.map((t, i) => (
                                      <label key={`t-${i}`} className="flex items-start gap-2 text-xs text-zinc-300 mb-1 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={isAddressed(val, 'task', i)}
                                          onChange={() => setDim(dimId, 'addressed_demands', toggleDemandFor(val, 'task', i))}
                                          className="mt-0.5 accent-cyan-400"
                                        />
                                        <span>{t}</span>
                                      </label>
                                    ))}
                                  </div>
                                )}
                                {outcomes.length === 0 && tasks.length === 0 && (
                                  <p className="text-xs text-zinc-600 italic">
                                    No outcomes or tasks defined. Go to Step 2 to add them.
                                  </p>
                                )}
                              </div>
                            );
                          })()}
                        </div>
                      );
                    })}
                  {enabledDimCount === 0 && (
                    <p className="text-sm text-[var(--text-faint)] italic">No dimensions selected. Go back to step 4.</p>
                  )}

                  {/* Version change fields — non-draft edits only */}
                  {isEditing && form.approval_status !== 'draft' && (
                    <div className="mt-4 p-3 rounded bg-zinc-900 border border-zinc-700">
                      <h4 className="text-sm font-semibold text-zinc-200 mb-2">Version Change (required for non-draft edits)</h4>
                      <div className="space-y-2">
                        <select
                          value={form.change_type || 'minor'}
                          onChange={(e) => setForm((f) => ({ ...f, change_type: e.target.value }))}
                          className="w-full rounded-md border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-200 focus:border-cyan-400/50 focus:outline-none"
                        >
                          <option value="patch">patch (bug fix / typo)</option>
                          <option value="minor">minor (added dimensions / adjusted weights)</option>
                          <option value="major">major (structural revision)</option>
                        </select>
                        <textarea
                          value={form.change_summary || ''}
                          onChange={(e) => setForm((f) => ({ ...f, change_summary: e.target.value }))}
                          placeholder="Describe what changed and why…"
                          rows={3}
                          className="w-full rounded-md border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-200 placeholder:text-zinc-500 focus:border-cyan-400/50 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Step 5: Context Flags */}
              {step === 5 && (
                <>
                  <p className="text-sm text-[var(--text-faint)]">Select context flags that apply to this role.</p>
                  <div className="space-y-2">
                    {[
                      { key: 'regulated', label: 'Regulated Environment' },
                      { key: 'innovation_heavy', label: 'Innovation Heavy' },
                      { key: 'high_stakes', label: 'High Stakes Decisions' },
                      { key: 'customer_facing', label: 'Customer Facing' },
                    ].map((flag) => (
                      <label
                        key={flag.key}
                        className="flex items-center gap-2 rounded-md border border-[var(--divider)] p-3 cursor-pointer hover:border-[var(--divider-strong)] transition-all duration-200 text-[var(--text-secondary)]"
                      >
                        <input
                          type="checkbox"
                          checked={form.context_flags[flag.key] || false}
                          onChange={(e) =>
                            set('context_flags', { ...form.context_flags, [flag.key]: e.target.checked })
                          }
                          className="h-4 w-4 rounded accent-cyan-400"
                        />
                        <span className="text-sm">{flag.label}</span>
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
                      <span className="text-[var(--text-faint)]">Code</span>
                      <span className="font-medium text-[var(--text-primary)]">{form.blueprint_code || '--'}</span>
                      <span className="text-[var(--text-faint)]">Title</span>
                      <span className="font-medium text-[var(--text-primary)]">{form.role_title || '--'}</span>
                      <span className="text-[var(--text-faint)]">Family</span>
                      <span className="text-[var(--text-secondary)]">{form.job_family || '--'}</span>
                      <span className="text-[var(--text-faint)]">Level</span>
                      <span className="text-[var(--text-secondary)]">{form.role_level || '--'}</span>
                      <span className="text-[var(--text-faint)]">Confidence</span>
                      <span className="text-[var(--text-secondary)]">{form.confidence_score || '--'}</span>
                    </div>
                    <Separator className="bg-transparent" />
                    <div>
                      <h4 className="font-medium text-[var(--text-primary)]">Critical Outcomes</h4>
                      <ul className="ml-4 list-disc text-[var(--text-muted)]">
                        {form.critical_outcomes.split('\n').filter(Boolean).map((o, i) => (
                          <li key={i}>{o}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-medium text-[var(--text-primary)]">Critical Tasks</h4>
                      <ol className="ml-4 list-decimal text-[var(--text-muted)]">
                        {form.critical_tasks.split('\n').filter(Boolean).map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ol>
                    </div>
                    <div>
                      <h4 className="font-medium text-[var(--text-primary)]">Evidence Sources</h4>
                      <ul className="ml-4 list-disc text-[var(--text-muted)]">
                        {form.evidence_sources.split('\n').filter(Boolean).map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <Separator className="bg-transparent" />
                    <div>
                      <h4 className="font-medium text-[var(--text-primary)]">Dimensions ({enabledDimCount})</h4>
                      <div className="mt-1 space-y-1">
                        {Object.entries(form.dimensions)
                          .filter(([, v]) => v.enabled)
                          .map(([dimId, v]) => (
                            <div key={dimId} className="flex items-center gap-3 rounded bg-transparent px-2 py-1 text-xs">
                              <span className="font-mono font-semibold text-cyan-400">{dimId}</span>
                              <span className="text-[var(--text-muted)]">w={v.weight}</span>
                              {v.target_level && <span className="text-[var(--text-muted)]">target={v.target_level}</span>}
                              {v.rationale && <span className="text-[var(--text-faint)] truncate max-w-[200px]">{v.rationale}</span>}
                            </div>
                          ))}
                      </div>
                    </div>
                    {(form.excluded_dimensions || []).filter((ex) => ex.dimension_id).length > 0 && (
                      <div>
                        <h4 className="font-medium text-[var(--text-primary)]">Excluded Dimensions</h4>
                        <div className="mt-1 space-y-1">
                          {(form.excluded_dimensions || [])
                            .filter((ex) => ex.dimension_id)
                            .map((ex, i) => (
                              <div key={i} className="flex items-start gap-3 rounded bg-transparent px-2 py-1 text-xs">
                                <span className="font-mono font-semibold text-rose-400 shrink-0">{ex.dimension_id}</span>
                                <span className="text-[var(--text-faint)]">{ex.rationale || '(no rationale)'}</span>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                    <Separator className="bg-transparent" />
                    <div>
                      <h4 className="font-medium text-[var(--text-primary)]">Context Flags</h4>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {Object.entries(form.context_flags)
                          .filter(([, v]) => v)
                          .map(([k]) => (
                            <span key={k} className="rounded-full bg-transparent px-2 py-0.5 text-xs capitalize text-[var(--text-muted)]">
                              {k.replace('_', ' ')}
                            </span>
                          ))}
                        {Object.values(form.context_flags).every((v) => !v) && (
                          <span className="text-[var(--text-faint)] text-xs">None selected</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* "Why is this blocked?" disclosure */}
                  {gateFailureList.length > 0 && (
                    <details className="text-sm text-zinc-400 mt-4 rounded-md border border-zinc-700 p-3">
                      <summary className="cursor-pointer font-medium text-zinc-300">Why is Request Review blocked?</summary>
                      <ul className="ml-4 mt-2 list-disc space-y-1">
                        {gateFailureList.map((f, i) => (
                          <li key={i} className="text-xs">{f}</li>
                        ))}
                      </ul>
                    </details>
                  )}

                  {/* ── Verification section ────────────────────────────── */}
                  <Separator className="bg-[var(--divider)] mt-6" />
                  <div className="mt-4 space-y-3">
                    <h4 className="font-medium text-[var(--text-primary)]">Verification</h4>
                    {!isEditing && (
                      <p className="text-xs text-[var(--text-faint)]">Save the draft before running a gate check.</p>
                    )}
                    {isEditing && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={gateLoading}
                        onClick={handleRunGateCheck}
                        className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
                      >
                        {gateLoading ? 'Running…' : 'Run gate check'}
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
                    <div className="mt-6 rounded-md border border-cyan-500/40 bg-cyan-500/5 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="font-medium text-[var(--text-primary)]">Build a customized form</h4>
                          <p className="text-xs text-[var(--text-faint)] mt-1">
                            Clone a base form for this approved assessment and tailor items per role.
                          </p>
                        </div>
                        {!showBaseFormPicker && (
                          <div className="shrink-0 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openBaseFormPicker('customize')}
                              className="px-4 py-2 rounded text-sm font-medium bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
                            >
                              Customize form for this role
                            </button>
                            <button
                              type="button"
                              onClick={() => openBaseFormPicker('assign')}
                              className="px-4 py-2 rounded text-sm font-medium border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/10"
                            >
                              Assign candidate directly
                            </button>
                          </div>
                        )}
                      </div>

                      {showBaseFormPicker && (
                        <div className="mt-4 space-y-3">
                          <Label htmlFor="base-form-select" className="text-xs text-[var(--text-muted)]">
                            Base form
                          </Label>
                          {baseFormsLoading && (
                            <p className="text-xs text-[var(--text-faint)]">Loading forms…</p>
                          )}
                          {baseFormsError && (
                            <div className="space-y-2">
                              <p className="text-xs text-rose-400">{baseFormsError}</p>
                              <Input
                                id="base-form-select"
                                placeholder="Paste base Form UUID"
                                value={selectedBaseFormId}
                                onChange={(e) => setSelectedBaseFormId(e.target.value)}
                              />
                            </div>
                          )}
                          {!baseFormsLoading && !baseFormsError && baseForms.length === 0 && (
                            <div className="space-y-2">
                              <p className="text-xs text-[var(--text-faint)]">No global forms found. Paste a Form UUID:</p>
                              <Input
                                id="base-form-select"
                                placeholder="base Form UUID"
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
                              className="w-full rounded border border-[var(--divider)] bg-transparent px-3 py-2 text-sm text-[var(--text-primary)]"
                            >
                              {baseForms.map((f) => (
                                <option key={f.id} value={f.id} className="bg-zinc-900">
                                  {f.name || f.code || f.id}
                                </option>
                              ))}
                            </select>
                          )}
                          {cloneError && (
                            <p className="text-xs text-rose-400">{cloneError}</p>
                          )}
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={pickerMode === 'assign' ? confirmAssignDirectly : confirmCloneSessionForm}
                              disabled={cloneLoading || !selectedBaseFormId}
                              className={`px-4 py-2 rounded text-sm font-medium ${
                                cloneLoading || !selectedBaseFormId
                                  ? 'bg-zinc-700 text-zinc-500 cursor-not-allowed'
                                  : 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400'
                              }`}
                            >
                              {pickerMode === 'assign'
                                ? 'Continue to assign'
                                : (cloneLoading ? 'Creating…' : 'Create session form')}
                            </button>
                            <button
                              type="button"
                              onClick={() => { setShowBaseFormPicker(false); setCloneError(null); }}
                              disabled={cloneLoading}
                              className="px-4 py-2 rounded text-sm font-medium border border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                            >
                              Cancel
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
          className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
        >
          {step === 0 ? 'Cancel' : 'Back'}
        </Button>
        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-2">
            {step < STEPS.length - 1 ? (
              <Button
                onClick={() => setStep(step + 1)}
                className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
              >
                Next
              </Button>
            ) : (
              <>
                <Button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
                >
                  {loading ? 'Saving...' : isEditing ? 'Update Assessment' : 'Create Assessment'}
                </Button>
                {isEditing && (
                  <div className="flex flex-col items-end gap-1">
                    <button
                      onClick={requestReview}
                      disabled={!canRequestReview || reviewLoading}
                      className={`px-4 py-2 rounded text-sm font-medium transition-colors ${
                        canRequestReview && !reviewLoading
                          ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                          : 'bg-zinc-700 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      {reviewLoading ? 'Submitting…' : 'Request Review'}
                    </button>
                    {gateReportBlocked && (
                      <span className="text-xs text-rose-400">Fix failing gates before submitting</span>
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
