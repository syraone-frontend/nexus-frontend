import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { downloadReportPdf as downloadPdf } from '@/api/reports';
import { normalizeLanguage } from '@/api/userPreferences';
import { triggerScoringAllowingConflict, generateSessionReports } from '@/lib/scoringActions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import ScoringInternalsPanel from './ScoringInternalsPanel';

// Maps backend domain_id → translation key under
// `admin:scoring.domainArchitecture.*`. Resolved via t() at render so the
// label switches with the active language.
const DOMAIN_LABEL_KEYS = {
  D1: 'scoring.domainArchitecture.personality',
  D2: 'scoring.domainArchitecture.cognitive',
  D3: 'scoring.domainArchitecture.values',
  D4: 'scoring.domainArchitecture.leadership',
  D5: 'scoring.domainArchitecture.resilience',
  D6: 'scoring.domainArchitecture.social',
  D7: 'scoring.domainArchitecture.career',
};

function ConfidenceBadge({ band }) {
  const colors = {
    HIGH: 'bg-emerald-400/10 text-emerald-400',
    MODERATE: 'bg-amber-400/10 text-amber-400',
    LOW: 'bg-orange-400/10 text-orange-400',
    UNACCEPTABLE: 'bg-rose-400/10 text-rose-400',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${colors[band] || 'bg-transparent text-[var(--text-muted)]'}`}>
      {band}
    </span>
  );
}

function MvFlagBadge({ flag }) {
  const colors = {
    MV_CLEAN: 'bg-emerald-400/10 text-emerald-400',
    MV_UNRESOLVED: 'bg-amber-400/10 text-amber-400',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${colors[flag] || 'bg-transparent text-[var(--text-muted)]'}`}>
      {flag}
    </span>
  );
}

function truncateUuid(uuid) {
  if (!uuid) return '';
  return uuid.length > 12 ? uuid.slice(0, 8) + '...' : uuid;
}

export default function ScoringDashboard() {
  const { t, i18n } = useTranslation('admin');
  const reportLanguage = normalizeLanguage(localStorage.getItem('lang') || i18n.language);
  const navigate = useNavigate();
  const [triggerSessionId, setTriggerSessionId] = useState('');
  const [triggerLoading, setTriggerLoading] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [triggerError, setTriggerError] = useState('');
  const [triggerInfo, setTriggerInfo] = useState('');

  const [viewSessionId, setViewSessionId] = useState('');
  const [scoresLoading, setScoresLoading] = useState(false);
  const [scoresData, setScoresData] = useState(null);
  const [scoresError, setScoresError] = useState('');
  const [availableReports, setAvailableReports] = useState([]);
  const [reportActionLoading, setReportActionLoading] = useState('');
  const [reportActionError, setReportActionError] = useState('');

  const [expandedDimensions, setExpandedDimensions] = useState(new Set());

  async function handleTriggerScoring() {
    if (!triggerSessionId.trim()) return;
    setTriggerLoading(true);
    setTriggerError('');
    setTriggerInfo('');
    setRunResult(null);
    try {
      // 409 means the session is already scored; say so instead of erroring.
      const { alreadyScored, run } = await triggerScoringAllowingConflict(triggerSessionId.trim());
      if (alreadyScored) setTriggerInfo(t('scoring.trigger.alreadyScored'));
      else setRunResult(run);
    } catch (err) {
      setTriggerError(translateError(err));
    } finally {
      setTriggerLoading(false);
    }
  }

  async function handleLoadScores() {
    if (!viewSessionId.trim()) return;
    setScoresLoading(true);
    setScoresError('');
    setScoresData(null);
    setAvailableReports([]);
    setReportActionError('');
    try {
      const sessionId = viewSessionId.trim();
      const [scoresRes, reportsRes] = await Promise.all([
        api.get(`/scoring/sessions/${sessionId}/scores`),
        api.get(`/reports/session/${sessionId}?language=${reportLanguage}`).catch(() => ({ data: [] })),
      ]);
      setScoresData(scoresRes.data);
      setAvailableReports(Array.isArray(reportsRes.data) ? reportsRes.data : []);
    } catch (err) {
      setScoresError(translateError(err));
    } finally {
      setScoresLoading(false);
    }
  }

  async function fetchReportsForSession(sessionId) {
    const res = await api.get(`/reports/session/${sessionId}?language=${reportLanguage}`);
    const sessionReports = Array.isArray(res.data) ? res.data : [];
    setAvailableReports(sessionReports);
    return sessionReports;
  }

  async function ensureAdminReport(sessionId) {
    let sessionReports = availableReports;
    if (!Array.isArray(sessionReports) || sessionReports.length === 0) {
      sessionReports = await fetchReportsForSession(sessionId);
    }

    let adminReport = sessionReports.find((report) => report.audience_type === 'admin');
    if (!adminReport) {
      await api.post(`/reports/generate/${sessionId}?audiences=candidate&audiences=admin&language=${reportLanguage}`);
      sessionReports = await fetchReportsForSession(sessionId);
      adminReport = sessionReports.find((report) => report.audience_type === 'admin');
    }

    if (!adminReport) {
      throw new Error(t('scoring.errors.adminReportNotAvailable'));
    }

    return adminReport;
  }

  function downloadReportPdf(reportId) {
    return downloadPdf(reportId, { filename: `nexus-report-${reportId.slice(0, 8)}.pdf` });
  }

  async function handleViewAdminReport() {
    const sessionId = viewSessionId.trim();
    if (!sessionId) return;
    setReportActionLoading('view');
    setReportActionError('');
    try {
      await ensureAdminReport(sessionId);
      navigate(`/reports/${sessionId}/admin`);
    } catch (err) {
      setReportActionError(translateError(err));
    } finally {
      setReportActionLoading('');
    }
  }

  async function handleDownloadAdminReport() {
    const sessionId = viewSessionId.trim();
    if (!sessionId) return;
    setReportActionLoading('download');
    setReportActionError('');
    try {
      const adminReport = await ensureAdminReport(sessionId);
      await downloadReportPdf(adminReport.id);
    } catch (err) {
      setReportActionError(translateError(err));
    } finally {
      setReportActionLoading('');
    }
  }

  async function handleGenerateReports() {
    const sessionId = viewSessionId.trim();
    if (!sessionId) return;
    setReportActionLoading('generate');
    setReportActionError('');
    const reportLanguage = normalizeLanguage(i18n.language);
    try {
      const { failed } = await generateSessionReports(sessionId, reportLanguage);
      if (failed.length > 0) {
        setReportActionError(t('assessmentManagement.reports.partialFailure', {
          audiences: failed.map((f) => f.audience).filter(Boolean).join(', '),
        }));
      }
      await fetchReportsForSession(sessionId);
    } catch (err) {
      setReportActionError(translateError(err));
    } finally {
      setReportActionLoading('');
    }
  }

  function toggleDimensionExpand(dimId) {
    setExpandedDimensions((prev) => {
      const next = new Set(prev);
      if (next.has(dimId)) next.delete(dimId);
      else next.add(dimId);
      return next;
    });
  }

  return (
    <div className="space-y-8 max-w-6xl">
      <PageHeader title={t('scoring.title')} subtitle={t('scoring.subtitle')} glowColor="emerald" />

      {/* Section 1: Trigger Scoring */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader>
          <CardTitle className="text-[var(--text-primary)]">{t('scoring.trigger.heading')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-end gap-3">
            <div className="flex-1 max-w-md space-y-1.5">
              <Label htmlFor="trigger-session-id" className="text-[var(--text-muted)]">{t('scoring.trigger.sessionIdLabel')}</Label>
              <Input
                id="trigger-session-id"
                placeholder={t('scoring.trigger.sessionIdPlaceholder')}
                value={triggerSessionId}
                onChange={(e) => setTriggerSessionId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleTriggerScoring()}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>
            <Button onClick={handleTriggerScoring} disabled={triggerLoading || !triggerSessionId.trim()} className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">
              {triggerLoading ? t('scoring.trigger.running') : t('scoring.trigger.run')}
            </Button>
          </div>

          {triggerError && (
            <div className="rounded-md bg-rose-400/10 border border-rose-400/20 p-3 text-sm text-rose-400">
              {triggerError}
            </div>
          )}

          {triggerInfo && (
            <div role="status" className="rounded-md bg-cyan-400/10 border border-cyan-400/20 p-3 text-sm text-cyan-400">
              {triggerInfo}
            </div>
          )}

          {runResult && (
            <div className="p-3 rounded-lg bg-emerald-400/10 border border-emerald-400/20 text-sm text-emerald-400 animate-fade-in mb-4">
              {t('scoring.trigger.runComplete', { runId: runResult.id || runResult.run_id })}
            </div>
          )}

          {runResult && (
            <div className="rounded-md bg-transparent border border-[var(--divider)] p-4 space-y-2">
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-[var(--text-muted)]">{t('scoring.trigger.runIdLabel')}</span>
                <code className="text-sm bg-transparent px-2 py-0.5 rounded border border-[var(--divider)] text-cyan-400">{runResult.id || runResult.run_id}</code>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-[var(--text-muted)]">{t('scoring.trigger.statusLabel')}</span>
                <Badge variant={runResult.status === 'completed' ? 'default' : 'destructive'}>
                  {runResult.status}
                </Badge>
              </div>
              {runResult.scoring_version && (
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-[var(--text-muted)]">{t('scoring.trigger.versionLabel')}</span>
                  <span className="text-sm text-[var(--text-faint)]">{runResult.scoring_version}</span>
                </div>
              )}
              {runResult.started_at && (
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-[var(--text-muted)]">{t('scoring.trigger.startedLabel')}</span>
                  <span className="text-sm text-[var(--text-faint)]">{new Date(runResult.started_at).toLocaleString()}</span>
                </div>
              )}
              {runResult.completed_at && (
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-[var(--text-muted)]">{t('scoring.trigger.completedLabel')}</span>
                  <span className="text-sm text-[var(--text-faint)]">{new Date(runResult.completed_at).toLocaleString()}</span>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Separator className="bg-transparent" />

      {/* Section 2: View Scores */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader>
          <CardTitle className="text-[var(--text-primary)]">{t('scoring.view.heading')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-end gap-3">
            <div className="flex-1 max-w-md space-y-1.5">
              <Label htmlFor="view-session-id" className="text-[var(--text-muted)]">{t('scoring.view.sessionIdLabel')}</Label>
              <Input
                id="view-session-id"
                placeholder={t('scoring.view.sessionIdPlaceholder')}
                value={viewSessionId}
                onChange={(e) => setViewSessionId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLoadScores()}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>
            <Button onClick={handleLoadScores} disabled={scoresLoading || !viewSessionId.trim()} className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">
              {scoresLoading ? t('scoring.view.loading') : t('scoring.view.load')}
            </Button>
          </div>

          {scoresError && (
            <div className="rounded-md bg-rose-400/10 border border-rose-400/20 p-3 text-sm text-rose-400">
              {scoresError}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Empty state when no data loaded */}
      {!scoresData && !scoresError && !runResult && !triggerError && (
        <EmptyState icon="◎" title={t('scoring.empty.title')} description={t('scoring.empty.description')} />
      )}

      {/* Score Results */}
      {scoresData && (
        <div className="space-y-4">
          {scoresData.scoring_run && (
            <div className="flex items-center gap-4 text-sm text-[var(--text-faint)]">
              <span>{t('scoring.runMeta.runLabel')} <code className="bg-transparent px-1.5 py-0.5 rounded text-xs text-cyan-400">{truncateUuid(scoresData.scoring_run.id)}</code></span>
              <Badge variant={scoresData.scoring_run.status === 'completed' ? 'default' : 'destructive'}>
                {scoresData.scoring_run.status}
              </Badge>
              {scoresData.scoring_run.scoring_version && (
                <span>v{scoresData.scoring_run.scoring_version}</span>
              )}
            </div>
          )}

          <Card className="bg-transparent border-[var(--divider)]">
            <CardHeader>
              <CardTitle className="text-[var(--text-primary)]">{t('scoring.reportActions.heading')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  onClick={handleViewAdminReport}
                  disabled={!viewSessionId.trim() || !!reportActionLoading}
                  className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
                >
                  {reportActionLoading === 'view' ? t('scoring.reportActions.opening') : t('scoring.reportActions.viewAdmin')}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleDownloadAdminReport}
                  disabled={!viewSessionId.trim() || !!reportActionLoading}
                  className="border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/10"
                >
                  {reportActionLoading === 'download' ? t('scoring.reportActions.preparing') : t('scoring.reportActions.downloadPdf')}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleGenerateReports}
                  disabled={!viewSessionId.trim() || !!reportActionLoading}
                  className="border-[var(--divider)] text-[var(--text-faint)] hover:text-[var(--text-primary)]"
                >
                  {reportActionLoading === 'generate' ? t('scoring.reportActions.generating') : t('scoring.reportActions.generate')}
                </Button>
              </div>

              {availableReports.length > 0 && (
                <div className="text-xs text-[var(--text-faint)]">
                  {t('scoring.reportActions.availableReports', { audiences: availableReports.map((report) => report.audience_type).join(', ') })}
                </div>
              )}

              {reportActionError && (
                <div className="rounded-md bg-rose-400/10 border border-rose-400/20 p-3 text-sm text-rose-400">
                  {reportActionError}
                </div>
              )}
            </CardContent>
          </Card>

          <Tabs defaultValue="domains">
            <TabsList>
              <TabsTrigger value="domains">{t('scoring.tabs.domains', { count: scoresData.domain_scores?.length || 0 })}</TabsTrigger>
              <TabsTrigger value="dimensions">{t('scoring.tabs.dimensions', { count: scoresData.dimension_scores?.length || 0 })}</TabsTrigger>
              <TabsTrigger value="items">{t('scoring.tabs.items', { count: scoresData.item_scores?.length || 0 })}</TabsTrigger>
            </TabsList>

            {/* Tab 1: Domain Scores */}
            <TabsContent value="domains">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                {(scoresData.domain_scores || []).map((domain) => (
                  <Card key={domain.domain_id} className="bg-transparent border-[var(--divider)] hover:border-purple-400/20 hover:bg-purple-500/10 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:scale-[1.01] hover:-translate-y-0.5 transition-all duration-300">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base text-[var(--text-primary)]">
                        {domain.domain_id}
                        {DOMAIN_LABEL_KEYS[domain.domain_id] && (
                          <span className="text-[var(--text-faint)] font-normal"> — {t(DOMAIN_LABEL_KEYS[domain.domain_id])}</span>
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
                        {typeof domain.raw_score === 'number' ? domain.raw_score.toFixed(2) : '\u2014'}
                      </div>
                      <div className="text-sm text-[var(--text-faint)]">
                        {t('scoring.domains.dimensionsIncluded', { count: domain.dimension_count || domain.dimensions_included?.length || 0 })}
                      </div>
                      {domain.dimensions_included && domain.dimensions_included.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {domain.dimensions_included.map((dimId) => (
                            <span key={dimId} className="inline-flex items-center rounded bg-transparent px-1.5 py-0.5 text-xs text-[var(--text-muted)]">
                              {dimId}
                            </span>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
                {(!scoresData.domain_scores || scoresData.domain_scores.length === 0) && (
                  <p className="text-sm text-[var(--text-faint)] col-span-full py-8 text-center">{t('scoring.domains.empty')}</p>
                )}
              </div>
            </TabsContent>

            {/* Tab 2: Dimension Scores */}
            <TabsContent value="dimensions">
              <div className="mt-4 rounded-md border border-[var(--divider)] overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-[var(--divider)] hover:bg-transparent">
                      <TableHead className="text-[var(--text-muted)]">{t('scoring.dimensions.table.dimensionId')}</TableHead>
                      <TableHead className="text-[var(--text-muted)]">{t('scoring.dimensions.table.domain')}</TableHead>
                      <TableHead className="text-right text-[var(--text-muted)]">{t('scoring.dimensions.table.rawScore')}</TableHead>
                      <TableHead className="text-right text-[var(--text-muted)]">{t('scoring.dimensions.table.stdError')}</TableHead>
                      <TableHead className="text-[var(--text-muted)]">{t('scoring.dimensions.table.confidence')}</TableHead>
                      <TableHead className="text-right text-[var(--text-muted)]">{t('scoring.dimensions.table.items')}</TableHead>
                      <TableHead className="text-[var(--text-muted)]">{t('scoring.dimensions.table.mvFlag')}</TableHead>
                      <TableHead className="text-[var(--text-muted)]">{t('scoring.dimensions.table.facets')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(scoresData.dimension_scores || []).map((dim) => {
                      const facetEntries = dim.facet_scores ? Object.entries(dim.facet_scores) : [];
                      const isExpanded = expandedDimensions.has(dim.dimension_id);
                      return (
                        <>
                          <TableRow key={dim.dimension_id} className="border-[var(--divider)] hover:bg-purple-500/10 transition-colors">
                            <TableCell className="font-mono text-sm text-[var(--text-secondary)]">{dim.dimension_id}</TableCell>
                            <TableCell className="text-[var(--text-muted)]">{dim.domain_id}</TableCell>
                            <TableCell className="text-right font-medium text-[var(--text-primary)]">
                              {typeof dim.raw_score === 'number' ? dim.raw_score.toFixed(2) : '\u2014'}
                            </TableCell>
                            <TableCell className="text-right text-[var(--text-muted)]">
                              {typeof dim.standard_error === 'number' ? dim.standard_error.toFixed(3) : '\u2014'}
                            </TableCell>
                            <TableCell>
                              <ConfidenceBadge band={dim.confidence_band} />
                            </TableCell>
                            <TableCell className="text-right text-[var(--text-muted)]">{dim.item_count ?? '\u2014'}</TableCell>
                            <TableCell>
                              <MvFlagBadge flag={dim.mv_flag} />
                            </TableCell>
                            <TableCell>
                              {facetEntries.length > 0 ? (
                                <button
                                  onClick={() => toggleDimensionExpand(dim.dimension_id)}
                                  className="text-xs text-cyan-400 hover:text-cyan-300 underline transition-colors"
                                >
                                  {isExpanded ? t('scoring.dimensions.hide') : t('scoring.dimensions.facetsCount', { count: facetEntries.length })}
                                </button>
                              ) : (
                                <span className="text-xs text-[var(--text-mute2)]">\u2014</span>
                              )}
                            </TableCell>
                          </TableRow>
                          {isExpanded && facetEntries.map(([facetId, facetScore]) => (
                            <TableRow key={`${dim.dimension_id}-${facetId}`} className="bg-transparent border-[var(--divider)]">
                              <TableCell className="pl-8 font-mono text-xs text-[var(--text-faint)]" colSpan={2}>
                                {facetId}
                              </TableCell>
                              <TableCell className="text-right text-sm text-[var(--text-muted)]">
                                {typeof facetScore === 'number' ? facetScore.toFixed(2) : '\u2014'}
                              </TableCell>
                              <TableCell colSpan={5} />
                            </TableRow>
                          ))}
                        </>
                      );
                    })}
                    {(!scoresData.dimension_scores || scoresData.dimension_scores.length === 0) && (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-[var(--text-faint)]">
                          {t('scoring.dimensions.empty')}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            {/* Tab 3: Item Scores */}
            <TabsContent value="items">
              <div className="mt-4 rounded-md border border-[var(--divider)] overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-[var(--divider)] hover:bg-transparent">
                      <TableHead className="text-[var(--text-muted)]">{t('scoring.items.table.itemId')}</TableHead>
                      <TableHead className="text-right text-[var(--text-muted)]">{t('scoring.items.table.rawValue')}</TableHead>
                      <TableHead className="text-right text-[var(--text-muted)]">{t('scoring.items.table.scoredValue')}</TableHead>
                      <TableHead className="text-[var(--text-muted)]">{t('scoring.items.table.reverseScored')}</TableHead>
                      <TableHead className="text-[var(--text-muted)]">{t('scoring.items.table.methodType')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(scoresData.item_scores || []).map((item, idx) => (
                      <TableRow key={item.item_id || idx} className="border-[var(--divider)] hover:bg-purple-500/10 transition-colors">
                        <TableCell className="font-mono text-sm text-[var(--text-muted)]" title={item.item_id}>
                          {truncateUuid(item.item_id)}
                        </TableCell>
                        <TableCell className="text-right text-[var(--text-muted)]">{item.raw_value ?? '\u2014'}</TableCell>
                        <TableCell className="text-right font-medium text-[var(--text-primary)]">{item.scored_value ?? '\u2014'}</TableCell>
                        <TableCell>
                          {item.reverse_scored ? (
                            <span className="inline-flex items-center rounded-full bg-violet-400/10 text-violet-400 px-2 py-0.5 text-xs font-medium">
                              {t('scoring.items.reversed')}
                            </span>
                          ) : (
                            <span className="text-xs text-[var(--text-mute2)]">\u2014</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center rounded bg-transparent px-1.5 py-0.5 text-xs text-[var(--text-muted)]">
                            {item.method_type || '\u2014'}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                    {(!scoresData.item_scores || scoresData.item_scores.length === 0) && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-[var(--text-faint)]">
                          {t('scoring.items.empty')}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      )}

      <ScoringInternalsPanel
        key={scoresData?.scoring_run?.id || 'none'}
        defaultRunId={scoresData?.scoring_run?.id || ''}
      />
    </div>
  );
}
