import { useState } from 'react';
import api from '@/services/api';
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

const DOMAIN_LABELS = {
  D1: 'Personality Architecture',
  D2: 'Cognitive Architecture',
  D3: 'Values & Motivational DNA',
  D4: 'Leadership & Influence',
  D5: 'Resilience & Stress Architecture',
  D6: 'Social & Relational Intelligence',
  D7: 'Career & Role Alignment',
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
  const [triggerSessionId, setTriggerSessionId] = useState('');
  const [triggerLoading, setTriggerLoading] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [triggerError, setTriggerError] = useState('');

  const [viewSessionId, setViewSessionId] = useState('');
  const [scoresLoading, setScoresLoading] = useState(false);
  const [scoresData, setScoresData] = useState(null);
  const [scoresError, setScoresError] = useState('');

  const [expandedDimensions, setExpandedDimensions] = useState(new Set());

  async function handleTriggerScoring() {
    if (!triggerSessionId.trim()) return;
    setTriggerLoading(true);
    setTriggerError('');
    setRunResult(null);
    try {
      const res = await api.post(`/scoring/trigger/${triggerSessionId.trim()}`);
      setRunResult(res.data);
    } catch (err) {
      setTriggerError(err.response?.data?.detail || err.message || 'Failed to trigger scoring');
    } finally {
      setTriggerLoading(false);
    }
  }

  async function handleLoadScores() {
    if (!viewSessionId.trim()) return;
    setScoresLoading(true);
    setScoresError('');
    setScoresData(null);
    try {
      const res = await api.get(`/scoring/sessions/${viewSessionId.trim()}/scores`);
      setScoresData(res.data);
    } catch (err) {
      setScoresError(err.response?.data?.detail || err.message || 'Failed to load scores');
    } finally {
      setScoresLoading(false);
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
      <PageHeader title="Scoring Dashboard" subtitle="Admin diagnostic tool for scoring runs and score inspection." glowColor="emerald" />

      {/* Section 1: Trigger Scoring */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader>
          <CardTitle className="text-[var(--text-primary)]">Trigger Scoring</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-end gap-3">
            <div className="flex-1 max-w-md space-y-1.5">
              <Label htmlFor="trigger-session-id" className="text-[var(--text-muted)]">Session ID</Label>
              <Input
                id="trigger-session-id"
                placeholder="Enter session UUID..."
                value={triggerSessionId}
                onChange={(e) => setTriggerSessionId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleTriggerScoring()}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>
            <Button onClick={handleTriggerScoring} disabled={triggerLoading || !triggerSessionId.trim()} className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">
              {triggerLoading ? 'Running...' : 'Run Scoring'}
            </Button>
          </div>

          {triggerError && (
            <div className="rounded-md bg-rose-400/10 border border-rose-400/20 p-3 text-sm text-rose-400">
              {triggerError}
            </div>
          )}

          {runResult && (
            <div className="p-3 rounded-lg bg-emerald-400/10 border border-emerald-400/20 text-sm text-emerald-400 animate-fade-in mb-4">
              Scoring run completed — Run ID: {runResult.id || runResult.run_id}
            </div>
          )}

          {runResult && (
            <div className="rounded-md bg-transparent border border-[var(--divider)] p-4 space-y-2">
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-[var(--text-muted)]">Run ID:</span>
                <code className="text-sm bg-transparent px-2 py-0.5 rounded border border-[var(--divider)] text-cyan-400">{runResult.id || runResult.run_id}</code>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-[var(--text-muted)]">Status:</span>
                <Badge variant={runResult.status === 'completed' ? 'default' : 'destructive'}>
                  {runResult.status}
                </Badge>
              </div>
              {runResult.scoring_version && (
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-[var(--text-muted)]">Version:</span>
                  <span className="text-sm text-[var(--text-faint)]">{runResult.scoring_version}</span>
                </div>
              )}
              {runResult.started_at && (
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-[var(--text-muted)]">Started:</span>
                  <span className="text-sm text-[var(--text-faint)]">{new Date(runResult.started_at).toLocaleString()}</span>
                </div>
              )}
              {runResult.completed_at && (
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-[var(--text-muted)]">Completed:</span>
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
          <CardTitle className="text-[var(--text-primary)]">View Scores</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-end gap-3">
            <div className="flex-1 max-w-md space-y-1.5">
              <Label htmlFor="view-session-id" className="text-[var(--text-muted)]">Session ID</Label>
              <Input
                id="view-session-id"
                placeholder="Enter session UUID..."
                value={viewSessionId}
                onChange={(e) => setViewSessionId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLoadScores()}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>
            <Button onClick={handleLoadScores} disabled={scoresLoading || !viewSessionId.trim()} className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">
              {scoresLoading ? 'Loading...' : 'Load Scores'}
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
        <EmptyState icon="\u25CE" title="No data loaded" description="Enter a session ID above to trigger scoring or view existing scores." />
      )}

      {/* Score Results */}
      {scoresData && (
        <div className="space-y-4">
          {scoresData.scoring_run && (
            <div className="flex items-center gap-4 text-sm text-[var(--text-faint)]">
              <span>Run: <code className="bg-transparent px-1.5 py-0.5 rounded text-xs text-cyan-400">{truncateUuid(scoresData.scoring_run.id)}</code></span>
              <Badge variant={scoresData.scoring_run.status === 'completed' ? 'default' : 'destructive'}>
                {scoresData.scoring_run.status}
              </Badge>
              {scoresData.scoring_run.scoring_version && (
                <span>v{scoresData.scoring_run.scoring_version}</span>
              )}
            </div>
          )}

          <Tabs defaultValue="domains">
            <TabsList>
              <TabsTrigger value="domains">Domain Scores ({scoresData.domain_scores?.length || 0})</TabsTrigger>
              <TabsTrigger value="dimensions">Dimension Scores ({scoresData.dimension_scores?.length || 0})</TabsTrigger>
              <TabsTrigger value="items">Item Scores ({scoresData.item_scores?.length || 0})</TabsTrigger>
            </TabsList>

            {/* Tab 1: Domain Scores */}
            <TabsContent value="domains">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                {(scoresData.domain_scores || []).map((domain) => (
                  <Card key={domain.domain_id} className="bg-transparent border-[var(--divider)] hover:border-purple-400/20 hover:bg-purple-500/10 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:scale-[1.01] hover:-translate-y-0.5 transition-all duration-300">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base text-[var(--text-primary)]">
                        {domain.domain_id}
                        {DOMAIN_LABELS[domain.domain_id] && (
                          <span className="text-[var(--text-faint)] font-normal"> — {DOMAIN_LABELS[domain.domain_id]}</span>
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
                        {typeof domain.raw_score === 'number' ? domain.raw_score.toFixed(2) : '\u2014'}
                      </div>
                      <div className="text-sm text-[var(--text-faint)]">
                        {domain.dimension_count || domain.dimensions_included?.length || 0} dimensions included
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
                  <p className="text-sm text-[var(--text-faint)] col-span-full py-8 text-center">No domain scores available.</p>
                )}
              </div>
            </TabsContent>

            {/* Tab 2: Dimension Scores */}
            <TabsContent value="dimensions">
              <div className="mt-4 rounded-md border border-[var(--divider)] overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-[var(--divider)] hover:bg-transparent">
                      <TableHead className="text-[var(--text-muted)]">Dimension ID</TableHead>
                      <TableHead className="text-[var(--text-muted)]">Domain</TableHead>
                      <TableHead className="text-right text-[var(--text-muted)]">Raw Score</TableHead>
                      <TableHead className="text-right text-[var(--text-muted)]">Std Error</TableHead>
                      <TableHead className="text-[var(--text-muted)]">Confidence</TableHead>
                      <TableHead className="text-right text-[var(--text-muted)]">Items</TableHead>
                      <TableHead className="text-[var(--text-muted)]">MV Flag</TableHead>
                      <TableHead className="text-[var(--text-muted)]">Facets</TableHead>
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
                                  {isExpanded ? 'Hide' : `${facetEntries.length} facets`}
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
                          No dimension scores available.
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
                      <TableHead className="text-[var(--text-muted)]">Item ID</TableHead>
                      <TableHead className="text-right text-[var(--text-muted)]">Raw Value</TableHead>
                      <TableHead className="text-right text-[var(--text-muted)]">Scored Value</TableHead>
                      <TableHead className="text-[var(--text-muted)]">Reverse Scored</TableHead>
                      <TableHead className="text-[var(--text-muted)]">Method Type</TableHead>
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
                              Reversed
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
                          No item scores available.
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
    </div>
  );
}
