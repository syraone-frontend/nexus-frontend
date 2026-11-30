/**
 * Blueprint quality (BQ) panel: GET /quality-score.
 * BQ rates the blueprint itself (evidence, clarity, SME agreement, weights,
 * specificity), not any candidate. Loaded on demand because the backend
 * persists the recomputed score on every call.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateError } from '@/lib/http';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { getBlueprintQuality } from '@/api/blueprints';
import { hasRole, QUALITY_ROLES } from './lifecycle';

const COMPONENT_ROWS = [
  { k: 'E_evidence', labelKey: 'blueprint.editor.bq.evidenceCompleteness', weight: 0.3 },
  { k: 'C_clarity', labelKey: 'blueprint.editor.bq.constructClarity', weight: 0.25 },
  { k: 'S_sme_agreement', labelKey: 'blueprint.editor.bq.smeAgreement', weight: 0.2 },
  { k: 'W_weight_justification', labelKey: 'blueprint.editor.bq.weightJustification', weight: 0.15 },
  { k: 'R_role_specificity', labelKey: 'blueprint.editor.bq.roleSpecificity', weight: 0.1 },
];

const GATE_STATUS = {
  blocked: { key: 'w3Bp.quality.gate.blocked', dot: 'bg-sy-tomato' },
  advisory_only: { key: 'w3Bp.quality.gate.advisoryOnly', dot: 'bg-sy-butter' },
  selection_ready: { key: 'w3Bp.quality.gate.selectionReady', dot: 'bg-sy-pine' },
};

const fmt = (v, digits) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(digits) : '—');

export default function BlueprintQualityPanel({ blueprintId, role }) {
  const { t } = useTranslation('admin');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!hasRole(role, QUALITY_ROLES)) return null;

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getBlueprintQuality(blueprintId));
    } catch (err) {
      setError(translateError(err));
    } finally {
      setLoading(false);
    }
  };

  const gate = data ? GATE_STATUS[data.gate_status] : null;

  return (
    <Card className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] ring-0" data-testid="w3bp-quality">
      <CardContent className="py-4 px-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold tracking-[-0.005em] text-sy-text">{t('w3Bp.quality.heading')}</h2>
          <Button size="sm" variant="outline" disabled={loading} onClick={load}>
            {loading ? t('w3Bp.quality.loading') : data ? t('w3Bp.quality.refresh') : t('w3Bp.quality.load')}
          </Button>
        </div>
        <p className="text-xs rtl:text-[13px] text-sy-muted">{t('w3Bp.quality.help')}</p>

        {error && (
          <div role="alert" className="rounded-[14px] border border-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)] bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] px-3 py-2 text-sm text-sy-bad">
            {error}
          </div>
        )}

        {data && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-sy-muted">{t('w3Bp.quality.bqLabel')}</span>
              <strong className="text-2xl font-semibold tracking-[-0.03em] tabular-nums text-sy-text" dir="ltr">{fmt(data.bq_score, 3)}</strong>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sy-well px-2.5 py-1 text-xs rtl:text-[13px] font-semibold text-sy-text">
                <span aria-hidden="true" className={`size-[7px] shrink-0 rounded-full ${gate?.dot || 'bg-sy-faint'}`} />
                {gate ? t(gate.key) : data.gate_status}
              </span>
            </div>
            <table className="w-full text-[13px] rtl:text-[14px]">
              <thead>
                <tr className="text-sy-muted">
                  <th className="pt-1 pb-2 text-start text-xs rtl:text-[13px] font-semibold">{t('w3Bp.quality.component')}</th>
                  <th className="pt-1 pb-2 text-end text-xs rtl:text-[13px] font-semibold">{t('w3Bp.quality.value')}</th>
                  <th className="pt-1 pb-2 text-end text-xs rtl:text-[13px] font-semibold">{t('w3Bp.quality.weight')}</th>
                </tr>
              </thead>
              <tbody>
                {COMPONENT_ROWS.map((r) => (
                  <tr key={r.k} className="border-t border-sy-line">
                    <td className="py-1 text-sy-muted">{t(r.labelKey)}</td>
                    <td className="py-1.5 text-end tabular-nums text-sy-text" dir="ltr">{fmt(data.components?.[r.k], 2)}</td>
                    <td className="py-1.5 text-end tabular-nums text-sy-muted" dir="ltr">×{r.weight}</td>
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
