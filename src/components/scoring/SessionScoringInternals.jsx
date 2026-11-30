import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useAuthStore from '@/store/authStore';
import { canScoring, getDomain6Scores, rerunPipeline } from '@/api/scoring';
import { translateError } from '@/lib/http';
import { confirmDialog } from '@/store/confirmStore';
import ScoringRunInspector from './ScoringRunInspector';
import Domain6Results from './Domain6Results';
import { pipelineStatusLabel } from './scoringLabels';

/**
 * Scoring internals for one session (Session detail page): the scoring run
 * behind the pipeline with its exception flags, the latest Domain 6 indices,
 * and a guarded pipeline re-run. Every part is gated by the backend's roles.
 *
 * Fetches only when the pipeline status names a run, so an unscored session
 * makes no extra calls.
 */
export default function SessionScoringInternals({ sessionId, pipelineStatus, onPipelineChanged }) {
  const { t } = useTranslation('admin');
  const role = useAuthStore((s) => s.user?.role);

  const runId = pipelineStatus?.scoring_run_id || null;
  const hasD6 = !!pipelineStatus?.domain6_run_id;
  const showRun = !!runId && canScoring(role, 'viewRun');
  const showD6 = hasD6 && canScoring(role, 'domain6');
  const canRerun = canScoring(role, 'rerunPipeline');

  const [rerunning, setRerunning] = useState(false);
  const [rerunError, setRerunError] = useState('');
  const [rerunInfo, setRerunInfo] = useState(null);
  const [d6, setD6] = useState({ data: null, error: '' });

  useEffect(() => {
    if (!showD6 || !sessionId) return undefined;
    let cancelled = false;
    getDomain6Scores(sessionId)
      .then((data) => { if (!cancelled) setD6({ data, error: '' }); })
      .catch((err) => { if (!cancelled) setD6({ data: null, error: translateError(err) }); });
    return () => { cancelled = true; };
  }, [showD6, sessionId, pipelineStatus?.domain6_run_id]);

  if (!showRun && !showD6 && !canRerun) return null;
  // Re-running needs a scored session; without a run there is nothing to re-run.
  if (!runId) return null;

  async function handleRerun() {
    const ok = await confirmDialog(t('w3Scoring.rerun.confirm'), { confirmLabel: t('w3Scoring.rerun.button') });
    if (!ok) return;
    setRerunning(true);
    setRerunError('');
    setRerunInfo(null);
    try {
      const res = await rerunPipeline(sessionId);
      setRerunInfo({ status: res?.status, text: t('w3Scoring.rerun.done', { status: pipelineStatusLabel(t, res?.status) }) });
      await onPipelineChanged?.();
    } catch (err) {
      setRerunError(translateError(err));
    } finally {
      setRerunning(false);
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="w3-scoring-internals">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="w3-scoring-internals" className="text-[11.5px] [html[lang=ar]_&]:text-[13.5px] font-bold uppercase [html[lang=ar]_&]:normal-case tracking-[.06em] text-sy-muted">
          {t('w3Scoring.session.heading')}
        </h3>
        {canRerun && (
          <button
            type="button"
            onClick={handleRerun}
            disabled={rerunning}
            className="h-[34px] pointer-coarse:h-11 px-3.5 text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold rounded-full text-sy-text border border-sy-line-2 bg-sy-glass hover:bg-sy-glass-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {rerunning ? t('w3Scoring.rerun.running') : t('w3Scoring.rerun.button')}
          </button>
        )}
      </div>
      {canRerun && <p className="text-xs text-sy-muted">{t('w3Scoring.rerun.hint')}</p>}
      {rerunError && <p role="alert" className="text-sm text-sy-bad">{rerunError}</p>}
      {rerunInfo && (
        <p
          role="status"
          className={`text-sm ${rerunInfo.status === 'failed' ? 'text-sy-bad' : rerunInfo.status === 'partial' ? 'text-[var(--sy-butter-ink)]' : 'text-sy-good'}`}
        >
          {rerunInfo.text}
        </p>
      )}

      {showRun && (
        <div className="rounded-[22px] border border-sy-rim bg-sy-glass shadow-[var(--sy-shadow)] p-[18px] space-y-3">
          <h4 className="text-[15px] font-semibold tracking-[-.005em] text-sy-text">{t('w3Scoring.run.heading')}</h4>
          <ScoringRunInspector runId={runId} />
        </div>
      )}

      {showD6 && (
        <div className="rounded-[22px] border border-sy-rim bg-sy-glass shadow-[var(--sy-shadow)] p-[18px] space-y-3">
          <h4 className="text-[15px] font-semibold tracking-[-.005em] text-sy-text">{t('w3Scoring.d6.heading')}</h4>
          {d6.error
            ? <p role="alert" className="text-sm text-sy-bad">{d6.error}</p>
            : d6.data
              ? <Domain6Results data={d6.data} />
              : <p className="text-sm text-sy-muted">{t('w3Scoring.d6.loading')}</p>}
        </div>
      )}
    </section>
  );
}
