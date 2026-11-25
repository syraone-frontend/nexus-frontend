/**
 * Every active development plan on a session, from every author
 * (GET /dev-plans/session/{id}), with Archive (DELETE /dev-plans/{id}) on the
 * viewer's own plans — the backend only lets a plan's author archive it.
 */
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateError } from '@/lib/http';
import { listDevPlansForSession, archiveDevPlan } from '@/api/devPlans';
import { confirmDialog } from '@/store/confirmStore';
import { useAuth } from '@/hooks/useAuth';
import { formatDateTime } from '@/utils/formatDate';

function counts(entries) {
  const list = Object.values(entries || {});
  const areas = list.filter((e) => (e?.actions || []).length || String(e?.notes || '').trim()).length;
  const actions = list.reduce((n, e) => n + (Array.isArray(e?.actions) ? e.actions.length : 0), 0);
  return { areas, actions };
}

export default function SessionDevPlans({ sessionId, refreshKey, onArchived }) {
  const { t, i18n } = useTranslation('admin');
  const { user } = useAuth();
  const [plans, setPlans] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState('');

  // `isCurrent` drops a late answer for a session the page has left
  const load = useCallback((isCurrent = () => true) => listDevPlansForSession(sessionId)
    .then((list) => { if (isCurrent()) { setError(''); setPlans(list); } })
    .catch((err) => {
      if (!isCurrent()) return;
      setPlans([]);
      setError(translateError(err) || t('w3Outcomes.common.loadFailed'));
    }), [sessionId, t]);

  useEffect(() => {
    if (!sessionId) return undefined;
    let current = true;
    load(() => current);
    return () => { current = false; };
  }, [sessionId, load, refreshKey]);

  async function archive(plan) {
    setNotice('');
    if (!(await confirmDialog(t('w3Outcomes.devPlans.archiveConfirm'), {
      destructive: true,
      confirmLabel: t('w3Outcomes.devPlans.archiveConfirmLabel'),
    }))) return;
    setBusyId(plan.id);
    setError('');
    try {
      await archiveDevPlan(plan.id);
      setPlans((ps) => (ps || []).filter((p) => p.id !== plan.id));
      setNotice(t('w3Outcomes.devPlans.archived'));
      onArchived?.(plan);
    } catch (err) {
      setError(translateError(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="glass-card p-6 space-y-4" aria-labelledby="w3-devplans-heading">
      <div>
        <h2 id="w3-devplans-heading" className="text-base font-medium text-[var(--text-primary)]">{t('w3Outcomes.devPlans.heading')}</h2>
        <p className="text-xs text-[var(--text-faint)] mt-1">{t('w3Outcomes.devPlans.subtitle')}</p>
      </div>
      {error && (
        <div role="alert" className="flex items-center gap-3 text-sm text-rose-400">
          <span>{error}</span>
          <button type="button" onClick={() => load()} className="underline">{t('w3Outcomes.common.retry')}</button>
        </div>
      )}
      {notice && <p role="status" className="text-sm text-emerald-400">{notice}</p>}
      {plans === null ? (
        <p className="text-sm text-[var(--text-faint)]">{t('w3Outcomes.common.loading')}</p>
      ) : plans.length === 0 ? (
        !error && <p className="text-sm text-[var(--text-faint)]">{t('w3Outcomes.devPlans.empty')}</p>
      ) : (
        <ul className="space-y-2">
          {plans.map((p) => {
            const mine = user?.id && p.author_id === user.id;
            const c = counts(p.entries);
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded border border-white/[0.06] px-3 py-2 text-sm">
                <span className="text-[var(--text-primary)]">
                  {t('w3Outcomes.devPlans.author')}: {mine
                    ? t('w3Outcomes.common.you')
                    : <span className="font-mono text-xs" dir="ltr">{String(p.author_id).slice(0, 8)}</span>}
                </span>
                <span className="text-xs text-[var(--text-faint)]">{t('w3Outcomes.devPlans.horizon', { n: p.horizon_days })}</span>
                <span className="text-xs text-[var(--text-faint)]">{t('w3Outcomes.devPlans.focusAreas', { count: c.areas })}</span>
                <span className="text-xs text-[var(--text-faint)]">{t('w3Outcomes.devPlans.actions', { count: c.actions })}</span>
                <span className="text-xs text-[var(--text-faint)]">{t('w3Outcomes.devPlans.updated', { date: formatDateTime(p.updated_at, i18n.language) || '' })}</span>
                {mine && (
                  <button type="button" onClick={() => archive(p)} disabled={busyId === p.id}
                    className="ms-auto px-3 py-1 text-xs rounded text-rose-300 border border-rose-400/30 disabled:opacity-50">
                    {busyId === p.id ? t('w3Outcomes.devPlans.archiving') : t('w3Outcomes.devPlans.archive')}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
