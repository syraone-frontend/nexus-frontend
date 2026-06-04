import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';

export default function CreateCandidate() {
  const { t } = useTranslation(['candidates', 'common']);
  const [form, setForm] = useState({ email: '', full_name: '', password: '' });
  const [forms, setForms] = useState([]);
  const [formId, setFormId] = useState('');
  const [useCase, setUseCase] = useState('developmental');
  const [allDomains, setAllDomains] = useState(true);

  const [candidates, setCandidates] = useState([]);
  const [listLoading, setListLoading] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    api.get('/forms').then((r) => setForms(Array.isArray(r.data) ? r.data : [])).catch(() => setForms([]));
    loadCandidates();
  }, []);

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
      const reg = await api.post('/auth/register', { ...form, role: 'candidate' });
      try {
        const sessionId = await assign(form.email);
        setResult({ ok: true, name: reg.data?.full_name || form.full_name, sessionId });
        setForm({ email: '', full_name: '', password: '' });
        loadCandidates();
      } catch (assignErr) {
        setResult({ partial: true, email: form.email, reason: assignErr.response?.data?.detail || assignErr.message });
        loadCandidates();
      }
    } catch (regErr) {
      setResult({ error: true, reason: regErr.response?.data?.detail || regErr.message });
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
      setResult({ partial: true, email: result.email, reason: err.response?.data?.detail || err.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader title={t('heading')} subtitle={t('subtitle')} glowColor="cyan" />

      {result?.ok && (
        <div className="glass-card p-4 border-emerald-400/30">
          <p className="text-sm text-emerald-300">{t('result.success', { name: result.name })}</p>
          {result.sessionId && (
            <Link to={`/admin/sessions/${result.sessionId}`} className="text-xs text-cyan-400 hover:text-cyan-300">
              {t('result.viewSession')}
            </Link>
          )}
        </div>
      )}
      {result?.partial && (
        <div className="glass-card p-4 border-amber-400/30">
          <p className="text-sm text-amber-300">{t('result.partial', { reason: result.reason })}</p>
          <button onClick={retryAssign} disabled={submitting} className="text-xs text-cyan-400 hover:text-cyan-300 mt-1">
            {t('result.retry')}
          </button>
        </div>
      )}
      {result?.error && (
        <div className="glass-card p-4 border-rose-400/30">
          <p className="text-sm text-rose-300">{t('result.createFailed', { reason: result.reason })}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="glass-card p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field id="email" label={t('form.email')} type="email" value={form.email} onChange={(v) => set('email', v)} />
          <Field id="fullName" label={t('form.fullName')} value={form.full_name} onChange={(v) => set('full_name', v)} />
          <Field id="password" label={t('form.password')} type="password" value={form.password} onChange={(v) => set('password', v)} />
          <div>
            <label htmlFor="assessment" className="block text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('form.assessment')}</label>
            <select id="assessment" aria-label={t('form.assessment')} value={formId} onChange={(e) => setFormId(e.target.value)}
              className="w-full bg-transparent border border-[var(--divider)] rounded px-3 py-2 text-sm text-[var(--text-primary)]">
              <option value="">{t('form.selectAssessment')}</option>
              {forms.map((f) => <option key={f.id} value={f.id}>{f.name} · v{f.version}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="useCase" className="block text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('form.useCase')}</label>
            <select id="useCase" aria-label={t('form.useCase')} value={useCase} onChange={(e) => setUseCase(e.target.value)}
              className="w-full bg-transparent border border-[var(--divider)] rounded px-3 py-2 text-sm text-[var(--text-primary)]">
              <option value="developmental">{t('form.useCaseDevelopmental')}</option>
              <option value="hiring_support_validated_blueprint">{t('form.useCaseHiring')}</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)] self-end">
            <input type="checkbox" checked={allDomains} onChange={(e) => setAllDomains(e.target.checked)} />
            {t('form.allDomains')}
          </label>
        </div>
        <button type="submit" disabled={submitting}
          className="px-4 py-2 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-sm hover:bg-cyan-500/30 disabled:opacity-50">
          {submitting ? t('form.submitting') : t('form.submit')}
        </button>
      </form>

      <section className="space-y-3">
        <h3 className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] font-mono">{t('list.heading')}</h3>
        {listLoading && <p className="text-xs text-[var(--text-faint)]">{t('list.loading')}</p>}
        {!listLoading && candidates.length === 0 && <p className="text-xs text-[var(--text-faint)]">{t('list.empty')}</p>}
        <div className="space-y-2">
          {candidates.map((c) => (
            <div key={c.id} className="glass-card p-3 flex items-baseline justify-between gap-3">
              <span className="text-sm text-[var(--text-primary)]">{c.full_name}</span>
              <span className="text-xs text-[var(--text-faint)] font-mono">{c.email}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Field({ id, label, value, onChange, type = 'text' }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">{label}</label>
      <input id={id} aria-label={label} type={type} value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent border border-[var(--divider)] rounded px-3 py-2 text-sm text-[var(--text-primary)]" />
    </div>
  );
}
