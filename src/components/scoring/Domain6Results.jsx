import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/utils/formatDate';
import {
  caiBandLabel, confidenceLabel, d6GovernanceLabel, d6IndexLabel, fmtNum,
} from './scoringLabels';

const GOV_TONE = {
  VISIBLE: 'text-emerald-400 border-emerald-400/30',
  DEGRADED: 'text-amber-400 border-amber-400/30',
  BLOCKED: 'text-rose-400 border-rose-400/30',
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
        <p className="text-sm text-[var(--text-faint)]">{t('w3Scoring.d6.noScores')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-[var(--text-faint)] border-b border-[var(--divider)]">
                <th className="text-start py-2 pe-3">{t('w3Scoring.d6.index')}</th>
                <th className="text-end py-2 pe-3">{t('w3Scoring.d6.value')}</th>
                <th className="text-start py-2 pe-3">{t('w3Scoring.d6.governance')}</th>
                <th className="text-start py-2">{t('w3Scoring.d6.blockedReason')}</th>
              </tr>
            </thead>
            <tbody>
              {scores.map((s) => (
                <tr key={s.id || s.index_code} className="border-b border-[var(--divider)]">
                  <td className="py-2 pe-3 text-[var(--text-primary)]">
                    <bdi className="font-mono text-xs text-[var(--text-faint)] me-2">{s.index_code}</bdi>
                    {d6IndexLabel(t, s.index_code)}
                  </td>
                  <td className="py-2 pe-3 text-end font-mono">
                    {s.governance_state === 'BLOCKED' ? '—' : fmtNum(s.score_value, 1)}
                  </td>
                  <td className="py-2 pe-3">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${GOV_TONE[s.governance_state] || 'text-[var(--text-muted)] border-[var(--divider)]'}`}>
                      {d6GovernanceLabel(t, s.governance_state)}
                    </span>
                  </td>
                  <td className="py-2 text-xs text-[var(--text-faint)]">{s.blocked_reason || '—'}</td>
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
      <dt className="text-[10px] uppercase tracking-[0.15em] text-[var(--text-faint)]">{label}</dt>
      <dd className="mt-1 text-[var(--text-primary)]">{children}</dd>
    </div>
  );
}
