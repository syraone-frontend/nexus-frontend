/**
 * Role contexts of a session (GET /contexts/session/{id}), newest first — the
 * newest is the one the pipeline uses. "View details" loads the full form
 * (GET /contexts/{id}). Backend roles: admin, assessor, manager.
 */
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateError } from '@/lib/http';
import { listContextsForSession, getContext, completenessPct, CONTEXT_SCALE_FIELDS } from '@/api/contexts';
import { nsLabel } from '@/i18n/enumLabel';
import { formatDateTime } from '@/utils/formatDate';

function ContextDetail({ ctx }) {
  const { t } = useTranslation('admin');
  return (
    <div className="mt-3 space-y-3 border-t border-[color:var(--sy-line)] pt-3">
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
        <div><dt className="text-xs rtl:text-[13px] text-[var(--sy-muted)]">{t('w3Outcomes.contexts.jobFamily')}</dt>
          <dd>{nsLabel(t, 'admin', 'contextForm.jobFamily', ctx.job_family)}</dd></div>
        <div><dt className="text-xs rtl:text-[13px] text-[var(--sy-muted)]">{t('w3Outcomes.contexts.jobLevel')}</dt>
          <dd>{nsLabel(t, 'admin', 'contextForm.jobLevel', ctx.job_level)}</dd></div>
        <div><dt className="text-xs rtl:text-[13px] text-[var(--sy-muted)]">{t('w3Outcomes.contexts.leadershipScope')}</dt>
          <dd dir="ltr" className="font-mono text-start">{ctx.leadership_scope} / 4</dd></div>
      </dl>
      <div>
        <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)] mb-2">{t('w3Outcomes.contexts.demands')}</p>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
          {CONTEXT_SCALE_FIELDS.map((f) => (
            <div key={f} className="flex items-center justify-between gap-3 border-b border-[color:var(--sy-line)] py-1.5">
              <dt className="text-[var(--sy-text)]">{t(`contextForm.scaleFields.${f}.label`)}</dt>
              <dd className="font-mono" dir="ltr">{ctx[f] ?? '—'}</dd>
            </div>
          ))}
        </dl>
      </div>
      {ctx.success_profile_notes && (
        <div>
          <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)] mb-1">{t('w3Outcomes.contexts.successNotes')}</p>
          <p className="text-sm text-[var(--sy-text)] whitespace-pre-wrap">{ctx.success_profile_notes}</p>
        </div>
      )}
    </div>
  );
}

export default function SessionContexts({ sessionId }) {
  const { t, i18n } = useTranslation('admin');
  const [contexts, setContexts] = useState(null);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);
  const [details, setDetails] = useState({});
  const [detailError, setDetailError] = useState('');

  // `isCurrent` drops a late answer for a session the page has left
  const load = useCallback((isCurrent = () => true) => listContextsForSession(sessionId)
    .then((list) => { if (isCurrent()) { setError(''); setContexts(list); } })
    .catch((err) => {
      if (!isCurrent()) return;
      setContexts([]);
      setError(translateError(err) || t('w3Outcomes.common.loadFailed'));
    }), [sessionId, t]);

  useEffect(() => {
    if (!sessionId) return undefined;
    let current = true;
    load(() => current);
    return () => { current = false; };
  }, [sessionId, load]);

  async function toggle(id) {
    setDetailError('');
    if (openId === id) { setOpenId(null); return; }
    setOpenId(id);
    if (details[id]) return;
    try {
      const ctx = await getContext(id);
      setDetails((d) => ({ ...d, [id]: ctx }));
    } catch (err) {
      setDetailError(translateError(err));
    }
  }

  return (
    <section className="space-y-3" aria-labelledby="w3-contexts-heading">
      <div>
        <h2 id="w3-contexts-heading" className="text-[17px] font-semibold tracking-[-0.015em] text-[var(--sy-text)]">{t('w3Outcomes.contexts.heading')}</h2>
        <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)] mt-1">{t('w3Outcomes.contexts.subtitle')}</p>
      </div>
      {error && (
        <div role="alert" className="flex items-center gap-3 text-sm text-[var(--sy-bad)]">
          <span>{error}</span>
          <button type="button" onClick={() => load()} className="underline">{t('w3Outcomes.common.retry')}</button>
        </div>
      )}
      {contexts === null ? (
        <p className="text-sm text-[var(--sy-muted)]">{t('w3Outcomes.common.loading')}</p>
      ) : contexts.length === 0 ? (
        !error && <p className="text-sm text-[var(--sy-muted)]">{t('w3Outcomes.contexts.empty')}</p>
      ) : (
        <ul className="space-y-2">
          {contexts.map((c, i) => (
            <li key={c.id} className="glass-card p-[18px]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span className="font-semibold text-[var(--sy-text)]">{c.context_name}</span>
                {i === 0 && <span className="inline-flex items-center rounded-full px-[9px] py-[3px] text-[11px] rtl:text-[12.5px] font-bold leading-none bg-[var(--sy-pine)] text-[var(--sy-on-pine)]">{t('w3Outcomes.contexts.newest')}</span>}
                <span className="text-xs rtl:text-[13px] text-[var(--sy-muted)]">{nsLabel(t, 'admin', 'contextForm.jobLevel', c.job_level)}</span>
                <span className="text-xs rtl:text-[13px] text-[var(--sy-muted)]">{t('w3Outcomes.contexts.completeness', { pct: completenessPct(c.completeness_score) })}</span>
                <span className="text-xs rtl:text-[13px] text-[var(--sy-muted)]">{t('w3Outcomes.contexts.created', { date: formatDateTime(c.created_at, i18n.language) || '' })}</span>
                <button type="button" onClick={() => toggle(c.id)} aria-expanded={openId === c.id}
                  className="ms-auto inline-flex h-[30px] pointer-coarse:h-11 items-center rounded-full border border-[color:var(--sy-line-2)] bg-[var(--sy-glass)] px-3 text-[12.5px] rtl:text-[13.5px] font-semibold text-[var(--sy-text)] hover:bg-[var(--sy-glass-2)]">
                  {openId === c.id ? t('w3Outcomes.contexts.hide') : t('w3Outcomes.contexts.view')}
                </button>
              </div>
              {openId === c.id && (
                details[c.id]
                  ? <ContextDetail ctx={details[c.id]} />
                  : detailError
                    ? <p role="alert" className="mt-3 text-sm text-[var(--sy-bad)]">{detailError}</p>
                    : <p className="mt-3 text-sm text-[var(--sy-muted)]">{t('w3Outcomes.common.loading')}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
