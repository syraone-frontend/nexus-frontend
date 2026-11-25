/**
 * Hiring outcomes — record how a hired candidate actually performed against
 * the blueprint they were assessed on (outcome linkage).
 *
 * Backend: GET /outcomes (assessors see only their own blueprints' records),
 * POST /outcomes (admin + governance). The page is open to admin, governance
 * and assessor; the record form is hidden from assessors.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { listOutcomes, createOutcome } from '@/api/outcomes';
import { confirmDialog } from '@/store/confirmStore';
import { useAuth } from '@/hooks/useAuth';
import { canAccess } from '@/routes/routeAccess';
import { formatDate } from '@/utils/formatDate';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import { OUTCOME_WRITE_ROLES, EMPTY_FORM, validateOutcomeForm } from './outcomeForm';

const inputCls = 'w-full rounded-md border border-white/10 bg-transparent px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-faint)] focus:outline-none focus:border-[var(--primary)]/50';
const labelCls = 'block text-xs text-[var(--text-faint)] mb-1.5';

export default function OutcomesPage() {
  const { t, i18n } = useTranslation('admin');
  const { user } = useAuth();
  const role = user?.role;
  const canWrite = OUTCOME_WRITE_ROLES.includes(role);
  // Only admins (and assessors) can list sessions; governance types the ID
  const canPickSession = role === 'admin';

  const [blueprints, setBlueprints] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [filter, setFilter] = useState('');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [success, setSuccess] = useState('');
  const [pickersFailed, setPickersFailed] = useState(false);

  useEffect(() => {
    api.get('/blueprints')
      .then((r) => setBlueprints(Array.isArray(r.data) ? r.data : (Array.isArray(r.data?.items) ? r.data.items : [])))
      .catch(() => { setBlueprints([]); setPickersFailed(true); });
  }, []);

  useEffect(() => {
    if (!canWrite || !canPickSession) return;
    api.get('/sessions/admin/all', { params: { size: 500 } })
      .then((r) => setSessions(Array.isArray(r.data) ? r.data : []))
      .catch(() => { setSessions([]); setPickersFailed(true); });
  }, [canWrite, canPickSession]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      setRecords(await listOutcomes(filter || undefined));
    } catch (err) {
      setLoadError(translateError(err) || t('w3Outcomes.common.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [filter, t]);

  useEffect(() => { load(); }, [load]);

  const blueprintName = useMemo(() => {
    const ar = String(i18n.language || '').startsWith('ar');
    const m = new Map(blueprints.map((b) => [b.id, (ar && b.role_title_ar) || b.role_title]));
    return (id) => m.get(id) || t('w3Outcomes.common.shortId', { id: String(id).slice(0, 8) });
  }, [blueprints, t, i18n.language]);

  const setField = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setFormErrors((e) => ({ ...e, [key]: undefined }));
    setSuccess('');
  };

  async function submit(e) {
    e.preventDefault();
    setSubmitError('');
    setSuccess('');
    const errors = validateOutcomeForm(form);
    setFormErrors(errors);
    if (Object.keys(errors).length) return;
    if (!(await confirmDialog(t('w3Outcomes.outcomes.form.confirm'), { confirmLabel: t('w3Outcomes.outcomes.form.confirmLabel') }))) return;
    setSubmitting(true);
    try {
      await createOutcome({
        blueprint_id: form.blueprint_id,
        candidate_session_id: form.candidate_session_id.trim(),
        performance_metric: form.performance_metric,
        performance_value: Number(form.performance_value),
        // Midday UTC so the stored date is the picked day in every timezone
        observed_at: form.observed_on ? `${form.observed_on}T12:00:00Z` : undefined,
        notes: form.notes,
      });
      setForm({ ...EMPTY_FORM, blueprint_id: form.blueprint_id });
      setSuccess(t('w3Outcomes.outcomes.form.success'));
      load();
    } catch (err) {
      setSubmitError(translateError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const fieldError = (key) => formErrors[key] && (
    <p className="text-xs text-rose-400 mt-1" role="alert">{t(`w3Outcomes.outcomes.form.errors.${formErrors[key]}`)}</p>
  );

  const canOpenSession = canAccess(role, '/admin/sessions/:sessionId');

  return (
    <div className="space-y-8 max-w-5xl">
      <PageHeader title={t('w3Outcomes.outcomes.title')} subtitle={t('w3Outcomes.outcomes.subtitle')} />

      {!canWrite && (
        <p className="text-xs text-[var(--text-faint)]" role="note">{t('w3Outcomes.outcomes.readOnlyNote')}</p>
      )}

      {pickersFailed && (
        <p role="alert" className="text-sm text-amber-400">{t('w3Outcomes.outcomes.pickersFailed')}</p>
      )}

      {canWrite && (
        <form onSubmit={submit} noValidate className="glass-card p-6 space-y-4" aria-labelledby="w3o-form-heading">
          <h2 id="w3o-form-heading" className="text-base font-medium text-[var(--text-primary)]">{t('w3Outcomes.outcomes.form.heading')}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="w3o-bp" className={labelCls}>{t('w3Outcomes.outcomes.form.blueprint')}</label>
              <select id="w3o-bp" className={inputCls} value={form.blueprint_id} onChange={(e) => setField('blueprint_id', e.target.value)}>
                <option value="">{t('w3Outcomes.outcomes.form.blueprintPlaceholder')}</option>
                {blueprints.map((b) => <option key={b.id} value={b.id}>{blueprintName(b.id)}</option>)}
              </select>
              {fieldError('blueprint_id')}
            </div>
            <div>
              {canPickSession ? (
                <>
                  <label htmlFor="w3o-session" className={labelCls}>{t('w3Outcomes.outcomes.form.session')}</label>
                  <select id="w3o-session" className={inputCls} value={form.candidate_session_id} onChange={(e) => setField('candidate_session_id', e.target.value)}>
                    <option value="">{t('w3Outcomes.outcomes.form.sessionPlaceholder')}</option>
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {[s.candidate_name || s.candidate_email, s.form_name].filter(Boolean).join(' · ') || s.id.slice(0, 8)}
                      </option>
                    ))}
                  </select>
                </>
              ) : (
                <>
                  <label htmlFor="w3o-session" className={labelCls}>{t('w3Outcomes.outcomes.form.sessionIdLabel')}</label>
                  <input id="w3o-session" dir="ltr" className={inputCls} value={form.candidate_session_id}
                    placeholder={t('w3Outcomes.outcomes.form.sessionIdPlaceholder')}
                    onChange={(e) => setField('candidate_session_id', e.target.value)} />
                </>
              )}
              {fieldError('candidate_session_id')}
            </div>
            <div>
              <label htmlFor="w3o-metric" className={labelCls}>{t('w3Outcomes.outcomes.form.metric')}</label>
              <input id="w3o-metric" className={inputCls} maxLength={100} value={form.performance_metric}
                placeholder={t('w3Outcomes.outcomes.form.metricPlaceholder')}
                onChange={(e) => setField('performance_metric', e.target.value)} />
              {fieldError('performance_metric')}
            </div>
            <div>
              <label htmlFor="w3o-value" className={labelCls}>{t('w3Outcomes.outcomes.form.value')}</label>
              <input id="w3o-value" type="number" min="0" max="1" step="0.01" dir="ltr" className={inputCls}
                value={form.performance_value} onChange={(e) => setField('performance_value', e.target.value)} />
              <p className="text-[11px] text-[var(--text-faint)] mt-1">{t('w3Outcomes.outcomes.form.valueHint')}</p>
              {fieldError('performance_value')}
            </div>
            <div>
              <label htmlFor="w3o-date" className={labelCls}>{t('w3Outcomes.outcomes.form.observedAt')}</label>
              <input id="w3o-date" type="date" className={inputCls} value={form.observed_on}
                onChange={(e) => setField('observed_on', e.target.value)} />
              <p className="text-[11px] text-[var(--text-faint)] mt-1">{t('w3Outcomes.outcomes.form.observedAtHint')}</p>
            </div>
            <div>
              <label htmlFor="w3o-notes" className={labelCls}>{t('w3Outcomes.outcomes.form.notes')}</label>
              <textarea id="w3o-notes" rows={2} className={inputCls} value={form.notes}
                placeholder={t('w3Outcomes.outcomes.form.notesPlaceholder')}
                onChange={(e) => setField('notes', e.target.value)} />
            </div>
          </div>
          {submitError && <p role="alert" className="text-sm text-rose-400">{submitError}</p>}
          {success && <p role="status" className="text-sm text-emerald-400">{success}</p>}
          <button type="submit" disabled={submitting}
            className="px-4 py-2 text-sm rounded-md bg-[var(--primary)] text-white disabled:opacity-50">
            {submitting ? t('w3Outcomes.outcomes.form.submitting') : t('w3Outcomes.outcomes.form.submit')}
          </button>
        </form>
      )}

      <section className="space-y-4" aria-labelledby="w3o-list-heading">
        <div className="flex flex-wrap items-end gap-4">
          <h2 id="w3o-list-heading" className="text-base font-medium text-[var(--text-primary)] flex-1">{t('w3Outcomes.outcomes.listHeading')}</h2>
          <div>
            <label htmlFor="w3o-filter" className={labelCls}>{t('w3Outcomes.outcomes.filterBlueprint')}</label>
            <select id="w3o-filter" className={inputCls} value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">{t('w3Outcomes.outcomes.allBlueprints')}</option>
              {blueprints.map((b) => <option key={b.id} value={b.id}>{blueprintName(b.id)}</option>)}
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner text={t('w3Outcomes.common.loading')} />
        ) : loadError ? (
          <div role="alert" className="flex items-center gap-3 text-sm text-rose-400">
            <span>{loadError}</span>
            <button type="button" onClick={load} className="underline">{t('w3Outcomes.common.retry')}</button>
          </div>
        ) : records.length === 0 ? (
          <EmptyState icon="◇" title={t('w3Outcomes.outcomes.empty')} description={t('w3Outcomes.outcomes.emptyDesc')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-[var(--text-faint)] text-start border-b border-white/10">
                  <th className="py-2 pe-4 text-start font-normal">{t('w3Outcomes.outcomes.col.observedAt')}</th>
                  <th className="py-2 pe-4 text-start font-normal">{t('w3Outcomes.outcomes.col.blueprint')}</th>
                  <th className="py-2 pe-4 text-start font-normal">{t('w3Outcomes.outcomes.col.session')}</th>
                  <th className="py-2 pe-4 text-start font-normal">{t('w3Outcomes.outcomes.col.metric')}</th>
                  <th className="py-2 pe-4 text-end font-normal">{t('w3Outcomes.outcomes.col.value')}</th>
                  <th className="py-2 text-start font-normal">{t('w3Outcomes.outcomes.col.notes')}</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id} className="border-b border-white/[0.05] align-top">
                    <td className="py-2 pe-4 whitespace-nowrap">{formatDate(r.observed_at, i18n.language) || t('w3Outcomes.common.none')}</td>
                    <td className="py-2 pe-4">{blueprintName(r.blueprint_id)}</td>
                    <td className="py-2 pe-4 font-mono text-xs" dir="ltr">
                      {canOpenSession
                        ? <Link to={`/admin/sessions/${r.candidate_session_id}`} className="text-[var(--primary)] hover:underline">{String(r.candidate_session_id).slice(0, 8)}</Link>
                        : String(r.candidate_session_id).slice(0, 8)}
                    </td>
                    <td className="py-2 pe-4">{r.performance_metric}</td>
                    <td className="py-2 pe-4 text-end font-mono" dir="ltr">{Number(r.performance_value).toFixed(2)}</td>
                    <td className="py-2 text-[var(--text-secondary)]">{r.notes || t('w3Outcomes.common.none')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
