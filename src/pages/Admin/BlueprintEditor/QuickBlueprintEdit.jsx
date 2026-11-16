import { useState, useEffect, useRef, useMemo, useCallback, useId } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { errorDetail } from '@/lib/errorDetail';
import { toast } from '@/store/toastStore';
import { confirmDialog } from '@/store/confirmStore';
import { ValidityTierPill } from '@/components/ValidityTierPill';
import { localizedDomainLabel, localizedDimName } from '@/pages/Reports/admin/util';
import { nsLabel } from '@/i18n/enumLabel';
import {
  parseBlueprint,
  buildPayload,
  CONTEXT_FLAG_KEYS,
} from './blueprintForm';
import AddDimensionSelect from './AddDimensionSelect';
import BlueprintApprovalPanel from './BlueprintApprovalPanel';
import { DIMENSIONS } from './dimensions';
import './QuickBlueprintEdit.css';

/* Stored values stay English (the API persists them); labels come from the
   same contextForm.jobLevel keys the full editor uses. */
const ROLE_LEVELS = [
  { value: 'IC', labelKey: 'contextForm.jobLevel.ic' },
  { value: 'Professional', labelKey: 'contextForm.jobLevel.professional' },
  { value: 'Manager', labelKey: 'contextForm.jobLevel.manager' },
  { value: 'Senior Manager', labelKey: 'contextForm.jobLevel.seniorManager' },
  { value: 'Director', labelKey: 'contextForm.jobLevel.director' },
  { value: 'Executive', labelKey: 'contextForm.jobLevel.executive' },
];
const ROLE_LEVEL_VALUES = ROLE_LEVELS.map((l) => l.value);

// Section nav model — number + i18n label key (under quickEdit.sections).
const SECTIONS = [
  { id: 'role-identity', labelKey: 'roleIdentity' },
  { id: 'purpose-outcomes', labelKey: 'purposeOutcomes' },
  { id: 'critical-tasks', labelKey: 'criticalTasks' },
  { id: 'decision-scope', labelKey: 'decisionScope' },
  { id: 'stakeholders', labelKey: 'stakeholders' },
  { id: 'success-risks', labelKey: 'successRisks' },
  { id: 'dimension-priorities', labelKey: 'dimensionPriorities' },
  { id: 'context-flags', labelKey: 'contextFlags' },
];

const DECISION_SLIDERS = [
  { key: 'autonomy_level', label: 'autonomyLevel', sub: 'autonomyLevelSub' },
  { key: 'complexity', label: 'complexity', sub: 'complexitySub' },
  { key: 'ambiguity', label: 'ambiguity', sub: 'ambiguitySub' },
  { key: 'risk', label: 'risk', sub: 'riskSub' },
];

// target_level is a numeric model value (DimensionResponse.target_level: float).
// We expose levels 1-5 as a segmented control; null = unset.
const TARGET_LEVELS = [1, 2, 3, 4, 5];

const VALID_FLAG_KEYS = new Set(CONTEXT_FLAG_KEYS);
const FLAG_I18N = {
  regulated: 'regulatedShort',
  innovation_heavy: 'innovationHeavyShort',
  high_stakes: 'highStakesShort',
  customer_facing: 'customerFacingShort',
};

/** Validity tier: prefer the value the backend joined onto the blueprint; else
 *  derive from the real BQ score using the same thresholds the rest of the app
 *  uses (BlueprintList BQBadge). Returns null when there is no BQ score yet. */
function deriveValidityTier(meta) {
  if (meta?.validity_tier) return meta.validity_tier;
  const bq = meta?.blueprint_quality_score;
  if (bq == null) return null;
  if (bq < 0.70) return 'blocked';
  if (bq < 0.85) return 'advisory_only';
  return 'selection_ready';
}

/** Domain prefix (D1..D6) from a dimension id like "D1-CE". */
function domainOf(dimensionId) {
  const m = /^(D\d+)/.exec(String(dimensionId || ''));
  return m ? m[1] : 'D?';
}

function validate(form) {
  if (!form.role_title.trim()) return 'admin:blueprint.quickEdit.validation.roleTitleRequired';
  if (!form.role_level) return 'admin:blueprint.quickEdit.validation.roleLevelRequired';
  if (!form.job_family.trim()) return 'admin:blueprint.quickEdit.validation.jobFamilyRequired';
  return null;
}

// ── Small presentational sub-components ───────────────────────────

function Slider({ label, sub, value, onChange, violet }) {
  const v = value == null ? '' : value;
  // An unset slider has no real value; we still park the thumb at the midpoint so
  // the track renders, but flag it `--unset` so the dimmed styling + "—" readout
  // make clear it is NOT a chosen 3.
  const unset = value == null;
  return (
    <div className={`qbe-sld${unset ? ' qbe-sld--unset' : ''}`}>
      <div className="qbe-sld__t">
        {label}
        {sub && <small>{sub}</small>}
      </div>
      <input
        type="range"
        min={1}
        max={5}
        step={1}
        value={unset ? 3 : value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        aria-valuetext={unset ? '—' : `${value} / 5`}
        className={`qbe-range${violet ? ' qbe-range--violet' : ''}`}
      />
      <div className="qbe-sld__v"><bdi>{v === '' ? '—' : `${v}/5`}</bdi></div>
    </div>
  );
}

function StringListEditor({ label, items, onChange, addLabel, removeLabel, emptyLabel, placeholder }) {
  const list = Array.isArray(items) ? items : [];
  const labelId = useId();
  const setAt = (i, val) => onChange(list.map((x, idx) => (idx === i ? val : x)));
  const removeAt = (i) => onChange(list.filter((_, idx) => idx !== i));
  const add = () => onChange([...list, '']);
  return (
    <div className="qbe-fld qbe-fld--full">
      <label id={labelId}>{label}</label>
      <div className="qbe-list">
        {list.length === 0 && <p className="qbe-list__empty">{emptyLabel}</p>}
        {list.map((val, i) => (
          <div key={i} className="qbe-list__row">
            <input
              type="text"
              className="qbe-inp"
              value={val}
              placeholder={placeholder}
              aria-label={`${label} ${i + 1}`}
              onChange={(e) => setAt(i, e.target.value)}
            />
            <button
              type="button"
              className="qbe-iconbtn"
              aria-label={removeLabel}
              onClick={() => removeAt(i)}
            >
              {'✕'}
            </button>
          </div>
        ))}
        <button type="button" className="qbe-addbtn" onClick={add}>
          + {addLabel}
        </button>
      </div>
    </div>
  );
}

// Clickable card header — toggles the section's collapsed state. The body is
// hidden purely in CSS (.qbe-card.is-collapsed > :not(.qbe-card__head)), so the
// section markup stays unchanged; we only swap the old <h2>/<p> pair for this.
function CardHead({ id, title, subtitle, collapsed, onToggle, headingId }) {
  const { t } = useTranslation('admin');
  return (
    <button
      type="button"
      className="qbe-card__head"
      aria-expanded={!collapsed}
      aria-controls={id}
      aria-label={collapsed
        ? t('blueprint.quickEdit.expandSection', { defaultValue: 'Expand section', section: title })
        : t('blueprint.quickEdit.collapseSection', { defaultValue: 'Collapse section', section: title })}
      onClick={() => onToggle(id)}
    >
      <span className="qbe-card__head-text">
        <h2 id={headingId}>{title}</h2>
        {subtitle && <p className="qbe-card__sub">{subtitle}</p>}
      </span>
      <svg className="qbe-card__chev" viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export default function QuickBlueprintEdit() {
  const { t } = useTranslation(['admin', 'common', 'glossary']);
  const params = useParams();
  const blueprintId = params.id || params.blueprintId;
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [building, setBuilding] = useState(false);
  // The blueprint's assessment SessionForm id, or null when none exists yet.
  // Drives the action card: no form → "Generate"; form → "Assign" + "Customize".
  const [sessionFormId, setSessionFormId] = useState(null);
  const [remixState, setRemixState] = useState(null); // null | { count }
  const [remixing, setRemixing] = useState(false);
  const sessionFormErrRef = useRef(null);
  const [form, setForm] = useState(() => parseBlueprint(null));
  // Full response fields we surface in the readout rail (real values only).
  const [meta, setMeta] = useState(null);
  const [estimate, setEstimate] = useState(null);
  const [estimating, setEstimating] = useState(false);
  const [estimateError, setEstimateError] = useState(false);
  const [activeSection, setActiveSection] = useState(SECTIONS[0].id);
  // Per-section fold state — a Set of collapsed section ids (all collapsed by default).
  const [collapsed, setCollapsed] = useState(() => new Set(SECTIONS.map((s) => s.id)));
  const toggleCollapse = useCallback((id) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const allCollapsed = collapsed.size === SECTIONS.length;
  const toggleAll = useCallback(() => {
    setCollapsed((prev) => (prev.size === SECTIONS.length ? new Set() : new Set(SECTIONS.map((s) => s.id))));
  }, []);

  const debounceRef = useRef(null);
  const estReqRef = useRef(0);
  // Latest values readable from event handlers without re-creating callbacks.
  const formRef = useRef(form);
  formRef.current = form;
  const tRef = useRef(t);
  tRef.current = t;
  // Serialized snapshot of the last loaded/saved form → drives the dirty guard.
  const pristineRef = useRef(null);

  // Map editor dimension rows to the length-estimate preview input shape.
  const toEstimateDims = (rows) =>
    (Array.isArray(rows) ? rows : []).map((d) => ({
      dimension_id: d.dimension_id,
      weight: Number(d.weight) || 0,
      required: !!d.required,
      target_level: d.target_level ?? null,
      excluded: !!d.excluded,
    }));

  // True live estimate: POST the IN-FLIGHT dimensions so the readout reflects
  // unsaved edits (the GET would compute from the persisted blueprint only).
  const fetchEstimate = useCallback(async (dimRows) => {
    if (!blueprintId) return;
    const reqId = ++estReqRef.current;
    setEstimating(true);
    try {
      const dims = dimRows === undefined ? formRef.current.dimensions : dimRows;
      const res = await api.post(`/blueprints/${blueprintId}/length-estimate`, {
        dimensions: toEstimateDims(dims),
      });
      if (reqId !== estReqRef.current) return;
      setEstimate(res.data || null);
      setEstimateError(false);
    } catch {
      if (reqId !== estReqRef.current) return;
      // Keep the last good numbers rather than blanking the panel; flag the error.
      setEstimateError(true);
    } finally {
      if (reqId === estReqRef.current) setEstimating(false);
    }
  }, [blueprintId]);

  // Debounced estimate refresh after a dimension edit — previews the pending dims.
  const scheduleEstimate = useCallback((dimRows) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => { fetchEstimate(dimRows); }, 500);
  }, [fetchEstimate]);

  const loadBlueprint = useCallback(async () => {
    if (!blueprintId) return null;
    setLoading(true);
    try {
      const res = await api.get(`/blueprints/${blueprintId}`);
      const bp = res.data;
      const parsed = parseBlueprint(bp);
      setForm(parsed);
      pristineRef.current = JSON.stringify(buildPayload(parsed)); // reset dirty baseline
      setMeta({
        blueprint_quality_score: bp?.blueprint_quality_score ?? null,
        validity_tier: bp?.validity_tier ?? null,
        approval_status: bp?.approval_status ?? null,
        role_title: bp?.role_title ?? '',
      });
      return parsed;
    } catch (err) {
      // tRef avoids putting `t` in deps (a language switch must not reload + wipe edits).
      const t = tRef.current;
      toast.error(translateError(err), {
        title: t('admin:blueprint.quickEdit.toast.loadFailedTitle'),
      });
      return null;
    } finally {
      setLoading(false);
    }
  }, [blueprintId]);

  // Resolve whether an assessment SessionForm already exists for this blueprint.
  // A 404 ("no form yet") is the expected draft state — record null, not an error.
  const loadSessionForm = useCallback(async () => {
    if (!blueprintId) return;
    try {
      const res = await api.get(`/blueprints/${blueprintId}/latest-session-form`);
      setSessionFormId(res.data?.session_form_id || null);
      sessionFormErrRef.current = null;
    } catch (err) {
      setSessionFormId(null);
      sessionFormErrRef.current = err;
    }
  }, [blueprintId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const parsed = await loadBlueprint();
      if (!cancelled && parsed) fetchEstimate(parsed.dimensions);
      if (!cancelled) loadSessionForm();
    })();
    return () => {
      cancelled = true;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [loadBlueprint, fetchEstimate, loadSessionForm]);

  // Dirty = the editable payload differs from the last loaded/saved snapshot.
  const isDirty = useMemo(() => {
    if (pristineRef.current == null) return false;
    return JSON.stringify(buildPayload(form)) !== pristineRef.current;
  }, [form]);

  // ── Field setters ───────────────────────────────────────────
  const setField = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const setEvidence = (section, key, value) =>
    setForm((p) => ({
      ...p,
      intake_evidence: {
        ...p.intake_evidence,
        [section]: { ...p.intake_evidence[section], [key]: value },
      },
    }));
  const setFlag = (k, v) =>
    setForm((p) => ({ ...p, context_flags: { ...p.context_flags, [k]: v } }));

  // critical_tasks editing
  const addTask = () =>
    setForm((p) => ({ ...p, critical_tasks: [...p.critical_tasks, { name: '', importance: 3 }] }));
  const updateTask = (i, patch) =>
    setForm((p) => ({
      ...p,
      critical_tasks: p.critical_tasks.map((task, idx) => (idx === i ? { ...task, ...patch } : task)),
    }));
  const removeTask = (i) =>
    setForm((p) => ({ ...p, critical_tasks: p.critical_tasks.filter((_, idx) => idx !== i) }));

  // dimension editing — any change previews the length from the PENDING dims.
  const setDimension = useCallback((dimensionId, patch) => {
    const next = formRef.current.dimensions.map((d) =>
      d.dimension_id === dimensionId ? { ...d, ...patch } : d,
    );
    setForm((p) => ({ ...p, dimensions: next }));
    scheduleEstimate(next);
  }, [scheduleEstimate]);

  const addDimension = useCallback((dimensionId) => {
    if (!dimensionId) return;
    setForm((p) =>
      p.dimensions.some((d) => d.dimension_id === dimensionId)
        ? p
        : {
            ...p,
            dimensions: [
              ...p.dimensions,
              // Target levels run 1-5 (unset = null); the old default of 75
              // matched no level button and showed as "set: 75".
              { dimension_id: dimensionId, weight: 1, target_level: null,
                required: false, excluded: false, addressed_demands: [], rationale: '' },
            ],
          },
    );
  }, []);

  // ── Derived readouts (REAL values) ──────────────────────────
  const dimensions = form.dimensions;
  const totalDims = dimensions.length;
  const activeDims = useMemo(
    () => dimensions.filter((d) => !d.excluded).length,
    [dimensions],
  );

  // Group dimensions by domain prefix, preserving first-seen order.
  const domainGroups = useMemo(() => {
    const map = new Map();
    dimensions.forEach((d) => {
      const dom = domainOf(d.dimension_id);
      if (!map.has(dom)) map.set(dom, []);
      map.get(dom).push(d);
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([id, dims]) => ({
        id,
        label: localizedDomainLabel(id, t),
        dims,
        weighted: dims.filter((d) => !d.excluded && Number(d.weight) > 0).length,
        excluded: dims.filter((d) => d.excluded).length,
      }));
    // `t` changes with the language, so domain labels re-translate on switch
  }, [dimensions, t]);

  // Absent dims (not yet in form.dimensions) grouped by domain — drives the add control.
  const addableGroups = useMemo(() => {
    const present = new Set(dimensions.map((d) => d.dimension_id));
    const byDomain = new Map();
    for (const dim of DIMENSIONS) {
      if (present.has(dim.id)) continue;
      if (!byDomain.has(dim.domain)) byDomain.set(dim.domain, []);
      byDomain.get(dim.domain).push(dim);
    }
    return Array.from(byDomain.entries()).map(([domain, dims]) => ({ domain, dims }));
  }, [dimensions]);

  const bq = meta?.blueprint_quality_score;
  const bqDisplay = bq == null ? '—' : Math.round(bq * 100);
  const bqPercent = bq == null ? 0 : Math.max(0, Math.min(100, Math.round(bq * 100)));
  const validityTier = deriveValidityTier(meta);
  const approvalStatus = meta?.approval_status || null;

  const items = estimate?.total_items;
  const minutes = estimate?.total_minutes;
  const estDomains = Array.isArray(estimate?.domains) ? estimate.domains : [];
  // Every dimension excluded → the length estimate is not meaningful.
  const noActiveDims = totalDims > 0 && activeDims === 0;

  // Guard navigation that would discard unsaved edits.
  const confirmLeave = async () =>
    !isDirty ||
    confirmDialog(t('admin:blueprint.quickEdit.unsavedConfirm'));

  const guardedNavigate = async (to) => {
    if (await confirmLeave()) navigate(to);
  };

  // ── Save ────────────────────────────────────────────────────
  const handleSave = async () => {
    const key = validate(form);
    if (key) { toast.warning(t(key)); return; }
    setSaving(true);
    try {
      // If candidates are already assigned, editing in place would change the
      // assessment they're taking. Offer a Remix (new version) instead.
      let usage = { in_use: false, assigned_count: 0 };
      try {
        const u = await api.get(`/blueprints/${blueprintId}/usage`);
        usage = u.data || usage;
      } catch { /* usage check is best-effort; fall through to normal save */ }
      if (usage.in_use) {
        setRemixState({ count: usage.assigned_count });
        return; // wait for modal confirm/cancel
      }
      const { data } = await api.put(`/blueprints/${blueprintId}`, buildPayload(form));
      toast.success(t('admin:blueprint.quickEdit.toast.saved'));
      // A non-draft edit versions into a NEW blueprint id; the same-id re-GET would
      // re-show the unchanged original, making edits look reverted. Follow the new id.
      if (data?.id && String(data.id) !== String(blueprintId)) {
        pristineRef.current = JSON.stringify(buildPayload(form)); // not dirty leaving
        navigate(`/admin/blueprints/${data.id}`);
        return;
      }
      const parsed = await loadBlueprint();
      if (parsed) fetchEstimate(parsed.dimensions);
    } catch (err) {
      toast.error(translateError(err), { title: t('admin:blueprint.quickEdit.toast.saveFailedTitle') });
    } finally {
      setSaving(false);
    }
  };

  // "Generate assessment form" builds the SessionForm for this blueprint so its
  // OWNER can assign it without a separate governance approval (assignment only
  // needs a form to exist). Decoupled from approval; honest about a bank that has
  // no eligible items (422) rather than producing an empty assessment.
  const handleBuildForm = async () => {
    if (building) return;
    setBuilding(true);
    try {
      const res = await api.post(`/blueprints/${blueprintId}/build-form`);
      const newId = res.data?.session_form_id;
      if (!newId) {
        toast.error(t('admin:blueprint.quickEdit.toast.buildFormFailed'));
        return;
      }
      setSessionFormId(newId);
      toast.success(t('admin:blueprint.quickEdit.toast.formBuilt'));
    } catch (err) {
      // 422 carries an honest reason (e.g. no eligible items for some dimensions).
      toast.error(
        errorDetail(err) || t('admin:blueprint.quickEdit.toast.buildFormFailed'),
        { title: t('admin:blueprint.quickEdit.toast.buildFormFailedTitle') },
      );
    } finally {
      setBuilding(false);
    }
  };

  // Submit-for-review / Approve returned 2xx: reflect the SERVER's blueprint
  // (status, BQ, tier) in place — no reload, so nothing on screen is lost.
  // The status is never assumed: if the response lacks approval_status, the
  // blueprint is re-read. Approval auto-builds the SessionForm, so re-resolve it.
  const handleTransitioned = async (response) => {
    let bp = response;
    if (!bp?.approval_status) {
      try {
        bp = (await api.get(`/blueprints/${blueprintId}`)).data;
      } catch {
        toast.warning(t('admin:blueprint.quickEdit.lifecycle.statusRefreshFailed'));
        return;
      }
    }
    if (!bp?.approval_status) return;
    setMeta((m) => ({
      ...m,
      approval_status: bp.approval_status,
      blueprint_quality_score: bp.blueprint_quality_score ?? m?.blueprint_quality_score ?? null,
      validity_tier: bp.validity_tier ?? m?.validity_tier ?? null,
    }));
    if (bp.approval_status === 'approved') loadSessionForm();
  };

  const handleRemixConfirm = async () => {
    if (remixing) return;
    setRemixing(true);
    try {
      const { data } = await api.post(`/blueprints/${blueprintId}/remix`, buildPayload(form));
      toast.success(t('admin:blueprint.quickEdit.remixToastCreated'));
      pristineRef.current = JSON.stringify(buildPayload(form)); // not dirty leaving
      setRemixState(null);
      if (data?.id) navigate(`/admin/blueprints/${data.id}`);
    } catch (err) {
      toast.error(errorDetail(err) || t('admin:blueprint.quickEdit.remixToastFailed'));
    } finally {
      setRemixing(false);
    }
  };

  // "Customize the form" opens the SESSION-FORM editor for this blueprint's form
  // (distinct from "Switch to advanced editor", which edits the blueprint itself).
  // Only shown once a form exists, so the id is already resolved.
  const handleCustomizeForm = async () => {
    if (customizing) return;
    if (!(await confirmLeave())) return;
    if (!sessionFormId) {
      const data = sessionFormErrRef.current?.response?.data;
      // A 404 here is guidance ("no form for this blueprint yet"), not a failure —
      // a draft has no form until it is finalized/approved. Warn, don't alarm.
      if (data?.error_code === 'SESSION_FORM_NOT_FOUND' || sessionFormErrRef.current?.response?.status === 404) {
        toast.warning(translateError(sessionFormErrRef.current));
      } else {
        toast.warning(t('admin:blueprint.quickEdit.toast.noFormForBlueprint'));
      }
      return;
    }
    setCustomizing(true);
    try {
      navigate(`/admin/session-forms/${sessionFormId}`);
    } finally {
      setCustomizing(false);
    }
  };

  // "Assign to candidates" → the Sessions page, pre-loaded with this blueprint's
  // form. Available once a SessionForm exists (the backend assign flow only needs
  // a form, not an approval).
  const handleAssign = async () => {
    if (assigning) return;
    if (!(await confirmLeave())) return;
    if (!sessionFormId) {
      toast.error(translateError(sessionFormErrRef.current) || t('admin:blueprint.quickEdit.toast.cannotAssign'));
      return;
    }
    setAssigning(true);
    try {
      const params = new URLSearchParams();
      params.set('session_form_id', sessionFormId);
      params.set('blueprint_id', blueprintId);
      navigate(`/admin/sessions?${params.toString()}`);
    } finally {
      setAssigning(false);
    }
  };

  const scrollTo = (id) => {
    setActiveSection(id);
    // Expand the target if it was folded, so the nav always reveals the section.
    setCollapsed((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  if (loading) {
    return <div className="qbe-loading">{t('admin:blueprint.quickEdit.loading')}</div>;
  }

  const tasks = form.critical_tasks;
  const roleIdentity = form.intake_evidence.role_identity;
  const jobPurpose = form.intake_evidence.job_purpose;
  const decisionScope = form.intake_evidence.decision_scope;
  const stakeholders = form.intake_evidence.stakeholder_environment;
  const successInd = form.intake_evidence.success_indicators;
  const failureRisks = form.intake_evidence.failure_risks;
  const nonNegotiables = form.intake_evidence.non_negotiables;

  const approvalLabel = approvalStatus
    ? t([`admin:blueprint.quickEdit.approval.${approvalStatus}`, approvalStatus])
    : '—';

  return (
    <div className="qbe">
      {/* ── Sticky header ── */}
      <header className="qbe-topbar">
        <div className="qbe-topbar__title">
          <small>
            {t('admin:blueprint.quickEdit.eyebrow')}
            {approvalStatus ? ` · ${approvalLabel}` : ''}
            {isDirty && <span className="qbe-dirty"> · {t('admin:blueprint.quickEdit.unsavedBadge')}</span>}
          </small>
          <h1>{form.role_title || meta?.role_title || t('admin:blueprint.quickEdit.pageTitle')}</h1>
        </div>
        <div className="qbe-topbar__actions">
          <button
            type="button"
            className="qbe-btn qbe-btn--ghost"
            onClick={() => guardedNavigate('/admin/blueprints')}
          >
            {t('admin:blueprint.quickEdit.back')}
          </button>
          {approvalStatus && (
            <span className={`qbe-pill qbe-pill--${approvalStatus}`}>{approvalLabel}</span>
          )}
          <button
            type="button"
            className="qbe-btn qbe-btn--ghost"
            onClick={() => guardedNavigate(`/admin/blueprints/${blueprintId}/advanced`)}
          >
            {t('admin:blueprint.quickEdit.switchToAdvanced')}
          </button>
          <button
            type="button"
            className="qbe-btn qbe-btn--primary"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? t('admin:blueprint.quickEdit.saving') : t('admin:blueprint.quickEdit.saveChanges')}
          </button>
        </div>
      </header>

      <div className="qbe-grid">
        {/* ── Left rail ── */}
        <nav className="qbe-rail" aria-label={t('admin:blueprint.quickEdit.studioLabel')}>
          <div className="qbe-rail__brand">
            <div className="qbe-rail__logo">N</div>
            <div className="qbe-rail__brandtext">
              <b>NEXUS</b>
              <div className="qbe-rail__eyebrow">{t('admin:blueprint.quickEdit.studioLabel')}</div>
            </div>
          </div>
          {SECTIONS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`qbe-nav${activeSection === s.id ? ' is-active' : ''}`}
              aria-current={activeSection === s.id ? 'true' : undefined}
              onClick={() => scrollTo(s.id)}
            >
              <span className="qbe-nav__n">{String(i + 1).padStart(2, '0')}</span>
              {t(`admin:blueprint.quickEdit.sections.${s.labelKey}`)}
            </button>
          ))}
          <button type="button" className="qbe-rail__foldall" onClick={toggleAll}>
            {allCollapsed
              ? t('admin:blueprint.quickEdit.expandAll', { defaultValue: 'Expand all' })
              : t('admin:blueprint.quickEdit.collapseAll', { defaultValue: 'Collapse all' })}
          </button>
        </nav>

        {/* ── Main canvas ── */}
        <main className="qbe-main">
          {/* 1. Role identity */}
          <section id="role-identity" className={`glass-card qbe-card${collapsed.has('role-identity') ? ' is-collapsed' : ''}`}>
            <CardHead
              id="role-identity"
              title={t('admin:blueprint.quickEdit.sections.roleIdentity')}
              subtitle={t('admin:blueprint.quickEdit.sectionSubs.roleIdentity')}
              collapsed={collapsed.has('role-identity')}
              onToggle={toggleCollapse}
            />
            <div className="qbe-row">
              <div className="qbe-fld">
                <label htmlFor="qbe-role-title">{t('admin:blueprint.quickEdit.roleTitleLabel')}</label>
                <input
                  id="qbe-role-title"
                  className="qbe-inp"
                  value={form.role_title}
                  onChange={(e) => setField('role_title', e.target.value)}
                  placeholder={t('admin:blueprint.quickEdit.roleTitlePlaceholder')}
                />
              </div>
              <div className="qbe-fld">
                <label htmlFor="qbe-job-family">
                  {t('admin:blueprint.quickEdit.jobFamilyLabel')}
                  <span className="qbe-hint">{t('admin:blueprint.quickEdit.jobFamilyHint')}</span>
                </label>
                <input
                  id="qbe-job-family"
                  className="qbe-inp"
                  value={form.job_family}
                  onChange={(e) => setField('job_family', e.target.value)}
                  placeholder={t('admin:blueprint.quickEdit.jobFamilyPlaceholder')}
                />
              </div>
              <div className="qbe-fld">
                <label htmlFor="qbe-role-level">{t('admin:blueprint.quickEdit.roleLevelLabel')}</label>
                <select
                  id="qbe-role-level"
                  className="qbe-select"
                  value={form.role_level}
                  onChange={(e) => setField('role_level', e.target.value)}
                >
                  <option value="">{t('admin:blueprint.quickEdit.selectPlaceholder')}</option>
                  {/* Preserve an off-list level the intake captured. */}
                  {form.role_level && !ROLE_LEVEL_VALUES.includes(form.role_level) && (
                    <option value={form.role_level}>{nsLabel(t, 'admin', 'contextForm.jobLevel', form.role_level)}</option>
                  )}
                  {ROLE_LEVELS.map((l) => <option key={l.value} value={l.value}>{t(`admin:${l.labelKey}`)}</option>)}
                </select>
              </div>
              <div className="qbe-fld">
                <label htmlFor="qbe-department">{t('admin:blueprint.quickEdit.departmentLabel')}</label>
                <input
                  id="qbe-department"
                  className="qbe-inp"
                  value={roleIdentity.department}
                  onChange={(e) => setEvidence('role_identity', 'department', e.target.value)}
                  placeholder={t('admin:blueprint.quickEdit.departmentPlaceholder')}
                />
              </div>
              <div className="qbe-fld">
                <label htmlFor="qbe-geography">{t('admin:blueprint.quickEdit.geographyLabel')}</label>
                <input
                  id="qbe-geography"
                  className="qbe-inp"
                  value={roleIdentity.geography}
                  onChange={(e) => setEvidence('role_identity', 'geography', e.target.value)}
                  placeholder={t('admin:blueprint.quickEdit.geographyPlaceholder')}
                />
              </div>
              <div className="qbe-fld">
                <label htmlFor="qbe-bu">{t('admin:blueprint.quickEdit.businessUnitLabel')}</label>
                <input
                  id="qbe-bu"
                  className="qbe-inp"
                  value={roleIdentity.business_unit}
                  onChange={(e) => setEvidence('role_identity', 'business_unit', e.target.value)}
                  placeholder={t('admin:blueprint.quickEdit.businessUnitPlaceholder')}
                />
              </div>
            </div>
          </section>

          {/* 2. Purpose & outcomes */}
          <section id="purpose-outcomes" className={`glass-card qbe-card${collapsed.has('purpose-outcomes') ? ' is-collapsed' : ''}`}>
            <CardHead
              id="purpose-outcomes"
              title={t('admin:blueprint.quickEdit.sections.purposeOutcomes')}
              subtitle={t('admin:blueprint.quickEdit.sectionSubs.purposeOutcomes')}
              collapsed={collapsed.has('purpose-outcomes')}
              onToggle={toggleCollapse}
            />
            <div className="qbe-row">
              <div className="qbe-fld qbe-fld--full">
                <label htmlFor="qbe-mission">{t('admin:blueprint.quickEdit.missionLabel')}</label>
                <textarea
                  id="qbe-mission"
                  rows={2}
                  className="qbe-textarea"
                  value={jobPurpose.mission}
                  onChange={(e) => setEvidence('job_purpose', 'mission', e.target.value)}
                  placeholder={t('admin:blueprint.quickEdit.missionPlaceholder')}
                />
              </div>
              <div className="qbe-fld qbe-fld--full">
                <label htmlFor="qbe-outcomes">{t('admin:blueprint.quickEdit.criticalOutcomesLabel')}</label>
                <textarea
                  id="qbe-outcomes"
                  rows={4}
                  className="qbe-textarea"
                  value={form.critical_outcomes}
                  onChange={(e) => setField('critical_outcomes', e.target.value)}
                  placeholder={t('admin:blueprint.quickEdit.criticalOutcomesPlaceholder')}
                />
              </div>
            </div>
          </section>

          {/* 3. Critical tasks */}
          <section id="critical-tasks" className={`glass-card qbe-card${collapsed.has('critical-tasks') ? ' is-collapsed' : ''}`}>
            <CardHead
              id="critical-tasks"
              title={t('admin:blueprint.quickEdit.sections.criticalTasks')}
              subtitle={t('admin:blueprint.quickEdit.sectionSubs.criticalTasks')}
              collapsed={collapsed.has('critical-tasks')}
              onToggle={toggleCollapse}
            />
            <div className="qbe-list">
              {tasks.length === 0 && <p className="qbe-list__empty">{t('admin:blueprint.quickEdit.noTasks')}</p>}
              {tasks.map((task, i) => (
                <div key={i} className="qbe-task">
                  <input
                    type="text"
                    className="qbe-inp"
                    value={task.name}
                    aria-label={`${t('admin:blueprint.quickEdit.taskNamePlaceholder')} ${i + 1}`}
                    onChange={(e) => updateTask(i, { name: e.target.value })}
                    placeholder={t('admin:blueprint.quickEdit.taskNamePlaceholder')}
                  />
                  <select
                    className="qbe-select"
                    style={{ width: 'auto' }}
                    value={task.importance}
                    aria-label={t('admin:blueprint.quickEdit.taskImportanceLabel')}
                    onChange={(e) => updateTask(i, { importance: Number(e.target.value) })}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n} aria-label={t('admin:blueprint.quickEdit.importanceStars', { count: n })}>
                        {'★'.repeat(n)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="qbe-iconbtn"
                    aria-label={t('admin:blueprint.quickEdit.removeTask')}
                    onClick={() => removeTask(i)}
                  >
                    {'✕'}
                  </button>
                </div>
              ))}
              <button type="button" className="qbe-addbtn" onClick={addTask}>
                + {t('admin:blueprint.quickEdit.addTask')}
              </button>
            </div>
          </section>

          {/* 4. Decision scope */}
          <section id="decision-scope" className={`glass-card qbe-card${collapsed.has('decision-scope') ? ' is-collapsed' : ''}`}>
            <CardHead
              id="decision-scope"
              title={t('admin:blueprint.quickEdit.sections.decisionScope')}
              subtitle={t('admin:blueprint.quickEdit.sectionSubs.decisionScope')}
              collapsed={collapsed.has('decision-scope')}
              onToggle={toggleCollapse}
            />
            {DECISION_SLIDERS.map((s) => (
              <Slider
                key={s.key}
                label={t(`admin:blueprint.quickEdit.scope.${s.label}`)}
                sub={t(`admin:blueprint.quickEdit.scope.${s.sub}`)}
                value={decisionScope[s.key]}
                onChange={(v) => setEvidence('decision_scope', s.key, v)}
              />
            ))}
          </section>

          {/* 5. Stakeholders */}
          <section id="stakeholders" className={`glass-card qbe-card${collapsed.has('stakeholders') ? ' is-collapsed' : ''}`}>
            <CardHead
              id="stakeholders"
              title={t('admin:blueprint.quickEdit.sections.stakeholders')}
              subtitle={t('admin:blueprint.quickEdit.sectionSubs.stakeholders')}
              collapsed={collapsed.has('stakeholders')}
              onToggle={toggleCollapse}
            />
            <div className="qbe-row">
              <StringListEditor
                label={t('admin:blueprint.quickEdit.stakeholderFields.internal')}
                items={stakeholders.internal_stakeholders}
                onChange={(v) => setEvidence('stakeholder_environment', 'internal_stakeholders', v)}
                addLabel={t('admin:blueprint.quickEdit.addItem')}
                removeLabel={t('admin:blueprint.quickEdit.removeItem')}
                emptyLabel={t('admin:blueprint.quickEdit.emptyList')}
              />
              <StringListEditor
                label={t('admin:blueprint.quickEdit.stakeholderFields.external')}
                items={stakeholders.external_stakeholders}
                onChange={(v) => setEvidence('stakeholder_environment', 'external_stakeholders', v)}
                addLabel={t('admin:blueprint.quickEdit.addItem')}
                removeLabel={t('admin:blueprint.quickEdit.removeItem')}
                emptyLabel={t('admin:blueprint.quickEdit.emptyList')}
              />
            </div>
            <Slider
              label={t('admin:blueprint.quickEdit.stakeholderFields.influenceDemand')}
              sub={t('admin:blueprint.quickEdit.stakeholderFields.influenceDemandSub')}
              value={stakeholders.influence_demand}
              onChange={(v) => setEvidence('stakeholder_environment', 'influence_demand', v)}
            />
            <Slider
              label={t('admin:blueprint.quickEdit.stakeholderFields.conflictLoad')}
              sub={t('admin:blueprint.quickEdit.stakeholderFields.conflictLoadSub')}
              value={stakeholders.conflict_load}
              onChange={(v) => setEvidence('stakeholder_environment', 'conflict_load', v)}
            />
          </section>

          {/* 6. Success / Risks / Non-negotiables */}
          <section id="success-risks" className={`glass-card qbe-card${collapsed.has('success-risks') ? ' is-collapsed' : ''}`}>
            <CardHead
              id="success-risks"
              title={t('admin:blueprint.quickEdit.sections.successRisks')}
              subtitle={t('admin:blueprint.quickEdit.sectionSubs.successRisks')}
              collapsed={collapsed.has('success-risks')}
              onToggle={toggleCollapse}
            />
            <div className="qbe-row">
              <StringListEditor
                label={t('admin:blueprint.quickEdit.successFields.metrics')}
                items={successInd.metrics}
                onChange={(v) => setEvidence('success_indicators', 'metrics', v)}
                addLabel={t('admin:blueprint.quickEdit.addItem')}
                removeLabel={t('admin:blueprint.quickEdit.removeItem')}
                emptyLabel={t('admin:blueprint.quickEdit.emptyList')}
              />
              <StringListEditor
                label={t('admin:blueprint.quickEdit.successFields.derailers')}
                items={failureRisks.derailers}
                onChange={(v) => setEvidence('failure_risks', 'derailers', v)}
                addLabel={t('admin:blueprint.quickEdit.addItem')}
                removeLabel={t('admin:blueprint.quickEdit.removeItem')}
                emptyLabel={t('admin:blueprint.quickEdit.emptyList')}
              />
              <StringListEditor
                label={t('admin:blueprint.quickEdit.successFields.requirements')}
                items={nonNegotiables.requirements}
                onChange={(v) => setEvidence('non_negotiables', 'requirements', v)}
                addLabel={t('admin:blueprint.quickEdit.addItem')}
                removeLabel={t('admin:blueprint.quickEdit.removeItem')}
                emptyLabel={t('admin:blueprint.quickEdit.emptyList')}
              />
            </div>
          </section>

          {/* 7. Dimension priorities */}
          <section id="dimension-priorities" className={`glass-card qbe-card qbe-card--dims${collapsed.has('dimension-priorities') ? ' is-collapsed' : ''}`}>
            <CardHead
              id="dimension-priorities"
              title={t('admin:blueprint.quickEdit.sections.dimensionPriorities')}
              subtitle={t('admin:blueprint.quickEdit.sectionSubs.dimensionPriorities')}
              collapsed={collapsed.has('dimension-priorities')}
              onToggle={toggleCollapse}
            />
            {totalDims === 0 && (
              <p className="qbe-empty">{t('admin:blueprint.quickEdit.dimensions.empty')}</p>
            )}
            {/* Weight and target level are separate settings; name each column
                so they don't read as one value shown twice. The controls keep
                their own aria-labels, so this header is visual only. */}
            {totalDims > 0 && (
              <div className="qbe-dim qbe-dim--head" aria-hidden="true">
                <span />
                <span>{t('admin:blueprint.quickEdit.dimensions.weightHeading')}</span>
                <span>{t('admin:blueprint.quickEdit.dimensions.targetHeading')}</span>
                <span />
              </div>
            )}
            {domainGroups.map((group) => (
              <div key={group.id} className="qbe-dom">
                <div className="qbe-dom__head">
                  <span className="qbe-dom__nm"><bdi>{group.id}</bdi> · {group.label}</span>
                  <span className="qbe-dom__ct">
                    {t('admin:blueprint.quickEdit.dimensions.weighted', { count: group.weighted })}
                    {' · '}
                    {t('admin:blueprint.quickEdit.dimensions.excludedCount', { count: group.excluded })}
                  </span>
                </div>
                {group.dims.map((d) => {
                  const name = localizedDimName(d, t) || d.dimension_id;
                  const weight = Number(d.weight) || 0;
                  return (
                    <div
                      key={d.dimension_id}
                      className={`qbe-dim${d.excluded ? ' is-excluded' : ''}`}
                    >
                      <div className="qbe-dim__nm">
                        {name}
                        <small>{d.dimension_id}</small>
                      </div>
                      {/* Phone layout stacks the controls, so the column header
                          is hidden and each control gets its own caption. */}
                      <span className="qbe-dim__cap qbe-dim__cap--weight" aria-hidden="true">
                        {t('admin:blueprint.quickEdit.dimensions.weightHeading')}
                      </span>
                      <div className="qbe-dim__weight">
                        <input
                          type="range"
                          min={0}
                          max={5}
                          step={0.1}
                          value={weight}
                          disabled={d.excluded}
                          aria-label={`${name} ${t('admin:blueprint.quickEdit.dimensions.weightLabel')}`}
                          className="qbe-range qbe-range--violet"
                          onChange={(e) => setDimension(d.dimension_id, { weight: Number(e.target.value) })}
                        />
                        <span className="qbe-dim__wv">{weight % 1 === 0 ? weight : weight.toFixed(1)}</span>
                      </div>
                      <span className="qbe-dim__cap qbe-dim__cap--target" aria-hidden="true">
                        {t('admin:blueprint.quickEdit.dimensions.targetHeading')}
                      </span>
                      <div
                        className="qbe-seg"
                        role="group"
                        aria-label={`${name} ${t('admin:blueprint.quickEdit.dimensions.targetLabel')}`}
                      >
                        <button
                          type="button"
                          aria-pressed={d.target_level == null}
                          className={d.target_level == null ? 'is-on' : ''}
                          onClick={() => setDimension(d.dimension_id, { target_level: null })}
                        >
                          {t('admin:blueprint.quickEdit.dimensions.targetNone')}
                        </button>
                        {TARGET_LEVELS.map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            aria-pressed={Number(d.target_level) === lvl}
                            className={Number(d.target_level) === lvl ? 'is-on' : ''}
                            onClick={() => setDimension(d.dimension_id, { target_level: lvl })}
                          >
                            {lvl}
                          </button>
                        ))}
                        {/* Surface an off-scale stored target (intake may store 0-100)
                            so it is visible instead of silently matching no segment. */}
                        {d.target_level != null && !TARGET_LEVELS.includes(Number(d.target_level)) && (
                          <span className="qbe-seg__cur" title={t('admin:blueprint.quickEdit.dimensions.targetCustom')}>
                            {t('admin:blueprint.quickEdit.dimensions.targetCustom', {
                              value: Number.isInteger(Number(d.target_level)) ? d.target_level : Number(d.target_level).toFixed(1),
                            })}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className={`qbe-tog${d.excluded ? ' is-excluded' : (d.required ? ' is-required' : '')}`}
                        aria-label={`${name}: ${
                          d.excluded
                            ? t('admin:blueprint.quickEdit.dimensions.excludedLabel')
                            : d.required
                              ? t('admin:blueprint.quickEdit.dimensions.requiredLabel')
                              : t('admin:blueprint.quickEdit.dimensions.includedLabel')
                        }`}
                        onClick={() => {
                          // True 3-state cycle: Included → Required → Excluded → Included.
                          if (d.excluded) {
                            setDimension(d.dimension_id, { excluded: false, required: false });
                          } else if (d.required) {
                            setDimension(d.dimension_id, { required: false, excluded: true });
                          } else {
                            setDimension(d.dimension_id, { required: true });
                          }
                        }}
                        title={t('admin:blueprint.quickEdit.dimensions.legend')}
                      >
                        {d.excluded
                          ? t('admin:blueprint.quickEdit.dimensions.excludedLabel')
                          : d.required
                            ? t('admin:blueprint.quickEdit.dimensions.requiredLabel')
                            : t('admin:blueprint.quickEdit.dimensions.includedLabel')}
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
            {addableGroups.length > 0 && (
              <div className="qbe-add-dimension-row">
                <AddDimensionSelect
                  groups={addableGroups}
                  onAdd={addDimension}
                  placeholder={t('admin:blueprint.quickEdit.addDimension.placeholder', { defaultValue: '+ Add a dimension…' })}
                  ariaLabel={t('admin:blueprint.quickEdit.addDimension.aria', { defaultValue: 'Add a dimension' })}
                />
              </div>
            )}
            {totalDims > 0 && (
              <p className="qbe-legend">{t('admin:blueprint.quickEdit.dimensions.legend')}</p>
            )}
          </section>

          {/* 8. Context flags */}
          <section id="context-flags" className={`glass-card qbe-card${collapsed.has('context-flags') ? ' is-collapsed' : ''}`}>
            <CardHead
              id="context-flags"
              headingId="qbe-context-flags-h"
              title={t('admin:blueprint.quickEdit.sections.contextFlags')}
              subtitle={t('admin:blueprint.quickEdit.sectionSubs.contextFlags')}
              collapsed={collapsed.has('context-flags')}
              onToggle={toggleCollapse}
            />
            <div className="qbe-flags" role="group" aria-labelledby="qbe-context-flags-h">
              {CONTEXT_FLAG_KEYS.filter((k) => VALID_FLAG_KEYS.has(k)).map((key) => (
                <label key={key} className="qbe-flag">
                  <input
                    type="checkbox"
                    checked={!!form.context_flags[key]}
                    onChange={(e) => setFlag(key, e.target.checked)}
                  />
                  <span>{t(`admin:blueprint.common.flag.${FLAG_I18N[key] || key}`)}</span>
                </label>
              ))}
            </div>
          </section>
        </main>

        {/* ── Right readout rail ── */}
        <aside className="qbe-side">
          <div className="glass-card qbe-side__card qbe-side__card--center">
            <div className="qbe-side__eyebrow">{t('admin:blueprint.quickEdit.readout.qualityHeading')}</div>
            <div
              className="qbe-ring"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={bq == null ? undefined : bqPercent}
              aria-valuetext={bq == null ? '—' : `${bqPercent}%`}
              aria-label={t('admin:blueprint.quickEdit.readout.qualityHeading')}
              style={{
                background: `conic-gradient(var(--nr-primary) 0 ${bqPercent}%, rgba(127,127,140,0.18) ${bqPercent}% 100%)`,
              }}
            >
              <div className="qbe-ring__in">
                <b>{bqDisplay}</b>
                <span>{t('admin:blueprint.quickEdit.readout.bqScore')}</span>
              </div>
            </div>
            <div className="qbe-kv">
              <span className="qbe-kv__k">{t('admin:blueprint.quickEdit.readout.validityTier')}</span>
              <span className="qbe-kv__v">
                {validityTier ? <ValidityTierPill tier={validityTier} /> : '—'}
              </span>
            </div>
            <div className="qbe-kv">
              <span className="qbe-kv__k">{t('admin:blueprint.quickEdit.readout.approvalStatus')}</span>
              <span className="qbe-kv__v">{approvalLabel}</span>
            </div>
            <div className="qbe-kv">
              <span className="qbe-kv__k">{t('admin:blueprint.quickEdit.readout.coverage')}</span>
              <span className="qbe-kv__v">
                {t('admin:blueprint.quickEdit.readout.coverageValue', { active: activeDims, total: totalDims })}
              </span>
            </div>
            <BlueprintApprovalPanel
              blueprintId={blueprintId}
              status={approvalStatus}
              bq={bq}
              isDirty={isDirty}
              onTransitioned={handleTransitioned}
            />
          </div>

          <div className="glass-card qbe-side__card">
            <div className="qbe-side__eyebrow" style={{ marginBottom: 6 }}>
              {t('admin:blueprint.quickEdit.readout.liveEstimate')}
            </div>
            {noActiveDims ? (
              <p className="qbe-est-empty">{t('admin:blueprint.quickEdit.readout.noActiveDims')}</p>
            ) : (
              <>
                <div className="qbe-kv">
                  <span className="qbe-kv__k">{t('admin:blueprint.quickEdit.readout.items')}</span>
                  <span className="qbe-kv__v">
                    {estimating && items == null
                      ? t('admin:blueprint.quickEdit.readout.estimating')
                      : items != null
                        ? t('admin:blueprint.quickEdit.readout.itemsValue', { count: items })
                        : t('admin:blueprint.quickEdit.readout.noEstimate')}
                  </span>
                </div>
                <div className="qbe-kv">
                  <span className="qbe-kv__k">{t('admin:blueprint.quickEdit.readout.duration')}</span>
                  <span className="qbe-kv__v">
                    {estimating && minutes == null
                      ? t('admin:blueprint.quickEdit.readout.estimating')
                      : minutes != null
                        ? t('admin:blueprint.quickEdit.readout.minutes', { count: minutes })
                        : t('admin:blueprint.quickEdit.readout.noEstimate')}
                  </span>
                </div>
                <div className="qbe-kv">
                  <span className="qbe-kv__k">{t('admin:blueprint.quickEdit.readout.domains')}</span>
                  <span className="qbe-kv__v">
                    {estimating && !estDomains.length
                      ? t('admin:blueprint.quickEdit.readout.estimating')
                      : estDomains.length
                        ? <bdi>{estDomains.map((c) => { const l = localizedDomainLabel(c, t); return l && l !== c ? `${c} ${l}` : c; }).join(' · ')}</bdi>
                        : t('admin:blueprint.quickEdit.readout.noEstimate')}
                  </span>
                </div>
                {estimateError && estimate && (
                  <p className="qbe-est-stale">{t('admin:blueprint.quickEdit.readout.staleHint')}</p>
                )}
              </>
            )}
            {sessionFormId ? (
              <>
                <button
                  type="button"
                  className="qbe-btn qbe-btn--block qbe-btn--primary"
                  onClick={handleAssign}
                  disabled={assigning}
                >
                  {t('admin:blueprint.quickEdit.assignToCandidates')}
                </button>
                <button
                  type="button"
                  className="qbe-btn qbe-btn--block"
                  onClick={handleCustomizeForm}
                  disabled={customizing}
                >
                  {t('admin:blueprint.quickEdit.customizeForm')}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="qbe-btn qbe-btn--block qbe-btn--primary"
                  onClick={handleBuildForm}
                  disabled={building || noActiveDims}
                >
                  {building
                    ? t('admin:blueprint.quickEdit.generatingForm')
                    : t('admin:blueprint.quickEdit.generateForm')}
                </button>
                <p className="qbe-assign-hint">{t('admin:blueprint.quickEdit.generateFormHint')}</p>
              </>
            )}
          </div>
        </aside>
      </div>

      {remixState && (
        <div className="qbe-modal-overlay" role="dialog" aria-modal="true">
          <div className="qbe-modal">
            <h3 className="qbe-modal__title">{t('admin:blueprint.quickEdit.remixTitle')}</h3>
            <p className="qbe-modal__body">
              {t('admin:blueprint.quickEdit.remixBody', { count: remixState.count })}
            </p>
            <div className="qbe-modal__actions">
              <button type="button" className="qbe-btn" onClick={() => setRemixState(null)} disabled={remixing}>
                {t('admin:blueprint.quickEdit.remixCancel')}
              </button>
              <button type="button" className="qbe-btn qbe-btn--primary" onClick={handleRemixConfirm} disabled={remixing}>
                {t('admin:blueprint.quickEdit.remixConfirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
