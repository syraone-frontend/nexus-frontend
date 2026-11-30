/**
 * Lifecycle actions for one blueprint: state transitions (POST /transition),
 * new version (POST /version) and Arabic fill-in (POST /translate).
 * Every write asks for confirmation through the shared confirm dialog.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { translateError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import { confirmDialog } from '@/store/confirmStore';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { GateReportPanel } from '@/pages/Admin/Blueprints/GateReportPanel';
import {
  transitionBlueprint,
  createBlueprintVersion,
  translateBlueprint,
} from '@/api/blueprints';
import {
  availableTransitions,
  hasRole,
  REASON_REQUIRED,
  DESTRUCTIVE_TARGETS,
  LIFECYCLE_ROLES,
  TRANSLATE_ROLES,
} from './lifecycle';

const TARGET_KEYS = {
  draft: { action: 'w3Bp.lifecycle.target.draft', confirm: 'w3Bp.lifecycle.confirm.draft' },
  under_review: { action: 'w3Bp.lifecycle.target.underReview', confirm: 'w3Bp.lifecycle.confirm.underReview' },
  approved: { action: 'w3Bp.lifecycle.target.approved', confirm: 'w3Bp.lifecycle.confirm.approved' },
  validated: { action: 'w3Bp.lifecycle.target.validated', confirm: 'w3Bp.lifecycle.confirm.validated' },
  deprecated: { action: 'w3Bp.lifecycle.target.deprecated', confirm: 'w3Bp.lifecycle.confirm.deprecated' },
  archived: { action: 'w3Bp.lifecycle.target.archived', confirm: 'w3Bp.lifecycle.confirm.archived' },
};

const TRANSLATION_STATUS_KEYS = {
  pending: 'w3Bp.translate.status.pending',
  running: 'w3Bp.translate.status.running',
  done: 'w3Bp.translate.status.done',
  partial: 'w3Bp.translate.status.partial',
  failed: 'w3Bp.translate.status.failed',
};

const CHANGE_TYPES = [
  { value: 'minor', key: 'w3Bp.version.changeType.minor' },
  { value: 'major', key: 'w3Bp.version.changeType.major' },
  { value: 'patch', key: 'w3Bp.version.changeType.patch' },
];

/** Gate report carried by a 422 GATE_BLOCKED, or null. */
function gateReportOf(err) {
  // eslint-disable-next-line no-restricted-syntax -- structured gate payload; only passed to GateReportPanel
  const detail = err?.response?.data?.detail;
  return detail && typeof detail === 'object' && detail.gate_report ? detail.gate_report : null;
}

const inputCls =
  'w-full min-h-[44px] rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3 py-2 text-sm text-sy-text placeholder:text-sy-faint focus:outline-none focus:border-sy-text';

export default function BlueprintLifecyclePanel({ blueprint, role, onChanged }) {
  const { t } = useTranslation('admin');
  const navigate = useNavigate();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [gateReport, setGateReport] = useState(null);
  const [changeType, setChangeType] = useState('minor');
  const [changeSummary, setChangeSummary] = useState('');

  const canLifecycle = hasRole(role, LIFECYCLE_ROLES);
  const canTranslate = hasRole(role, TRANSLATE_ROLES);
  if (!canLifecycle && !canTranslate) return null;

  const title = blueprint.role_title || blueprint.blueprint_code;
  const targets = canLifecycle ? availableTransitions(blueprint.approval_status, role) : [];

  const runTransition = async (target) => {
    setError(null);
    setGateReport(null);
    if (REASON_REQUIRED.has(target) && !reason.trim()) {
      setError(t('w3Bp.lifecycle.reasonRequired'));
      return;
    }
    const keys = TARGET_KEYS[target];
    const ok = await confirmDialog(t(keys.confirm, { title }), {
      destructive: DESTRUCTIVE_TARGETS.has(target),
      confirmLabel: t(keys.action),
    });
    if (!ok) return;
    setBusy(`transition:${target}`);
    try {
      const updated = await transitionBlueprint(blueprint.id, target, reason);
      setReason('');
      toast.success(t('w3Bp.lifecycle.success'));
      onChanged?.(updated);
    } catch (err) {
      setGateReport(gateReportOf(err));
      setError(translateError(err));
    } finally {
      setBusy(null);
    }
  };

  const runVersion = async () => {
    setError(null);
    setGateReport(null);
    const ok = await confirmDialog(t('w3Bp.version.confirm', { title }), {
      confirmLabel: t('w3Bp.version.create'),
    });
    if (!ok) return;
    setBusy('version');
    try {
      const created = await createBlueprintVersion(blueprint.id, { changeType, changeSummary });
      toast.success(t('w3Bp.version.success', { version: created?.blueprint_version ?? '' }));
      setChangeSummary('');
      if (created?.id) navigate(`/admin/blueprints/${created.id}`);
    } catch (err) {
      setError(translateError(err));
    } finally {
      setBusy(null);
    }
  };

  const runTranslate = async () => {
    setError(null);
    setGateReport(null);
    const ok = await confirmDialog(t('w3Bp.translate.confirm', { title }), {
      confirmLabel: t('w3Bp.translate.run'),
    });
    if (!ok) return;
    setBusy('translate');
    try {
      const res = await translateBlueprint(blueprint.id);
      // translated = {blueprint_fields, dimensions, excluded} counts.
      const tr = res?.translated || {};
      const count = (Number(tr.blueprint_fields) || 0) + (Number(tr.dimensions) || 0) + (Number(tr.excluded) || 0);
      const left = Number(res?.left_untranslated) || 0;
      if (left > 0) toast.warning(t('w3Bp.translate.partial', { count, left }));
      else toast.success(t('w3Bp.translate.success', { count }));
      onChanged?.({ ...blueprint, translation_status: res?.translation_status ?? blueprint.translation_status });
    } catch (err) {
      const status = err?.response?.status;
      const base = translateError(err);
      // 503: whatever did translate is saved; a retry only sends what is left.
      // 409: the blueprint was edited mid-run; its new text is queued in the background.
      if (status === 503) setError(`${base} ${t('w3Bp.translate.retryHint')}`);
      else if (status === 409) setError(t('w3Bp.translate.conflict'));
      else setError(base);
    } finally {
      setBusy(null);
    }
  };

  const statusKey = TRANSLATION_STATUS_KEYS[blueprint.translation_status];

  return (
    <Card className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] ring-0" data-testid="w3bp-lifecycle">
      <CardContent className="py-4 px-5 space-y-5">
        <h2 className="text-[15px] font-semibold tracking-[-0.005em] text-sy-text">{t('w3Bp.lifecycle.heading')}</h2>

        {canLifecycle && (
          <section className="space-y-3" aria-labelledby="w3bp-transition-heading">
            <h3 id="w3bp-transition-heading" className="text-sm font-medium text-sy-text">
              {t('w3Bp.lifecycle.transitionHeading')}
            </h3>
            {targets.length === 0 ? (
              <p className="text-sm text-sy-muted">{t('w3Bp.lifecycle.noTransitions')}</p>
            ) : (
              <>
                <label className="block text-xs rtl:text-[13px] text-sy-muted" htmlFor="w3bp-reason">
                  {t('w3Bp.lifecycle.reasonLabel')}
                </label>
                <textarea
                  id="w3bp-reason"
                  className={inputCls}
                  rows={2}
                  value={reason}
                  maxLength={2000}
                  placeholder={t('w3Bp.lifecycle.reasonPlaceholder')}
                  onChange={(e) => setReason(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  {targets.map((target) => (
                    <Button
                      key={target}
                      size="sm"
                      variant={DESTRUCTIVE_TARGETS.has(target) ? 'destructive' : 'outline'}
                      disabled={busy !== null}
                      onClick={() => runTransition(target)}
                    >
                      {t(TARGET_KEYS[target].action)}
                    </Button>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {canLifecycle && (
          <section className="space-y-3 border-t border-sy-line pt-4" aria-labelledby="w3bp-version-heading">
            <h3 id="w3bp-version-heading" className="text-sm font-medium text-sy-text">
              {t('w3Bp.version.heading')}
            </h3>
            <p className="text-xs rtl:text-[13px] text-sy-muted">{t('w3Bp.version.help')}</p>
            <div className="grid gap-2 sm:grid-cols-[10rem_1fr]">
              <div>
                <label className="block text-xs rtl:text-[13px] text-sy-muted mb-1" htmlFor="w3bp-change-type">
                  {t('w3Bp.version.changeTypeLabel')}
                </label>
                <select
                  id="w3bp-change-type"
                  className={inputCls}
                  value={changeType}
                  onChange={(e) => setChangeType(e.target.value)}
                >
                  {CHANGE_TYPES.map((c) => (
                    <option key={c.value} value={c.value}>{t(c.key)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs rtl:text-[13px] text-sy-muted mb-1" htmlFor="w3bp-change-summary">
                  {t('w3Bp.version.summaryLabel')}
                </label>
                <input
                  id="w3bp-change-summary"
                  className={inputCls}
                  value={changeSummary}
                  maxLength={500}
                  placeholder={t('w3Bp.version.summaryPlaceholder')}
                  onChange={(e) => setChangeSummary(e.target.value)}
                />
              </div>
            </div>
            <Button size="sm" variant="outline" disabled={busy !== null} onClick={runVersion}>
              {t('w3Bp.version.create')}
            </Button>
          </section>
        )}

        {canTranslate && (
          <section className="space-y-2 border-t border-sy-line pt-4" aria-labelledby="w3bp-translate-heading">
            <h3 id="w3bp-translate-heading" className="text-sm font-medium text-sy-text">
              {t('w3Bp.translate.heading')}
            </h3>
            <p className="text-xs rtl:text-[13px] text-sy-muted">{t('w3Bp.translate.help')}</p>
            {statusKey && (
              <p className="text-xs rtl:text-[13px] text-sy-muted">
                {t('w3Bp.translate.statusLabel')} <strong className="text-sy-text">{t(statusKey)}</strong>
              </p>
            )}
            <Button size="sm" variant="outline" disabled={busy !== null} onClick={runTranslate}>
              {busy === 'translate' ? t('w3Bp.translate.running') : t('w3Bp.translate.run')}
            </Button>
          </section>
        )}

        {error && (
          <div role="alert" className="rounded-[14px] border border-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)] bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] px-3 py-2 text-sm text-sy-bad">
            {error}
          </div>
        )}
        {gateReport && <GateReportPanel report={gateReport} loading={false} error={null} />}
      </CardContent>
    </Card>
  );
}
