import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getBankStats } from '@/api/itemBanks';
import { translateError } from '@/lib/http';
import { glossaryLabel } from '@/i18n/enumLabel';

function CountList({ title, counts, label, testId }) {
  const { t } = useTranslation('admin');
  const entries = Object.entries(counts || {}).sort(([, a], [, b]) => b - a);
  return (
    <div className="space-y-2" data-testid={testId}>
      <p className="text-xs text-[var(--text-faint)]">{title}</p>
      {entries.length === 0 ? (
        <p className="text-sm text-[var(--text-mute2)]">{t('w3Feed.bankStats.none')}</p>
      ) : (
        <ul className="space-y-1">
          {entries.map(([key, n]) => (
            <li key={key} className="flex justify-between gap-3 text-sm">
              <span className="text-[var(--text-secondary)]">{label(key)}</span>
              <span className="font-mono text-[var(--text-primary)]">{n}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Aggregate counts for the selected bank (GET /item-banks/{id}/stats, admin only). */
export default function BankStatsPanel({ bankId }) {
  const { t } = useTranslation(['admin', 'glossary']);
  // Result tagged with the bank it belongs to, so switching banks shows
  // "loading" without resetting state inside the effect.
  const [result, setResult] = useState({ bankId: null, stats: null, error: '' });

  useEffect(() => {
    if (!bankId) return undefined;
    let cancelled = false;
    getBankStats(bankId)
      .then((data) => { if (!cancelled) setResult({ bankId, stats: data, error: '' }); })
      .catch((err) => {
        if (!cancelled) setResult({ bankId, stats: null, error: translateError(err) || t('w3Feed.bankStats.loadError') });
      });
    return () => { cancelled = true; };
  }, [bankId, t]);

  const current = result.bankId === bankId;
  const stats = current ? result.stats : null;
  const error = current ? result.error : '';

  return (
    <section className="glass-card p-5 space-y-4" data-testid="bank-stats">
      <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t('w3Feed.bankStats.heading')}</h2>
      {!stats && !error && <p className="text-sm text-[var(--text-faint)]">{t('w3Feed.bankStats.loading')}</p>}
      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      {stats && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <CountList
            testId="bank-stats-domain"
            title={t('w3Feed.bankStats.byDomain')}
            counts={stats.by_domain}
            label={(k) => glossaryLabel(t, 'domain', k)}
          />
          <CountList
            testId="bank-stats-method"
            title={t('w3Feed.bankStats.byMethod')}
            counts={stats.by_method}
            label={(k) => glossaryLabel(t, 'method', k)}
          />
          <CountList
            testId="bank-stats-state"
            title={t('w3Feed.bankStats.byState')}
            counts={stats.by_governance_state}
            label={(k) => glossaryLabel(t, 'governance', k)}
          />
          <div className="space-y-2">
            <p className="text-xs text-[var(--text-faint)]">{t('w3Feed.bankStats.difFlagged')}</p>
            <p className="text-2xl font-bold text-amber-400" data-testid="bank-stats-dif">{stats.dif_flagged_count ?? 0}</p>
            <p className="text-[11px] text-[var(--text-faint)]">{t('w3Feed.bankStats.difHint')}</p>
          </div>
        </div>
      )}
    </section>
  );
}
