import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { listUsers } from '@/api/users';
import { fieldErrors } from '@/lib/fieldErrors';
import PageHeader from '@/components/common/PageHeader';
import { nsLabel } from '@/i18n/enumLabel';

// All assessment use cases the backend `UseCase` enum supports, mapped to their
// glossary i18n labels (camelCase keys under `glossary:useCase.*`).
// PRD §0.4 V1: only these two use cases may be assigned. Older sessions with
// other values still load; they just can't be picked for new work.
const USE_CASES = [
  { value: 'developmental', key: 'developmental' },
  { value: 'hiring_support_validated_blueprint', key: 'hiringSupportValidatedBlueprint' },
];

export default function CreateCandidate() {
  const { t } = useTranslation(['candidates', 'common', 'glossary']);
  const [form, setForm] = useState({ email: '', full_name: '', password: '' });
  const [forms, setForms] = useState([]);
  const [formId, setFormId] = useState('');
  const [useCase, setUseCase] = useState('developmental');
  const [blueprints, setBlueprints] = useState([]);
  const [roleBlueprintId, setRoleBlueprintId] = useState('');
  const [allDomains, setAllDomains] = useState(true);

  const [candidates, setCandidates] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('');

  const [fieldErrs, setFieldErrs] = useState({});
  const [missing, setMissing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [quota, setQuota] = useState(null); // { limit, used, remaining } | null

  const loadQuota = useCallback(() => {
    api.get('/auth/me/candidate-quota')
      .then((r) => setQuota(r.data))
      .catch(() => setQuota(null));
  }, []);

  useEffect(() => {
    api.get('/forms').then((r) => setForms(Array.isArray(r.data) ? r.data : [])).catch(() => setForms([]));
    api.get('/blueprints')
      .then((r) => {
        setBlueprints(Array.isArray(r.data) ? r.data : []);
      })
      .catch(() => setBlueprints([]));
    loadCandidates();
    loadQuota();
  }, [loadQuota]);

  const atCap = quota && quota.limit != null && quota.remaining <= 0;

  async function loadCandidates() {
    setListLoading(true);
    try {
      setCandidates(await listUsers());
    } catch {
      setCandidates([]);
    } finally {
      setListLoading(false);
    }
  }

  function set(field, value) {
    setForm((p) => ({ ...p, [field]: value }));
    // A field the user is actively correcting should stop showing a stale
    // server-side complaint about its previous value.
    setFieldErrs((p) => (p[field] === undefined ? p : { ...p, [field]: undefined }));
  }

  // The Assessment picker offers both already-built forms and blueprints. A
  // blueprint has no Form row until someone builds one, so build it on demand
  // (the endpoint is idempotent) and assign the SessionForm it returns.
  // /sessions/assign takes form_id XOR session_form_id — never both.
  async function resolveAssignTarget() {
    if (selection.kind === 'form') return { form_id: selection.id };
    const res = await api.post(`/blueprints/${selection.id}/build-form`);
    return { session_form_id: res.data?.session_form_id };
  }

  async function assign(email) {
    const target = await resolveAssignTarget();
    const body = { candidate_email: email, use_case: useCase, force_all_domains: allDomains, ...target };
    const res = await api.post('/sessions/assign', body);
    return res.data?.id || '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.email || !form.full_name || !form.password || !formId) {
      // Bailing out silently made the button look dead. Say what is missing.
      setMissing(true);
      return;
    }
    setMissing(false);
    setSubmitting(true);
    setResult(null);
    setFieldErrs({});
    try {
      const reg = await api.post('/auth/register', { ...form, role: 'candidate', role_blueprint_id: roleBlueprintId || undefined });
      try {
        const sessionId = await assign(form.email);
        setResult({ ok: true, name: reg.data?.full_name || form.full_name, sessionId });
        setForm({ email: '', full_name: '', password: '' });
        setRoleBlueprintId('');
        loadCandidates();
        loadQuota();
      } catch (assignErr) {
        setResult({ partial: true, email: form.email, reason: translateError(assignErr) });
        loadCandidates();
        loadQuota();
      }
    } catch (regErr) {
      const code = regErr.response?.data?.error_code;
      // A 422 carries per-field detail; show it on the field it belongs to
      // instead of only flattening it into the banner.
      const perField = fieldErrors(regErr);
      if (Object.keys(perField).length) setFieldErrs(perField);
      const isLimit = code === 'CANDIDATE_LIMIT_REACHED' || (!code && regErr.response?.status === 409);
      if (isLimit) {
        // Prefer the localized message when we know the cap; otherwise fall back
        // to the translated backend error (e.g. "Candidate limit reached (2/2). …")
        // so the number is never blank if the quota hasn't loaded yet.
        const reason = quota?.limit != null
          ? t('quota.limitReached', { limit: quota.limit })
          : translateError(regErr);
        setResult({ error: true, reason });
        loadQuota();
      } else {
        setResult({ error: true, reason: translateError(regErr) });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function retryAssign() {
    if (!result?.email || !formId) return;
    setSubmitting(true);
    try {
      const sessionId = await assign(result.email);
      setResult({ ok: true, name: result.email, sessionId });
    } catch (err) {
      setResult({ partial: true, email: result.email, reason: translateError(err) });
    } finally {
      setSubmitting(false);
    }
  }

  // role_title is admin-authored free text (kept verbatim); role_level and
  // job_family are enum-like metadata values that BlueprintList already runs
  // through the admin:contextForm glossary — this picker was showing their
  // raw English backend values ("Professional", "Engineering") even in
  // Arabic mode.
  const blueprintLabel = (b) => [
    b.role_title,
    b.role_level ? nsLabel(t, 'admin', 'contextForm.jobLevel', b.role_level) : null,
    b.job_family ? nsLabel(t, 'admin', 'contextForm.jobFamily', b.job_family) : null,
  ].filter(Boolean).join(' · ');
  // Built forms and blueprints share one picker, so values carry their kind.
  const assessmentOptions = [
    ...forms.map((f) => ({ value: `form:${f.id}`, label: `${f.name} · v${f.version}` })),
    ...[...blueprints]
      .sort((a, b) => (a.role_title || '').localeCompare(b.role_title || ''))
      .map((b) => ({ value: `bp:${b.id}`, label: blueprintLabel(b) })),
  ];
  const [selKind, selId] = formId ? formId.split(/:(.*)/s) : ['', ''];
  const selection = { kind: selKind, id: selId };
  const useCaseOptions = USE_CASES.map((u) => ({ value: u.value, label: t(`glossary:useCase.${u.key}`) }));
  // Target-role tagging is a governance-grade claim, so it stays restricted to
  // blueprints that cleared review — unlike the Assessment picker above.
  const roleOptions = blueprints
    .filter((b) => ['approved', 'validated'].includes(b.approval_status))
    .sort((a, b) => (a.role_title || '').localeCompare(b.role_title || ''))
    .map((b) => ({ value: b.id, label: blueprintLabel(b) }));

  const roleCounts = candidates.reduce((acc, c) => {
    if (c.role_blueprint_id) {
      acc[c.role_blueprint_id] = acc[c.role_blueprint_id] || { id: c.role_blueprint_id, title: c.role_title, n: 0 };
      acc[c.role_blueprint_id].n += 1;
    }
    return acc;
  }, {});
  const roleFilterOptions = [
    { value: '', label: t('list.allRoles') },
    ...Object.values(roleCounts)
      .sort((a, b) => (a.title || '').localeCompare(b.title || ''))
      .map((r) => ({ value: r.id, label: `${r.title} · ${r.n}` })),
  ];
  const visibleCandidates = roleFilter
    ? candidates.filter((c) => c.role_blueprint_id === roleFilter)
    : candidates;

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader title={t('heading')} subtitle={t('subtitle')} glowColor="cyan" />

      {quota && (
        <p className="text-[12.5px] font-semibold text-[var(--sy-muted)] tabular-nums -mt-4">
          {quota.limit == null
            ? t('quota.unlimited')
            : t('quota.used', { used: quota.used, limit: quota.limit })}
        </p>
      )}

      {result?.ok && (
        <div role="status" aria-live="polite" className={`${NOTICE} border-[color-mix(in_srgb,var(--sy-good)_35%,transparent)] bg-[color-mix(in_srgb,var(--sy-good)_10%,transparent)]`}>
          <p className="text-sm font-semibold text-[var(--sy-good)]">{t('result.success', { name: result.name })}</p>
          {result.sessionId && (
            <Link to={`/admin/sessions/${result.sessionId}`} className={TEXT_LINK}>
              {t('result.viewSession')}
            </Link>
          )}
        </div>
      )}
      {result?.partial && (
        <div role="status" aria-live="polite" className={`${NOTICE} border-[color-mix(in_srgb,var(--sy-butter)_55%,transparent)] bg-[color-mix(in_srgb,var(--sy-butter)_20%,transparent)]`}>
          <p className="text-sm font-semibold text-[var(--sy-text)]">{t('result.partial', { reason: result.reason })}</p>
          <button onClick={retryAssign} disabled={submitting} className={`${TEXT_LINK} mt-1 disabled:opacity-45`}>
            {t('result.retry')}
          </button>
        </div>
      )}
      {result?.error && (
        <div role="alert" aria-live="assertive" className={`${NOTICE} border-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)] bg-[color-mix(in_srgb,var(--sy-tomato)_8%,transparent)]`}>
          <p className="text-sm font-semibold text-[var(--sy-bad)]">{t('result.createFailed', { reason: result.reason })}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="glass-card p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
          <Field id="email" label={t('form.email')} type="email" value={form.email} onChange={(v) => set('email', v)} error={fieldErrs.email} />
          <Field id="fullName" label={t('form.fullName')} value={form.full_name} onChange={(v) => set('full_name', v)} error={fieldErrs.full_name} />
          <Field id="password" label={t('form.password')} type="password" value={form.password} onChange={(v) => set('password', v)} error={fieldErrs.password} />
          <FieldShell label={t('form.assessment')}>
            <Dropdown
              ariaLabel={t('form.assessment')}
              value={formId}
              onChange={setFormId}
              placeholder={t('form.selectAssessment')}
              options={assessmentOptions}
            />
          </FieldShell>
          <FieldShell label={t('form.useCase')}>
            <Dropdown
              ariaLabel={t('form.useCase')}
              value={useCase}
              onChange={setUseCase}
              options={useCaseOptions}
            />
          </FieldShell>
          <FieldShell label={t('form.role')}>
            <Dropdown
              ariaLabel={t('form.role')}
              value={roleBlueprintId}
              onChange={setRoleBlueprintId}
              placeholder={t('form.selectRole')}
              options={roleOptions}
            />
          </FieldShell>
          <label className="flex min-h-11 items-center gap-2.5 text-[13.5px] font-semibold text-[var(--sy-text)] self-end cursor-pointer">
            <input type="checkbox" checked={allDomains} onChange={(e) => setAllDomains(e.target.checked)}
              className="h-5 w-5 rounded-[7px] accent-[var(--sy-ink)] cursor-pointer" />
            {t('form.allDomains')}
          </label>
        </div>
        <button type="submit" disabled={submitting || atCap}
          className="h-11 rounded-full px-6 bg-[var(--sy-ink)] text-[var(--sy-on-ink)] text-[13.5px] font-semibold transition-[filter] hover:brightness-[1.15] dark:hover:brightness-[.92] disabled:opacity-45 disabled:cursor-not-allowed">
          {submitting ? t('form.submitting') : t('form.submit')}
        </button>
        {missing && (
          <p role="alert" className="text-xs font-semibold text-[var(--sy-bad)] mt-2">{t('form.required')}</p>
        )}
        {atCap && (
          <p className="text-xs font-semibold text-[var(--sy-bad)] mt-2">
            {t('quota.limitReached', { limit: quota.limit })}
          </p>
        )}
      </form>

      <section className="space-y-3">
        <h3 className="section-label">{t('list.heading')}</h3>
        {candidates.length > 0 && (
          <div className="max-w-xs">
            <Dropdown
              ariaLabel={t('list.filterByRole')}
              value={roleFilter}
              onChange={setRoleFilter}
              placeholder={t('list.allRoles')}
              options={roleFilterOptions}
            />
          </div>
        )}
        {listLoading && <p className="text-xs text-[var(--sy-muted)]">{t('list.loading')}</p>}
        {!listLoading && candidates.length === 0 && <p className="text-xs text-[var(--sy-muted)]">{t('list.empty')}</p>}
        <div className="space-y-2">
          {visibleCandidates.map((c) => (
            <div key={c.id} className="rounded-[18px] border border-[var(--sy-rim)] bg-[var(--sy-glass)] px-4 py-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="min-w-0 max-w-full text-[13.5px] font-semibold text-[var(--sy-text)] [overflow-wrap:anywhere]">{c.full_name}</span>
              <span className="flex min-w-0 max-w-full items-baseline gap-3">
                <span className="min-w-0 text-xs text-[var(--sy-text)] [overflow-wrap:anywhere]">{c.role_title || '—'}</span>
                <span className="text-xs text-[var(--sy-muted)] truncate">{c.email}</span>
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

// Inline notice: 22px tile tinted by meaning (good / butter / tomato).
const NOTICE = 'rounded-[22px] border p-4';
const TEXT_LINK = 'inline-flex min-h-11 items-center text-[12.5px] font-semibold text-[var(--sy-text)] underline underline-offset-4 decoration-[var(--sy-line-2)] hover:decoration-[var(--sy-text)]';

function FieldShell({ label, children }) {
  return (
    <div>
      <label className="block text-[12.5px] font-semibold text-[var(--sy-muted)] mb-1.5">{label}</label>
      {children}
    </div>
  );
}

function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a3 3 0 0 0 4.2 4.2" />
      <path d="M9.4 5.2A9.5 9.5 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.4 4.3M6.2 6.2A17.7 17.7 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 3.4-.6" />
    </svg>
  );
}

function Field({ id, label, value, onChange, type = 'text', error }) {
  const { t } = useTranslation('common');
  const errId = `${id}-error`;
  const isPassword = type === 'password';
  // Password fields start masked; the eye button reveals / re-masks them.
  const [shown, setShown] = useState(false);
  const toggleLabel = shown ? t('profile.hidePassword') : t('profile.showPassword');
  return (
    <FieldShell label={label}>
      <div className="relative">
        <input id={id} aria-label={label} type={isPassword && shown ? 'text' : type} value={value} onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errId : undefined}
          autoComplete={isPassword ? 'new-password' : undefined}
          className={`w-full min-h-11 bg-[var(--sy-glass-2)] border rounded-[14px] px-3.5 py-2.5 text-sm max-sm:text-base text-[var(--sy-text)] outline-none transition-colors ${
            isPassword ? 'pe-11' : ''
          } ${
            error
              ? 'border-[var(--sy-bad)] focus:border-[var(--sy-bad)]'
              : 'border-[var(--sy-line-2)] focus:border-[var(--sy-text)]'
          }`} />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={toggleLabel}
            title={toggleLabel}
            aria-pressed={shown}
            aria-controls={id}
            className="absolute inset-y-0 end-0 flex min-w-11 items-center justify-center rounded-e-[14px] text-[var(--sy-muted)] hover:text-[var(--sy-text)] focus-visible:text-[var(--sy-text)]"
          >
            {shown ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        )}
      </div>
      {error && (
        <p id={errId} role="alert" className="mt-1 text-xs font-semibold text-[var(--sy-bad)]">{error}</p>
      )}
    </FieldShell>
  );
}

// Themed dropdown — replaces the native <select> whose popup ignored the dark
// theme (rendered as a glaring white list). The menu is rendered in a portal so
// it escapes the parent .glass-card's `overflow: hidden` clipping, positioned
// under the trigger with fixed coordinates.
function Dropdown({ value, onChange, options, placeholder, ariaLabel }) {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e) {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target) &&
        menuRef.current && !menuRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }
    function reposition() {
      if (triggerRef.current) setRect(triggerRef.current.getBoundingClientRect());
    }
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open]);

  function toggle() {
    if (!open && triggerRef.current) setRect(triggerRef.current.getBoundingClientRect());
    setOpen((o) => !o);
  }

  const selected = options.find((o) => o.value === value);

  const menu = open && rect
    ? createPortal(
        <ul
          ref={menuRef}
          role="listbox"
          className="fixed z-[100] max-h-64 overflow-auto rounded-[18px] p-1.5 bg-[var(--sy-glass-3)] shadow-[var(--sy-shadow-pop)] backdrop-blur-[16px]"
          style={{
            top: rect.bottom + 6,
            left: rect.left,
            width: rect.width,
          }}
        >
          {options.length === 0 && (
            <li className="px-3 py-2 text-xs text-[var(--sy-muted)]">—</li>
          )}
          {options.map((o) => {
            const active = o.value === value;
            return (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => { onChange(o.value); setOpen(false); }}
                  className={`w-full min-h-10 rounded-[12px] text-start px-3 py-2 text-[13.5px] font-semibold text-[var(--sy-text)] transition-colors ${
                    active
                      ? 'bg-[var(--sy-well)]'
                      : 'hover:bg-[var(--sy-well)]'
                  }`}
                >
                  {o.label}
                </button>
              </li>
            );
          })}
        </ul>,
        document.body,
      )
    : null;

  return (
    <div className="relative" ref={triggerRef}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggle}
        className="w-full min-h-11 flex items-center justify-between gap-2 bg-[var(--sy-glass-2)] border border-[var(--sy-line-2)] rounded-[14px] px-3.5 py-2.5 text-sm text-start text-[var(--sy-text)] hover:border-[var(--sy-muted)] focus:outline-none focus:border-[var(--sy-text)] transition-colors"
      >
        <span className={`truncate ${selected ? '' : 'text-[var(--sy-muted)]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <svg aria-hidden viewBox="0 0 16 16" fill="currentColor" className="shrink-0"
          style={{ width: 13, height: 13, color: 'var(--sy-muted)', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.18s' }}>
          <path d="M4.22 6.22a.75.75 0 0 1 1.06 0L8 8.94l2.72-2.72a.75.75 0 1 1 1.06 1.06l-3.25 3.25a.75.75 0 0 1-1.06 0L4.22 7.28a.75.75 0 0 1 0-1.06Z" />
        </svg>
      </button>
      {menu}
    </div>
  );
}
