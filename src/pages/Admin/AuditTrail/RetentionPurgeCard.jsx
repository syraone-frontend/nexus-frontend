import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import { confirmDialog } from '@/store/confirmStore';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getV1Config, purgeExpiredData, purgeRows } from '@/api/adminActions';
import { nsLabel } from '@/i18n/enumLabel';
import * as sy from '../common/syStyles';

/** Defaults the backend RetentionPolicy uses, shown if /admin/v1-config fails. */
const DEFAULT_RETENTION = { data_months: 24, audit_months: 36 };

/**
 * PRD 9.6 retention purge (POST /admin/retention/purge, admin only).
 *
 * The API has no dry run, so the card states the policy it enforces instead of
 * a preview. Running it is gated twice: the admin types a phrase to enable the
 * button, then confirms in the app's destructive dialog. Deletions are
 * permanent.
 */
export default function RetentionPurgeCard({ onPurged }) {
  const { t } = useTranslation('admin');
  const [retention, setRetention] = useState(DEFAULT_RETENTION);
  const [phrase, setPhrase] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    getV1Config()
      .then((cfg) => { if (alive && cfg?.retention) setRetention({ ...DEFAULT_RETENTION, ...cfg.retention }); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const required = t('w3Analytics.purge.phrase');
  const armed = phrase.trim().toLowerCase() === required.toLowerCase();

  async function runPurge() {
    if (!armed) return;
    const ok = await confirmDialog(
      t('w3Analytics.purge.confirm', { dataMonths: retention.data_months, auditMonths: retention.audit_months }),
      { destructive: true, confirmLabel: t('w3Analytics.purge.run') },
    );
    if (!ok) return;
    setRunning(true);
    setError('');
    setResult(null);
    try {
      const data = await purgeExpiredData();
      setResult(data);
      setPhrase('');
      toast.success(t('w3Analytics.purge.done'));
      onPurged?.();
    } catch (err) {
      setError(translateError(err) || t('w3Analytics.purge.failed'));
    } finally {
      setRunning(false);
    }
  }

  const rows = purgeRows(result);
  const totalDeleted = rows.reduce((s, [, n]) => s + n, 0);

  return (
    <Card className={`${sy.CARD} border-[color:color-mix(in_srgb,var(--sy-tomato)_35%,transparent)]`}>
      <CardContent className="p-5 space-y-4">
        <div>
          <h2 className={sy.CARD_TITLE}>{t('w3Analytics.purge.heading')}</h2>
          <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)] mt-1">{t('w3Analytics.purge.subtitle')}</p>
        </div>

        <div className="rounded-[16px] bg-[var(--sy-well)] p-4 text-xs rtl:text-[13px] space-y-1.5">
          <p className="font-semibold text-[var(--sy-muted)]">{t('w3Analytics.purge.willDelete')}</p>
          <ul className="list-disc ps-5 space-y-1 text-[var(--sy-text)]">
            <li>{t('w3Analytics.purge.scopeSessions', { months: retention.data_months })}</li>
            <li>{t('w3Analytics.purge.scopeAudit', { months: retention.audit_months })}</li>
          </ul>
          <p className={sy.TEXT_WARN}>{t('w3Analytics.purge.noPreview')}</p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="space-y-1.5 flex-1 min-w-0">
            <label htmlFor="w3-purge-phrase" className={sy.LABEL}>
              {t('w3Analytics.purge.typeToConfirm', { phrase: required })}
            </label>
            <Input
              id="w3-purge-phrase"
              value={phrase}
              autoComplete="off"
              disabled={running}
              onChange={(e) => setPhrase(e.target.value)}
              className={sy.INPUT_UI}
            />
          </div>
          <Button
            type="button"
            variant="destructive"
            className={sy.BTN_DANGER}
            disabled={!armed || running}
            onClick={runPurge}
          >
            {running ? t('w3Analytics.purge.running') : t('w3Analytics.purge.run')}
          </Button>
        </div>

        {error && (
          <p role="alert" className={sy.BANNER_ERR}>{error}</p>
        )}

        {result && (
          <div className="space-y-2" data-testid="purge-result">
            <p className="text-sm text-[var(--sy-text)]">
              {t('w3Analytics.purge.resultTotal', { total: totalDeleted })}
            </p>
            {rows.length > 0 && (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs rtl:text-[13px]">
                {rows.map(([table, n]) => (
                  <li key={table} className="flex justify-between gap-3 border-b border-[color:var(--sy-line)] py-1.5">
                    <span className="text-[var(--sy-muted)] truncate" title={table}>{nsLabel(t, 'admin', 'w3Analytics.purge.tables', table)}</span>
                    <span className="font-mono tabular-nums text-[var(--sy-text)]">{n}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
