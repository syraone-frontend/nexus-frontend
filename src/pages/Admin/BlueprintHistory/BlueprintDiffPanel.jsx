/**
 * Version diff: GET /blueprints/{prior}/diff/{current}, compared client-side.
 * Shown only when the blueprint has a prior version. An assessor who does not
 * own the prior version gets a 404 from the backend; that reads as
 * "not available" rather than as an error.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateError } from '@/lib/http';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { nsLabel } from '@/i18n/enumLabel';
import { diffBlueprints } from '@/api/blueprints';
import { DIMENSIONS } from '@/pages/Admin/BlueprintEditor/dimensions';
import { computeBlueprintDiff, isEmptyDiff, hasRole, QUALITY_ROLES } from './lifecycle';

const FIELD_KEYS = {
  role_title: 'w3Bp.diff.field.roleTitle',
  role_level: 'w3Bp.diff.field.roleLevel',
  job_family: 'w3Bp.diff.field.jobFamily',
  blueprint_version: 'w3Bp.diff.field.version',
  approval_status: 'w3Bp.diff.field.status',
  change_type: 'w3Bp.diff.field.changeType',
  change_summary: 'w3Bp.diff.field.changeSummary',
  critical_outcomes: 'w3Bp.diff.field.criticalOutcomes',
  evidence_sources: 'w3Bp.diff.field.evidenceSources',
  weight: 'w3Bp.diff.field.weight',
  required: 'w3Bp.diff.field.required',
  target_level: 'w3Bp.diff.field.targetLevel',
  excluded: 'w3Bp.diff.field.excluded',
};

const DIM_NAME_KEYS = Object.fromEntries(DIMENSIONS.map((d) => [d.id, d.nameKey]));

function makeValueText(t) {
  return (field, v) => {
    if (v === null || v === undefined || v === '') return '—';
    if (typeof v === 'boolean') return v ? t('w3Bp.diff.yes') : t('w3Bp.diff.no');
    if (field === 'approval_status') return nsLabel(t, 'admin', 'blueprintHistory.state', v);
    if (field === 'role_level') return nsLabel(t, 'admin', 'contextForm.jobLevel', v);
    if (field === 'job_family') return nsLabel(t, 'admin', 'contextForm.jobFamily', v);
    if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toFixed(2);
    return String(v);
  };
}

export default function BlueprintDiffPanel({ blueprint, role }) {
  const { t } = useTranslation(['admin', 'glossary']);
  const valueText = makeValueText(t);
  const [diff, setDiff] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [unavailable, setUnavailable] = useState(false);

  const priorId = blueprint?.prior_version_id;
  if (!priorId || !hasRole(role, QUALITY_ROLES)) return null;

  const dimName = (id) => {
    const k = DIM_NAME_KEYS[id];
    return k ? `${t(`glossary:dimension.name.${k}`)} (${id})` : id;
  };

  const load = async () => {
    setLoading(true);
    setError(null);
    setUnavailable(false);
    try {
      const { a, b } = await diffBlueprints(priorId, blueprint.id);
      setDiff({ prior: a, result: computeBlueprintDiff(a, b) });
    } catch (err) {
      if (err?.response?.status === 404) setUnavailable(true);
      else setError(translateError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] ring-0" data-testid="w3bp-diff">
      <CardContent className="py-4 px-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold tracking-[-0.005em] text-sy-text">{t('w3Bp.diff.heading')}</h2>
          <Button size="sm" variant="outline" disabled={loading} onClick={load}>
            {loading ? t('w3Bp.diff.loading') : t('w3Bp.diff.compare')}
          </Button>
        </div>
        {diff?.prior && (
          <p className="text-xs rtl:text-[13px] text-sy-muted">
            {t('w3Bp.diff.against', { version: diff.prior.blueprint_version, code: diff.prior.blueprint_code })}
          </p>
        )}

        {unavailable && <p className="text-sm text-sy-muted">{t('w3Bp.diff.unavailable')}</p>}
        {error && (
          <div role="alert" className="rounded-[14px] border border-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)] bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] px-3 py-2 text-sm text-sy-bad">
            {error}
          </div>
        )}

        {diff && isEmptyDiff(diff.result) && (
          <p className="text-sm text-sy-muted">{t('w3Bp.diff.noChanges')}</p>
        )}

        {diff && !isEmptyDiff(diff.result) && (
          <div className="space-y-4 text-sm">
            {diff.result.fields.length > 0 && (
              <table className="w-full text-[13px] rtl:text-[14px]">
                <thead>
                  <tr className="text-sy-muted">
                    <th className="pt-1 pb-2 text-start text-xs rtl:text-[13px] font-semibold">{t('w3Bp.diff.fieldCol')}</th>
                    <th className="pt-1 pb-2 text-start text-xs rtl:text-[13px] font-semibold">{t('w3Bp.diff.before')}</th>
                    <th className="pt-1 pb-2 text-start text-xs rtl:text-[13px] font-semibold">{t('w3Bp.diff.after')}</th>
                  </tr>
                </thead>
                <tbody>
                  {diff.result.fields.map((f) => (
                    <tr key={f.field} className="border-t border-sy-line align-top">
                      <td className="py-1 pe-2 text-sy-muted">{t(FIELD_KEYS[f.field])}</td>
                      <td className="py-1 pe-2 text-sy-bad line-through decoration-[color-mix(in_srgb,var(--sy-bad)_40%,transparent)]">{valueText(f.field, f.before)}</td>
                      <td className="py-1 text-sy-good">{valueText(f.field, f.after)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {diff.result.lists.map((l) => (
              <div key={l.field} className="space-y-1">
                <h3 className="text-xs rtl:text-[13px] font-medium text-sy-text">{t(FIELD_KEYS[l.field])}</h3>
                <ul className="space-y-0.5 text-xs rtl:text-[13px]">
                  {l.added.map((x) => (
                    <li key={`+${x}`} className="text-sy-good">
                      <span aria-hidden="true">+ </span><span className="sr-only">{t('w3Bp.diff.added')}: </span>{x}
                    </li>
                  ))}
                  {l.removed.map((x) => (
                    <li key={`-${x}`} className="text-sy-bad">
                      <span aria-hidden="true">− </span><span className="sr-only">{t('w3Bp.diff.removed')}: </span>{x}
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {diff.result.dimensions.length > 0 && (
              <div className="space-y-1">
                <h3 className="text-xs rtl:text-[13px] font-medium text-sy-text">{t('w3Bp.diff.dimensionsHeading')}</h3>
                <ul className="space-y-1 text-xs rtl:text-[13px]">
                  {diff.result.dimensions.map((d) => (
                    <li key={d.dimension_id} className="border-t border-sy-line pt-1">
                      <span className="text-sy-text">{dimName(d.dimension_id)}</span>{' '}
                      {d.kind === 'added' && <span className="text-sy-good">{t('w3Bp.diff.added')}</span>}
                      {d.kind === 'removed' && <span className="text-sy-bad">{t('w3Bp.diff.removed')}</span>}
                      {d.kind === 'changed' && (
                        <ul className="ps-3 text-sy-muted">
                          {d.changes.map((c) => (
                            <li key={c.field}>
                              {t(FIELD_KEYS[c.field])}:{' '}
                              <span className="text-sy-bad">{valueText(c.field, c.before)}</span>
                              {' '}<span aria-hidden="true" className="inline-block rtl:rotate-180">→</span>{' '}
                              <span className="text-sy-good">{valueText(c.field, c.after)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
