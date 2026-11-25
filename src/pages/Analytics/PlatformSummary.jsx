import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateError } from '@/lib/http';
import { getDashboardSummary } from '@/api/adminActions';
import { glossaryLabel } from '@/i18n/enumLabel';

/** Count tiles, in display order. Scoring runs stay split by outcome. */
const COUNT_KEYS = [
  'users',
  'item_banks',
  'items',
  'blueprints',
  'reports',
  'completed_scoring_runs',
  'failed_scoring_runs',
  'role_fit_runs',
];

const COUNT_LABEL_KEYS = {
  users: 'users',
  item_banks: 'itemBanks',
  items: 'items',
  blueprints: 'blueprints',
  reports: 'reports',
  completed_scoring_runs: 'completedScoringRuns',
  failed_scoring_runs: 'failedScoringRuns',
  role_fit_runs: 'roleFitRuns',
};

/**
 * Platform totals from GET /analytics/dashboard-summary (admin + analytics).
 * Aggregate counts only — no per-person data and no composite score.
 */
export default function PlatformSummary() {
  const { t } = useTranslation(['admin', 'glossary']);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    getDashboardSummary()
      .then((data) => { if (alive) setSummary(data); })
      .catch((err) => { if (alive) setError(translateError(err) || t('w3Analytics.summary.loadFailed')); });
    return () => { alive = false; };
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  const counts = summary?.counts || {};
  const statusEntries = Object.entries(summary?.blueprint_status || {})
    .filter(([, n]) => Number(n) > 0)
    .sort((a, b) => b[1] - a[1]);

  return (
    <section className="glass-card p-6 space-y-5" aria-labelledby="w3-platform-summary">
      <div>
        <h3 id="w3-platform-summary" className="text-sm font-semibold text-[var(--text-primary)]">
          {t('w3Analytics.summary.heading')}
        </h3>
        <p className="text-xs text-[var(--text-faint)] mt-1">{t('w3Analytics.summary.subtitle')}</p>
      </div>

      {error ? (
        <p role="alert" className="text-sm text-rose-400">{error}</p>
      ) : !summary ? (
        <p className="text-sm text-[var(--text-faint)]">{t('w3Analytics.summary.loading')}</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {COUNT_KEYS.map((key) => (
              <div key={key} className="rounded-lg border border-[var(--divider)] p-3 min-w-0">
                <dt className="text-[11px] uppercase tracking-wider text-[var(--text-faint)] truncate">
                  {t(`w3Analytics.summary.counts.${COUNT_LABEL_KEYS[key]}`)}
                </dt>
                <dd
                  className={`mt-1 text-xl font-semibold tabular-nums ${key === 'failed_scoring_runs' && counts[key] > 0 ? 'text-rose-400' : 'text-[var(--text-primary)]'}`}
                  data-testid={`summary-${key}`}
                >
                  {Number(counts[key] ?? 0).toLocaleString()}
                </dd>
              </div>
            ))}
          </dl>

          <div>
            <h4 className="text-xs font-semibold text-[var(--text-muted)] mb-2">
              {t('w3Analytics.summary.blueprintStatus')}
            </h4>
            {statusEntries.length === 0 ? (
              <p className="text-xs text-[var(--text-faint)]">{t('w3Analytics.summary.noBlueprints')}</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {statusEntries.map(([status, n]) => (
                  <li
                    key={status}
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--divider)] px-3 py-1 text-xs"
                  >
                    <span className="text-[var(--text-muted)]">{glossaryLabel(t, 'blueprintStatus', status)}</span>
                    <span className="font-mono tabular-nums text-[var(--text-primary)]">{n}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
