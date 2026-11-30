import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/utils/formatDate';
import {
  caiBandLabel, confidenceLabel, d6GovernanceLabel, d6IndexLabel, fmtNum,
} from './scoringLabels';

// Governance gate state per index (workflow state, Syra state mapping):
// shown = pine, degraded = butter (needs a look), blocked = tomato (failed gate).
const GOV_TONE = {
  VISIBLE: 'before:bg-[var(--sy-pine-line)] text-sy-text',
  DEGRADED: 'before:bg-sy-butter text-sy-text',
  BLOCKED: 'before:bg-sy-tomato text-sy-text',
};

/**
 * Renders a Domain6FullResponse: { run, scores[], cai_band }.
 * Staff-only: shows per-index governance state and blocked reasons.
 * Each index is shown on its own; nothing is summed into one number.
 */
export default function Domain6Results({ data }) {
  const { t, i18n } = useTranslation('admin');
  if (!data) return null;
  const { run = {}, scores = [], cai_band: caiBand } = data;

  return (
    <div className="space-y-4" data-testid="d6-results">
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
        <Meta label={t('w3Scoring.d6.confidence')}>{confidenceLabel(t, run.confidence)}</Meta>
        <Meta label={t('w3Scoring.d6.caiBand')}>{caiBand ? caiBandLabel(t, caiBand) : t('w3Scoring.common.none')}</Meta>
        <Meta label={t('w3Scoring.d6.formulaVersion')}><bdi className="font-mono">{run.formula_version || '—'}</bdi></Meta>
        <Meta label={t('w3Scoring.d6.computedAt')}>{formatDateTime(run.computed_at, i18n.language) || '—'}</Meta>
      </dl>

      {scores.length === 0 ? (
        <p className="text-sm text-sy-muted">{t('w3Scoring.d6.noScores')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-0 text-[13.5px] text-sy-text">
            <thead>
              <tr className="text-[12px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted [&>th]:border-b [&>th]:border-sy-line">
                <th className="text-start py-2 pe-3">{t('w3Scoring.d6.index')}</th>
                <th className="text-end py-2 pe-3">{t('w3Scoring.d6.value')}</th>
                <th className="text-start py-2 pe-3">{t('w3Scoring.d6.governance')}</th>
                <th className="text-start py-2">{t('w3Scoring.d6.blockedReason')}</th>
              </tr>
            </thead>
            <tbody>
              {scores.map((s) => (
                <tr key={s.id || s.index_code} className="transition-colors hover:bg-sy-well [&>td]:border-b [&>td]:border-sy-line last:[&>td]:border-b-0">
                  <td className="py-2 pe-3 text-sy-text">
                    <bdi className="font-mono text-xs text-sy-muted me-2">{s.index_code}</bdi>
                    {d6IndexLabel(t, s.index_code)}
                  </td>
                  <td className="py-2 pe-3 text-end font-mono tabular-nums">
                    {s.governance_state === 'BLOCKED' ? '—' : fmtNum(s.score_value, 1)}
                  </td>
                  <td className="py-2 pe-3">
                    <span className={`inline-flex items-center gap-[7px] rounded-full bg-sy-well px-2.5 py-1 text-xs font-semibold before:size-[7px] before:flex-none before:rounded-full before:content-[''] ${GOV_TONE[s.governance_state] || 'before:bg-sy-faint text-sy-muted'}`}>
                      {d6GovernanceLabel(t, s.governance_state)}
                    </span>
                  </td>
                  <td className="py-2 text-xs text-sy-muted">{s.blocked_reason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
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
