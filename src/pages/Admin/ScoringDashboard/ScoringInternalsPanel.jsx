import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import useAuthStore from '@/store/authStore';
import { canScoring, getCalibrationMeta, reloadCalibration, rerunPipeline } from '@/api/scoring';
import { pipelineStageLabel, pipelineStatusLabel } from '@/components/scoring/scoringLabels';
import { translateError } from '@/lib/http';
import { confirmDialog } from '@/store/confirmStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import ScoringRunInspector from '@/components/scoring/ScoringRunInspector';
import * as sy from '../common/syStyles';

const INPUT_CLS = sy.INPUT_UI;

/**
 * Scoring internals on the admin Scoring dashboard: inspect a run by id,
 * re-run the Domain 6 + role-fit pipeline for a session, and reload the
 * IRT/GGUM calibration cache. Each card is gated by the backend's roles.
 */
export default function ScoringInternalsPanel({ defaultRunId = '' }) {
  const { t } = useTranslation('admin');
  const role = useAuthStore((s) => s.user?.role);

  return (
    <div className="space-y-6">
      {canScoring(role, 'viewRun') && <RunCard t={t} defaultRunId={defaultRunId} />}
      {canScoring(role, 'rerunPipeline') && <RerunCard t={t} />}
      {canScoring(role, 'reloadCalibration') && <CalibrationCard t={t} />}
    </div>
  );
}

function RunCard({ t, defaultRunId }) {
  const [input, setInput] = useState(defaultRunId);
  const [runId, setRunId] = useState('');
  return (
    <Card className={sy.CARD}>
      <CardHeader><CardTitle className={sy.CARD_TITLE}>{t('w3Scoring.run.heading')}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-0 max-w-md space-y-1.5">
            <Label htmlFor="w3-run-id" className={sy.LABEL}>{t('w3Scoring.run.idLabel')}</Label>
            <Input
              id="w3-run-id"
              value={input}
              placeholder={t('w3Scoring.run.idPlaceholder')}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && setRunId(input.trim())}
              className={INPUT_CLS}
            />
          </div>
          <Button onClick={() => setRunId(input.trim())} disabled={!input.trim()} className={sy.BTN_INK}>
            {t('w3Scoring.run.inspect')}
          </Button>
        </div>
        {runId && <ScoringRunInspector key={runId} runId={runId} />}
      </CardContent>
    </Card>
  );
}

function RerunCard({ t }) {
  const [sessionId, setSessionId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function handleRerun() {
    const sid = sessionId.trim();
    if (!sid) return;
    if (!(await confirmDialog(t('w3Scoring.rerun.confirm'), { confirmLabel: t('w3Scoring.rerun.button') }))) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      setResult(await rerunPipeline(sid));
    } catch (err) {
      setError(translateError(err));
    } finally {
      setBusy(false);
    }
  }

  const skipped = Array.isArray(result?.skipped_stages) ? result.skipped_stages : [];

  return (
    <Card className={sy.CARD}>
      <CardHeader><CardTitle className={sy.CARD_TITLE}>{t('w3Scoring.rerun.heading')}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)]">{t('w3Scoring.rerun.hint')}</p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-0 max-w-md space-y-1.5">
            <Label htmlFor="w3-rerun-session" className={sy.LABEL}>{t('w3Scoring.rerun.sessionLabel')}</Label>
            <Input
              id="w3-rerun-session"
              value={sessionId}
              placeholder={t('w3Scoring.rerun.sessionPlaceholder')}
              onChange={(e) => setSessionId(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <Button onClick={handleRerun} disabled={busy || !sessionId.trim()} className={sy.BTN_INK}>
            {busy ? t('w3Scoring.rerun.running') : t('w3Scoring.rerun.button')}
          </Button>
        </div>
        {error && <p role="alert" className={`text-sm ${sy.TEXT_ERR}`}>{error}</p>}
        {result && (
          <div role="status" className="rounded-[16px] bg-[var(--sy-well)] p-4 text-sm space-y-1">
            <p className={`font-semibold ${result.status === 'failed' ? sy.TEXT_ERR : result.status === 'partial' ? sy.TEXT_WARN : sy.TEXT_OK}`}>
              {t('w3Scoring.rerun.done', { status: pipelineStatusLabel(t, result.status) })}
            </p>
            <p className="text-[var(--sy-muted)]">
              {t('w3Scoring.rerun.domain6Run')}: <bdi className="font-mono text-xs rtl:text-[13px]">{result.domain6_run_id || t('w3Scoring.common.none')}</bdi>
            </p>
            <p className="text-[var(--sy-muted)]">
              {t('w3Scoring.rerun.roleFitRun')}: <bdi className="font-mono text-xs rtl:text-[13px]">{result.role_fit_run_id || t('w3Scoring.common.none')}</bdi>
            </p>
            {skipped.length > 0 && (
              <p className={sy.TEXT_WARN}>
                {t('w3Scoring.rerun.skipped')}: <bdi>{skipped.map((s) => pipelineStageLabel(t, s?.stage ?? s)).join(', ')}</bdi>
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const MODELS = [
  { key: 'irt_2pl', label: 'w3Scoring.calibration.irt2pl' },
  { key: 'ggum', label: 'w3Scoring.calibration.ggum' },
  { key: 'gaussian_ip', label: 'w3Scoring.calibration.gaussianIp' },
];

function CalibrationCard({ t }) {
  const [meta, setMeta] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function run(kind) {
    if (kind === 'reload'
      && !(await confirmDialog(t('w3Scoring.calibration.confirm'), { confirmLabel: t('w3Scoring.calibration.reload') }))) return;
    setBusy(kind);
    setError('');
    setInfo('');
    try {
      setMeta(kind === 'reload' ? await reloadCalibration() : await getCalibrationMeta());
      if (kind === 'reload') setInfo(t('w3Scoring.calibration.reloaded'));
    } catch (err) {
      setError(translateError(err));
    } finally {
      setBusy('');
    }
  }

  return (
    <Card className={sy.CARD}>
      <CardHeader><CardTitle className={sy.CARD_TITLE}>{t('w3Scoring.calibration.heading')}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)]">{t('w3Scoring.calibration.hint')}</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => run('load')} disabled={!!busy} className={sy.BTN_GHOST}>
            {busy === 'load' ? t('w3Scoring.calibration.loading') : t('w3Scoring.calibration.load')}
          </Button>
          <Button onClick={() => run('reload')} disabled={!!busy} className={sy.BTN_INK}>
            {busy === 'reload' ? t('w3Scoring.calibration.reloading') : t('w3Scoring.calibration.reload')}
          </Button>
        </div>
        {error && <p role="alert" className={`text-sm ${sy.TEXT_ERR}`}>{error}</p>}
        {info && <p role="status" className={`text-sm ${sy.TEXT_OK}`}>{info}</p>}
        {meta && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="calibration-meta">
              <thead>
                <tr className="text-[12px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)] border-b border-[color:var(--sy-line)]">
                  <th className="text-start py-2 pe-3">{t('w3Scoring.calibration.model')}</th>
                  <th className="text-start py-2 pe-3">{t('w3Scoring.calibration.loaded')}</th>
                  <th className="text-end py-2">{t('w3Scoring.calibration.items')}</th>
                </tr>
              </thead>
              <tbody>
                {MODELS.map(({ key, label }) => (
                  <tr key={key} className="border-b border-[color:var(--sy-line)] last:border-0 hover:bg-[var(--sy-well)]">
                    <td className="py-2 pe-3">{t(label)}</td>
                    <td className="py-2 pe-3">{meta[key]?.loaded ? t('w3Scoring.common.yes') : t('w3Scoring.common.no')}</td>
                    <td className="py-2 text-end tabular-nums">{meta[key]?.items_calibrated ?? '—'}</td>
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
