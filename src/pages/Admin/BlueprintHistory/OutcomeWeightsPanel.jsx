/**
 * Outcome-linkage weights: POST /blueprints/{id}/recompute-outcome-weights.
 * Admin/governance only. Shows per-dimension regression coefficients (an
 * aggregate over many hires, never one person's data), or how many matched
 * outcome records are still needed before the regression can run.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateError } from '@/lib/http';
import { confirmDialog } from '@/store/confirmStore';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { recomputeOutcomeWeights } from '@/api/blueprints';
import { DIMENSIONS } from '@/pages/Admin/BlueprintEditor/dimensions';
import { hasRole, OUTCOME_WEIGHT_ROLES } from './lifecycle';

const DIM_NAME_KEYS = Object.fromEntries(DIMENSIONS.map((d) => [d.id, d.nameKey]));
const fmt = (v, digits = 3) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(digits) : '—');

export default function OutcomeWeightsPanel({ blueprintId, role }) {
  const { t } = useTranslation(['admin', 'glossary']);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (!hasRole(role, OUTCOME_WEIGHT_ROLES)) return null;

  const dimName = (id) => {
    const k = DIM_NAME_KEYS[id];
    return k ? t(`glossary:dimension.name.${k}`) : id;
  };

  const run = async () => {
    const ok = await confirmDialog(t('w3Bp.outcome.confirm'), { confirmLabel: t('w3Bp.outcome.run') });
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await recomputeOutcomeWeights(blueprintId));
    } catch (err) {
      setError(translateError(err));
    } finally {
      setBusy(false);
    }
  };

  const dims = result?.status === 'ok' ? Object.entries(result.coefficients?.dimensions || {}) : [];

  return (
    <Card className="bg-transparent border-[var(--divider)]" data-testid="w3bp-outcome">
      <CardContent className="py-4 px-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">{t('w3Bp.outcome.heading')}</h2>
          <Button size="sm" variant="outline" disabled={busy} onClick={run}>
            {busy ? t('w3Bp.outcome.running') : t('w3Bp.outcome.run')}
          </Button>
        </div>
        <p className="text-xs text-[var(--text-muted)]">{t('w3Bp.outcome.help')}</p>

        {error && (
          <div role="alert" className="rounded-md bg-rose-400/10 border border-rose-400/20 px-3 py-2 text-sm text-rose-400">
            {error}
          </div>
        )}

        {result?.status === 'insufficient_data' && (
          <div className="rounded-md bg-amber-400/10 border border-amber-400/20 px-3 py-2 text-sm text-amber-300">
            <p>{t('w3Bp.outcome.insufficient', { current: result.current_records, required: result.required_records })}</p>
            {result.missing_scoring_runs > 0 && (
              <p className="text-xs mt-1">{t('w3Bp.outcome.missingRuns', { count: result.missing_scoring_runs })}</p>
            )}
          </div>
        )}

        {result?.status === 'ok' && (
          <div className="space-y-2">
            <p className="text-xs text-[var(--text-muted)]">
              {t('w3Bp.outcome.summary', { n: result.sample_size, r2: fmt(result.r_squared) })}
            </p>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[var(--text-faint)]">
                  <th className="py-1 text-start font-normal">{t('w3Bp.outcome.dimension')}</th>
                  <th className="py-1 text-end font-normal">{t('w3Bp.outcome.beta')}</th>
                  <th className="py-1 text-end font-normal">{t('w3Bp.outcome.pValue')}</th>
                </tr>
              </thead>
              <tbody>
                {dims.map(([id, c]) => (
                  <tr key={id} className="border-t border-[var(--divider)]">
                    <td className="py-1 text-[var(--text-muted)]">{dimName(id)}</td>
                    <td className="py-1 text-end text-[var(--text-primary)]" dir="ltr">{fmt(c?.beta)}</td>
                    <td className="py-1 text-end text-[var(--text-faint)]" dir="ltr">{fmt(c?.p_value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
