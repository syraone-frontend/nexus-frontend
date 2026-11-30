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
    <Card className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] ring-0" data-testid="w3bp-outcome">
      <CardContent className="py-4 px-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold tracking-[-0.005em] text-sy-text">{t('w3Bp.outcome.heading')}</h2>
          <Button size="sm" variant="outline" disabled={busy} onClick={run}>
            {busy ? t('w3Bp.outcome.running') : t('w3Bp.outcome.run')}
          </Button>
        </div>
        <p className="text-xs rtl:text-[13px] text-sy-muted">{t('w3Bp.outcome.help')}</p>

        {error && (
          <div role="alert" className="rounded-[14px] border border-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)] bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] px-3 py-2 text-sm text-sy-bad">
            {error}
          </div>
        )}

        {result?.status === 'insufficient_data' && (
          <div className="rounded-[14px] border border-[color-mix(in_srgb,var(--sy-butter)_45%,transparent)] bg-[color-mix(in_srgb,var(--sy-butter)_16%,transparent)] px-3 py-2 text-sm text-[var(--sy-butter-ink)]">
            <p>{t('w3Bp.outcome.insufficient', { current: result.current_records, required: result.required_records })}</p>
            {result.missing_scoring_runs > 0 && (
              <p className="text-xs rtl:text-[13px] mt-1">{t('w3Bp.outcome.missingRuns', { count: result.missing_scoring_runs })}</p>
            )}
          </div>
        )}

        {result?.status === 'ok' && (
          <div className="space-y-2">
            <p className="text-xs rtl:text-[13px] text-sy-muted">
              {t('w3Bp.outcome.summary', { n: result.sample_size, r2: fmt(result.r_squared) })}
            </p>
            <table className="w-full text-[13px] rtl:text-[14px]">
              <thead>
                <tr className="text-sy-muted">
                  <th className="pt-1 pb-2 text-start text-xs rtl:text-[13px] font-semibold">{t('w3Bp.outcome.dimension')}</th>
                  <th className="pt-1 pb-2 text-end text-xs rtl:text-[13px] font-semibold">{t('w3Bp.outcome.beta')}</th>
                  <th className="pt-1 pb-2 text-end text-xs rtl:text-[13px] font-semibold">{t('w3Bp.outcome.pValue')}</th>
                </tr>
              </thead>
              <tbody>
                {dims.map(([id, c]) => (
                  <tr key={id} className="border-t border-sy-line">
                    <td className="py-1 text-sy-muted">{dimName(id)}</td>
                    <td className="py-1.5 text-end tabular-nums text-sy-text" dir="ltr">{fmt(c?.beta)}</td>
                    <td className="py-1.5 text-end tabular-nums text-sy-muted" dir="ltr">{fmt(c?.p_value)}</td>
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
