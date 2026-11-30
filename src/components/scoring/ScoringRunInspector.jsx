import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getScoringRun, listExceptionFlags } from '@/api/scoring';
import { translateError } from '@/lib/http';
import { formatDateTime } from '@/utils/formatDate';
import { runStatusLabel, severityLabel, triggerLabel } from './scoringLabels';

const SEVERITY_TONE = {
  critical: 'before:bg-sy-tomato text-sy-bad',
  error: 'before:bg-sy-tomato text-sy-text',
  warning: 'before:bg-sy-butter text-sy-text',
  info: 'before:bg-[var(--sy-pine-line)] text-sy-text',
};

function detailsSummary(details) {
  if (!details || typeof details !== 'object') return '—';
  return Object.entries(details)
    .map(([k, v]) => {
      if (typeof v === 'number') return `${k}: ${Number.isInteger(v) ? v : Number(v.toFixed(3))}`;
      if (v && typeof v === 'object') return `${k}: ${JSON.stringify(v)}`;
      return `${k}: ${v}`;
    })
    .join(' · ');
}

/**
 * Staff view of one scoring run (GET /scoring/runs/{id}) and the
 * construct-family exception flags raised against it. Admin, governance and
 * assessor only — never render this in a candidate, manager or analytics view.
 */
export default function ScoringRunInspector({ runId }) {
  const { t, i18n } = useTranslation('admin');
  const [state, setState] = useState({ loading: false, run: null, flags: [], error: '', flagsError: '' });

  useEffect(() => {
    if (!runId) return undefined;
    let cancelled = false;
    // Reset before refetching a different run so stale data never shows.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ loading: true, run: null, flags: [], error: '', flagsError: '' });
    Promise.allSettled([getScoringRun(runId), listExceptionFlags(runId)]).then(([runRes, flagsRes]) => {
      if (cancelled) return;
      setState({
        loading: false,
        run: runRes.status === 'fulfilled' ? runRes.value : null,
        error: runRes.status === 'rejected' ? translateError(runRes.reason) : '',
        flags: flagsRes.status === 'fulfilled' ? flagsRes.value : [],
        flagsError: flagsRes.status === 'rejected' ? translateError(flagsRes.reason) : '',
      });
    });
    return () => { cancelled = true; };
  }, [runId]);

  if (!runId) return null;
  if (state.loading) return <p className="text-sm text-sy-muted">{t('w3Scoring.run.loading')}</p>;
  if (state.error) return <p role="alert" className="text-sm text-sy-bad">{state.error}</p>;

  const { run, flags } = state;
  const gov = run?.governance_results || {};

  return (
    <div className="space-y-4" data-testid="run-inspector">
      {run && (
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
          <Meta label={t('w3Scoring.run.id')}><bdi className="font-mono text-xs break-all">{run.id}</bdi></Meta>
          <Meta label={t('w3Scoring.run.status')}>{runStatusLabel(t, run.status)}</Meta>
          <Meta label={t('w3Scoring.run.scoringVersion')}><bdi className="font-mono">{run.scoring_version || '—'}</bdi></Meta>
          <Meta label={t('w3Scoring.run.weightVersion')}><bdi className="font-mono">{run.synthesis_weight_version || '—'}</bdi></Meta>
          <Meta label={t('w3Scoring.run.started')}>{formatDateTime(run.started_at, i18n.language) || '—'}</Meta>
          <Meta label={t('w3Scoring.run.completed')}>{formatDateTime(run.completed_at, i18n.language) || '—'}</Meta>
          {gov.validity_state && (
            <Meta label={t('w3Scoring.run.validity')}><bdi className="font-mono">{gov.validity_state}</bdi></Meta>
          )}
          {gov.qc_flag_count != null && (
            <Meta label={t('w3Scoring.run.qcFlags')}>{gov.qc_flag_count}</Meta>
          )}
          {run.error_details && (
            <Meta label={t('w3Scoring.run.error')}><span className="text-sy-bad">{t('w3Scoring.run.failedNote')}</span></Meta>
          )}
        </dl>
      )}

      <div>
        <h4 className="text-[11.5px] [html[lang=ar]_&]:text-[13.5px] font-bold uppercase [html[lang=ar]_&]:normal-case tracking-[.06em] text-sy-muted mb-2">
          {t('w3Scoring.flags.heading', { count: flags.length })}
        </h4>
        <p className="text-xs text-sy-muted mb-2">{t('w3Scoring.flags.advisory')}</p>
        {state.flagsError ? (
          <p role="alert" className="text-sm text-sy-bad">{state.flagsError}</p>
        ) : flags.length === 0 ? (
          <p className="text-sm text-sy-muted">{t('w3Scoring.flags.empty')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-[13.5px] text-sy-text">
              <thead>
                <tr className="text-[12px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted [&>th]:border-b [&>th]:border-sy-line">
                  <th className="text-start py-2 pe-3">{t('w3Scoring.flags.family')}</th>
                  <th className="text-start py-2 pe-3">{t('w3Scoring.flags.dimension')}</th>
                  <th className="text-start py-2 pe-3">{t('w3Scoring.flags.trigger')}</th>
                  <th className="text-start py-2 pe-3">{t('w3Scoring.flags.severity')}</th>
                  <th className="text-start py-2">{t('w3Scoring.flags.details')}</th>
                </tr>
              </thead>
              <tbody>
                {flags.map((f) => (
                  <tr key={f.id} className="align-top transition-colors hover:bg-sy-well [&>td]:border-b [&>td]:border-sy-line last:[&>td]:border-b-0">
                    <td className="py-2 pe-3"><bdi className="font-mono text-xs">{f.construct_family}</bdi></td>
                    <td className="py-2 pe-3"><bdi className="font-mono text-xs">{f.dimension_id}</bdi></td>
                    <td className="py-2 pe-3">{triggerLabel(t, f.trigger)}</td>
                    <td className="py-2 pe-3">
                      <span className={`inline-flex items-center gap-[7px] rounded-full bg-sy-well px-2.5 py-1 text-xs font-semibold before:size-[7px] before:flex-none before:rounded-full before:content-[''] ${SEVERITY_TONE[f.severity] || 'before:bg-sy-faint text-sy-muted'}`}>
                        {severityLabel(t, f.severity)}
                      </span>
                    </td>
                    <td className="py-2 text-xs text-sy-muted"><bdi>{detailsSummary(f.details)}</bdi></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function Meta({ label, children }) {
  return (
    <div>
      <dt className="text-[11.5px] [html[lang=ar]_&]:text-[13.5px] font-bold uppercase [html[lang=ar]_&]:normal-case tracking-[.06em] text-sy-muted">{label}</dt>
      <dd className="mt-1 text-sy-text">{children}</dd>
    </div>
  );
}
