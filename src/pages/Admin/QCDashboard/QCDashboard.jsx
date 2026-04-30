import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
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

export default function QCDashboard() {
  const { t } = useTranslation('admin');
  const [sessionId, setSessionId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [governance, setGovernance] = useState(null);

  async function handleLoad() {
    const id = sessionId.trim();
    if (!id) return;
    setLoading(true);
    setError('');
    setGovernance(null);
    try {
      const res = await api.get(`/scoring/sessions/${id}/governance`);
      setGovernance(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || t('qc.errors.loadFailed'));
    } finally {
      setLoading(false);
    }
  }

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
      {!governance && !error && (
        <EmptyState icon="\u2298" title={t('qc.empty.title')} description={t('qc.empty.description')} />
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
