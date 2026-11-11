import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ValidityBadge,
  RQBadge,
  OutputStateBadge,
} from '@/components/common/GovernanceChips';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { normalizeGovernance, governanceRunInfo } from '@/lib/governance';

const SEVERITY_CLASS = {
  minor: 'bg-sky-400/10 text-sky-300 border-sky-400/30',
  moderate: 'bg-amber-400/10 text-amber-300 border-amber-400/30',
  severe: 'bg-rose-400/10 text-rose-300 border-rose-400/30',
  disqualifying: 'bg-rose-500/20 text-rose-200 border-rose-400/50',
};

function SeverityBadge({ severity, label }) {
  const cls = SEVERITY_CLASS[severity] || 'bg-white/5 text-[var(--text-muted)] border-[var(--divider)]';
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${cls}`}>
      {label}
    </span>
  );
}

export default function QCDashboard() {
  const { t } = useTranslation('admin');
  // The Sessions page deep-links here as /admin/qc?session=<uuid>; that id is
  // loaded automatically so the reviewer lands on the flags, not on an empty
  // form. Manual loads write the id back to the URL so the view is shareable.
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedSessionId = (searchParams.get('session') || '').trim();
  const [sessionId, setSessionId] = useState(linkedSessionId);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [governance, setGovernance] = useState(null);
  // Set when the request succeeded but the run carries no governance results
  // (not scored yet, still running, or failed) — distinct from a request error.
  const [unavailable, setUnavailable] = useState(null);

  const loadGovernance = useCallback(async (id) => {
    setLoading(true);
    setError('');
    setGovernance(null);
    setUnavailable(null);
    try {
      const res = await api.get(`/scoring/sessions/${id}/governance`);
      // The API nests the data under `governance_results`; unwrap it.
      const gov = normalizeGovernance(res.data);
      if (gov) {
        setGovernance(gov);
      } else {
        setUnavailable(governanceRunInfo(res.data) || {});
      }
    } catch (err) {
      setError(translateError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (linkedSessionId) {
      setSessionId(linkedSessionId);
      loadGovernance(linkedSessionId);
    }
  }, [linkedSessionId, loadGovernance]);

  function handleLoad() {
    const id = sessionId.trim();
    if (!id) return;
    if (id !== linkedSessionId) {
      setSearchParams({ session: id }); // the effect above performs the load
    } else {
      loadGovernance(id);
    }
  }

  const flags = Array.isArray(governance?.qc_flags) ? governance.qc_flags : [];

  function buildDimensionRows(gov) {
    if (!gov) return [];
    const allDims = new Set([
      ...Object.keys(gov.output_states ?? {}),
      ...Object.keys(gov.dimension_rq_levels ?? {}),
    ]);
    return [...allDims].sort().map((dimId) => ({
      dimId,
      rqLevel: gov.dimension_rq_levels?.[dimId] ?? null,
      outputState: gov.output_states?.[dimId] ?? null,
    }));
  }

  const rows = buildDimensionRows(governance);

  return (
    <div className="space-y-8 max-w-5xl">
      <PageHeader title={t('qc.title')} subtitle={t('qc.subtitle')} glowColor="amber" />

      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader>
          <CardTitle className="text-[var(--text-primary)]">{t('qc.loadCard.heading')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-3">
            <div className="flex-1 max-w-md space-y-1.5">
              <Label htmlFor="gov-session-id" className="text-[var(--text-muted)]">{t('qc.loadCard.sessionIdLabel')}</Label>
              <Input
                id="gov-session-id"
                placeholder={t('qc.loadCard.sessionIdPlaceholder')}
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLoad()}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>
            <Button
              onClick={handleLoad}
              disabled={loading || !sessionId.trim()}
              className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
            >
              {loading ? t('qc.loadCard.loading') : t('qc.loadCard.load')}
            </Button>
          </div>

          {error && (
            <div className="mt-4 rounded-md bg-rose-400/10 border border-rose-400/20 p-3 text-sm text-rose-400">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Empty state when no data loaded */}
      {unavailable && !loading && (
        <EmptyState
          icon={"⚠"}
          title={t('qc.unavailable.title')}
          description={
            unavailable.status && unavailable.status !== 'completed'
              ? t('qc.unavailable.withStatus', { status: unavailable.status })
              : t('qc.unavailable.description')
          }
        />
      )}
      {!governance && !unavailable && !error && !loading && (
        <EmptyState icon={"\u2298"} title={t('qc.empty.title')} description={t('qc.empty.description')} />
      )}
      {!governance && !error && loading && (
        <EmptyState icon={"\u231B"} title={t('qc.loadingState.title')} description={t('qc.loadingState.description')} />
      )}

      {governance && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="bg-transparent border-[var(--divider)]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-[var(--text-faint)] uppercase tracking-wide">
                  {t('qc.stats.validity')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3">
                  <ValidityBadge state={governance.validity_state} />
                  <span className="text-sm text-[var(--text-faint)] font-mono">
                    {governance.validity_state}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-transparent border-[var(--divider)]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-[var(--text-faint)] uppercase tracking-wide">
                  {t('qc.stats.qcFlagCount')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-4xl font-extrabold ${
                      governance.qc_flag_count === 0
                        ? 'text-emerald-400'
                        : governance.qc_flag_count <= 2
                        ? 'text-amber-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {governance.qc_flag_count ?? 0}
                  </span>
                  <span className="text-sm text-[var(--text-faint)]">
                    {t('qc.stats.flagsDetected', {
                      label: governance.qc_flag_count === 1
                        ? t('qc.stats.flagSingular')
                        : t('qc.stats.flagPlural'),
                    })}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-transparent border-[var(--divider)]" data-testid="qc-flags-card">
            <CardHeader>
              <CardTitle className="text-[var(--text-primary)]">{t('qc.flagsCard.heading')}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="rounded-b-lg overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-transparent border-[var(--divider)]">
                      <TableHead className="pl-6 text-[var(--text-muted)]">{t('qc.flagsCard.table.flagType')}</TableHead>
                      <TableHead className="text-[var(--text-muted)]">{t('qc.flagsCard.table.severity')}</TableHead>
                      <TableHead className="text-[var(--text-muted)]">{t('qc.flagsCard.table.dimension')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {flags.length > 0 ? (
                      flags.map((f, i) => (
                        <TableRow
                          key={`${f.flag_type}-${f.dimension_id ?? 'session'}-${i}`}
                          className={`border-[var(--divider)] ${
                            f.severity === 'severe' || f.severity === 'disqualifying'
                              ? 'bg-rose-400/5'
                              : f.severity === 'moderate'
                              ? 'bg-amber-400/5'
                              : ''
                          }`}
                        >
                          <TableCell className="pl-6 text-sm font-medium text-[var(--text-secondary)]">
                            {t(`qc.flagTypes.${f.flag_type}`, { defaultValue: String(f.flag_type || '').replace(/_/g, ' ') })}
                          </TableCell>
                          <TableCell>
                            <SeverityBadge severity={f.severity} label={t(`qc.severity.${f.severity}`, { defaultValue: f.severity })} />
                          </TableCell>
                          <TableCell className="font-mono text-sm text-[var(--text-secondary)]">
                            {f.dimension_id || <span className="font-sans text-[var(--text-faint)]">{t('qc.flagsCard.sessionWide')}</span>}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-8 text-[var(--text-faint)]">
                          {t('qc.flagsCard.empty')}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-transparent border-[var(--divider)]">
            <CardHeader>
              <CardTitle className="text-[var(--text-primary)]">{t('qc.dimensionsCard.heading')}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="rounded-b-lg overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-transparent border-[var(--divider)]">
                      <TableHead className="pl-6 text-[var(--text-muted)]">{t('qc.dimensionsCard.table.dimensionId')}</TableHead>
                      <TableHead className="text-[var(--text-muted)]">{t('qc.dimensionsCard.table.rqLevel')}</TableHead>
                      <TableHead className="text-[var(--text-muted)]">{t('qc.dimensionsCard.table.outputState')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length > 0 ? (
                      rows.map(({ dimId, rqLevel, outputState }) => (
                        <TableRow
                          key={dimId}
                          className={`border-[var(--divider)] transition-colors ${
                            outputState === 'BLOCKED'
                              ? 'bg-rose-400/5'
                              : outputState === 'VISIBLE_WITH_CAUTION' || outputState === 'DOWNGRADED'
                              ? 'bg-amber-400/5'
                              : 'hover:bg-purple-500/10'
                          }`}
                        >
                          <TableCell className="pl-6 font-mono text-sm font-medium text-[var(--text-secondary)]">
                            {dimId}
                          </TableCell>
                          <TableCell>
                            <RQBadge level={rqLevel} />
                          </TableCell>
                          <TableCell>
                            <OutputStateBadge state={outputState} />
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-8 text-[var(--text-faint)]">
                          {t('qc.dimensionsCard.empty')}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
