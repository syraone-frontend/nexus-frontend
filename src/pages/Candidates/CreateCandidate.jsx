import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';

// All assessment use cases the backend `UseCase` enum supports, mapped to their
// glossary i18n labels (camelCase keys under `glossary:useCase.*`).
const USE_CASES = [
  { value: 'developmental', key: 'developmental' },
  { value: 'hiring_support_validated_blueprint', key: 'hiringSupportValidatedBlueprint' },
  { value: 'coaching', key: 'coaching' },
  { value: 'succession_planning', key: 'successionPlanning' },
  { value: 'team_development', key: 'teamDevelopment' },
  { value: 'self_reflection', key: 'selfReflection' },
  { value: 'onboarding', key: 'onboarding' },
  { value: 'promotion_readiness', key: 'promotionReadiness' },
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
        const list = Array.isArray(r.data) ? r.data : [];
        setBlueprints(list.filter((b) => ['approved', 'validated'].includes(b.approval_status)));
      })
      .catch(() => setBlueprints([]));
    loadCandidates();
    loadQuota();
  }, [loadQuota]);

  const atCap = quota && quota.limit != null && quota.remaining <= 0;

  async function loadCandidates() {
    setListLoading(true);
    try {
      const r = await api.get('/admin/users');
      setCandidates(Array.isArray(r.data) ? r.data : []);
    } catch {
      setCandidates([]);
    } finally {
      setListLoading(false);
    }
  }

  function set(field, value) {
    setForm((p) => ({ ...p, [field]: value }));
  }

  async function assign(email) {
    const body = { candidate_email: email, use_case: useCase, force_all_domains: allDomains, form_id: formId };
    const res = await api.post('/sessions/assign', body);
    return res.data?.id || '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.email || !form.full_name || !form.password || !formId) return;
    setSubmitting(true);
    setResult(null);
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

  const assessmentOptions = forms.map((f) => ({ value: f.id, label: `${f.name} · v${f.version}` }));
  const useCaseOptions = USE_CASES.map((u) => ({ value: u.value, label: t(`glossary:useCase.${u.key}`) }));
  const roleOptions = [...blueprints]
    .sort((a, b) => (a.role_title || '').localeCompare(b.role_title || ''))
    .map((b) => ({
      value: b.id,
      label: [b.role_title, b.role_level, b.job_family].filter(Boolean).join(' · '),
    }));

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
        <p className="text-xs text-[var(--text-faint)] font-mono -mt-4">
          {quota.limit == null
            ? t('quota.unlimited')
            : t('quota.used', { used: quota.used, limit: quota.limit })}
        </p>
      )}

      {result?.ok && (
        <div role="status" aria-live="polite" className="glass-card p-4 border-emerald-400/30">
          <p className="text-sm text-emerald-300">{t('result.success', { name: result.name })}</p>
          {result.sessionId && (
            <Link to={`/admin/sessions/${result.sessionId}`} className="text-xs text-cyan-400 hover:text-cyan-300">
              {t('result.viewSession')}
            </Link>
          )}
        </div>
      )}
      {result?.partial && (
        <div role="status" aria-live="polite" className="glass-card p-4 border-amber-400/30">
          <p className="text-sm text-amber-300">{t('result.partial', { reason: result.reason })}</p>
          <button onClick={retryAssign} disabled={submitting} className="text-xs text-cyan-400 hover:text-cyan-300 mt-1">
            {t('result.retry')}
          </button>
        </div>
      )}
      {result?.error && (
        <div role="alert" aria-live="assertive" className="glass-card p-4 border-rose-400/30">
          <p className="text-sm text-rose-300">{t('result.createFailed', { reason: result.reason })}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="glass-card p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
          <Field id="email" label={t('form.email')} type="email" value={form.email} onChange={(v) => set('email', v)} />
          <Field id="fullName" label={t('form.fullName')} value={form.full_name} onChange={(v) => set('full_name', v)} />
          <Field id="password" label={t('form.password')} type="password" value={form.password} onChange={(v) => set('password', v)} />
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
          <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)] self-end pb-2 cursor-pointer">
            <input type="checkbox" checked={allDomains} onChange={(e) => setAllDomains(e.target.checked)}
              className="accent-cyan-400" />
            {t('form.allDomains')}
          </label>
        </div>
        <button type="submit" disabled={submitting || atCap}
          className="px-4 py-2 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-sm hover:bg-cyan-500/30 disabled:opacity-50 transition-colors">
          {submitting ? t('form.submitting') : t('form.submit')}
        </button>
        {atCap && (
          <p className="text-xs text-rose-300 mt-2">
            {t('quota.limitReached', { limit: quota.limit })}
          </p>
        )}
      </form>

      <section className="space-y-3">
        <h3 className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] font-mono">{t('list.heading')}</h3>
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
        {listLoading && <p className="text-xs text-[var(--text-faint)]">{t('list.loading')}</p>}
        {!listLoading && candidates.length === 0 && <p className="text-xs text-[var(--text-faint)]">{t('list.empty')}</p>}
        <div className="space-y-2">
          {visibleCandidates.map((c) => (
            <div key={c.id} className="glass-card p-3 flex items-baseline justify-between gap-3">
              <span className="text-sm text-[var(--text-primary)]">{c.full_name}</span>
              <span className="flex items-baseline gap-3">
                <span className="text-xs text-[var(--text-secondary)]">{c.role_title || '—'}</span>
                <span className="text-xs text-[var(--text-faint)] font-mono">{c.email}</span>
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function FieldShell({ label, children }) {
  return (
    <div>
      <label className="block text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">{label}</label>
      {children}
    </div>
  );
}

function Field({ id, label, value, onChange, type = 'text' }) {
  return (
    <FieldShell label={label}>
      <input id={id} aria-label={label} type={type} value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent border border-[var(--divider)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-cyan-400/60 transition-colors" />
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
          className="fixed z-[100] max-h-64 overflow-auto rounded-lg border border-[var(--divider)] py-1 shadow-2xl"
          style={{
            top: rect.bottom + 6,
            left: rect.left,
            width: rect.width,
            background: 'rgba(8, 12, 20, 0.98)',
            backdropFilter: 'blur(12px)',
          }}
        >
          {options.length === 0 && (
            <li className="px-3 py-2 text-xs text-[var(--text-faint)]">—</li>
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
                  className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                    active
                      ? 'text-cyan-300 bg-cyan-500/10'
                      : 'text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)]'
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
        className="w-full flex items-center justify-between gap-2 bg-transparent border border-[var(--divider)] rounded-lg px-3 py-2.5 text-sm text-left text-[var(--text-primary)] hover:border-cyan-400/40 focus:outline-none focus:border-cyan-400/60 transition-colors"
      >
        <span className={`truncate ${selected ? '' : 'text-[var(--text-faint)]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <svg aria-hidden viewBox="0 0 16 16" fill="currentColor" className="shrink-0"
          style={{ width: 13, height: 13, color: 'var(--text-faint)', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.18s' }}>
          <path d="M4.22 6.22a.75.75 0 0 1 1.06 0L8 8.94l2.72-2.72a.75.75 0 1 1 1.06 1.06l-3.25 3.25a.75.75 0 0 1-1.06 0L4.22 7.28a.75.75 0 0 1 0-1.06Z" />
        </svg>
      </button>
      {menu}
    </div>
  );
}
