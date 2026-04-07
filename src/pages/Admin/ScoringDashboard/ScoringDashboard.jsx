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
    HIGH: 'bg-green-100 text-green-800',
    MODERATE: 'bg-yellow-100 text-yellow-800',
    LOW: 'bg-orange-100 text-orange-800',
    UNACCEPTABLE: 'bg-red-100 text-red-800',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${colors[band] || 'bg-gray-100 text-gray-800'}`}>
      {band}
    </span>
  );
}

function MvFlagBadge({ flag }) {
  const colors = {
    MV_CLEAN: 'bg-green-100 text-green-800',
    MV_UNRESOLVED: 'bg-amber-100 text-amber-800',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${colors[flag] || 'bg-gray-100 text-gray-800'}`}>
      {flag}
    </span>
  );
}

function truncateUuid(uuid) {
  if (!uuid) return '';
  return uuid.length > 12 ? uuid.slice(0, 8) + '...' : uuid;
}

export default function ScoringDashboard() {
  // Trigger scoring state
  const [triggerSessionId, setTriggerSessionId] = useState('');
  const [triggerLoading, setTriggerLoading] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [triggerError, setTriggerError] = useState('');

  // View scores state
  const [viewSessionId, setViewSessionId] = useState('');
  const [scoresLoading, setScoresLoading] = useState(false);
  const [scoresData, setScoresData] = useState(null);
  const [scoresError, setScoresError] = useState('');

  // Expanded facet rows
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
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Scoring Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">Admin diagnostic tool for scoring runs and score inspection</p>
      </div>

      {/* Section 1: Trigger Scoring */}
      <Card>
        <CardHeader>
          <CardTitle>Trigger Scoring</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-end gap-3">
            <div className="flex-1 max-w-md space-y-1.5">
              <Label htmlFor="trigger-session-id">Session ID</Label>
              <Input
                id="trigger-session-id"
                placeholder="Enter session UUID..."
                value={triggerSessionId}
                onChange={(e) => setTriggerSessionId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleTriggerScoring()}
              />
            </div>
            <Button onClick={handleTriggerScoring} disabled={triggerLoading || !triggerSessionId.trim()}>
              {triggerLoading ? 'Running...' : 'Run Scoring'}
            </Button>
          </div>

          {triggerError && (
            <div className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              {triggerError}
            </div>
          )}

          {runResult && (
            <div className="rounded-md bg-gray-50 border p-4 space-y-2">
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-gray-700">Run ID:</span>
                <code className="text-sm bg-white px-2 py-0.5 rounded border">{runResult.id || runResult.run_id}</code>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-gray-700">Status:</span>
                <Badge variant={runResult.status === 'completed' ? 'default' : 'destructive'}>
                  {runResult.status}
                </Badge>
              </div>
              {runResult.scoring_version && (
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-gray-700">Version:</span>
                  <span className="text-sm text-gray-600">{runResult.scoring_version}</span>
                </div>
              )}
              {runResult.started_at && (
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-gray-700">Started:</span>
                  <span className="text-sm text-gray-600">{new Date(runResult.started_at).toLocaleString()}</span>
                </div>
              )}
              {runResult.completed_at && (
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-gray-700">Completed:</span>
                  <span className="text-sm text-gray-600">{new Date(runResult.completed_at).toLocaleString()}</span>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Separator />

      {/* Section 2: View Scores */}
      <Card>
        <CardHeader>
          <CardTitle>View Scores</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-end gap-3">
            <div className="flex-1 max-w-md space-y-1.5">
              <Label htmlFor="view-session-id">Session ID</Label>
              <Input
                id="view-session-id"
                placeholder="Enter session UUID..."
                value={viewSessionId}
                onChange={(e) => setViewSessionId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLoadScores()}
              />
            </div>
            <Button onClick={handleLoadScores} disabled={scoresLoading || !viewSessionId.trim()}>
              {scoresLoading ? 'Loading...' : 'Load Scores'}
            </Button>
          </div>

          {scoresError && (
            <div className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              {scoresError}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Score Results */}
      {scoresData && (
        <div className="space-y-4">
          {/* Scoring run metadata */}
          {scoresData.scoring_run && (
            <div className="flex items-center gap-4 text-sm text-gray-600">
              <span>Run: <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs">{truncateUuid(scoresData.scoring_run.id)}</code></span>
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
                  <Card key={domain.domain_id}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base">
                        {domain.domain_id}
                        {DOMAIN_LABELS[domain.domain_id] && (
                          <span className="text-gray-500 font-normal"> — {DOMAIN_LABELS[domain.domain_id]}</span>
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="text-4xl font-bold text-gray-900">
                        {typeof domain.raw_score === 'number' ? domain.raw_score.toFixed(2) : '—'}
                      </div>
                      <div className="text-sm text-gray-500">
                        {domain.dimension_count || domain.dimensions_included?.length || 0} dimensions included
                      </div>
                      {domain.dimensions_included && domain.dimensions_included.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {domain.dimensions_included.map((dimId) => (
                            <span key={dimId} className="inline-flex items-center rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-700">
                              {dimId}
                            </span>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
                {(!scoresData.domain_scores || scoresData.domain_scores.length === 0) && (
                  <p className="text-sm text-gray-500 col-span-full py-8 text-center">No domain scores available.</p>
                )}
              </div>
            </TabsContent>

            {/* Tab 2: Dimension Scores */}
            <TabsContent value="dimensions">
              <div className="mt-4 rounded-md border overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Dimension ID</TableHead>
                      <TableHead>Domain</TableHead>
                      <TableHead className="text-right">Raw Score</TableHead>
                      <TableHead className="text-right">Std Error</TableHead>
                      <TableHead>Confidence</TableHead>
                      <TableHead className="text-right">Items</TableHead>
                      <TableHead>MV Flag</TableHead>
                      <TableHead>Facets</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(scoresData.dimension_scores || []).map((dim) => {
                      const facetEntries = dim.facet_scores ? Object.entries(dim.facet_scores) : [];
                      const isExpanded = expandedDimensions.has(dim.dimension_id);
                      return (
                        <>
                          <TableRow key={dim.dimension_id}>
                            <TableCell className="font-mono text-sm">{dim.dimension_id}</TableCell>
                            <TableCell>{dim.domain_id}</TableCell>
                            <TableCell className="text-right font-medium">
                              {typeof dim.raw_score === 'number' ? dim.raw_score.toFixed(2) : '—'}
                            </TableCell>
                            <TableCell className="text-right">
                              {typeof dim.standard_error === 'number' ? dim.standard_error.toFixed(3) : '—'}
                            </TableCell>
                            <TableCell>
                              <ConfidenceBadge band={dim.confidence_band} />
                            </TableCell>
                            <TableCell className="text-right">{dim.item_count ?? '—'}</TableCell>
                            <TableCell>
                              <MvFlagBadge flag={dim.mv_flag} />
                            </TableCell>
                            <TableCell>
                              {facetEntries.length > 0 ? (
                                <button
                                  onClick={() => toggleDimensionExpand(dim.dimension_id)}
                                  className="text-xs text-blue-600 hover:text-blue-800 underline"
                                >
                                  {isExpanded ? 'Hide' : `${facetEntries.length} facets`}
                                </button>
                              ) : (
                                <span className="text-xs text-gray-400">—</span>
                              )}
                            </TableCell>
                          </TableRow>
                          {isExpanded && facetEntries.map(([facetId, facetScore]) => (
                            <TableRow key={`${dim.dimension_id}-${facetId}`} className="bg-gray-50">
                              <TableCell className="pl-8 font-mono text-xs text-gray-600" colSpan={2}>
                                {facetId}
                              </TableCell>
                              <TableCell className="text-right text-sm">
                                {typeof facetScore === 'number' ? facetScore.toFixed(2) : '—'}
                              </TableCell>
                              <TableCell colSpan={5} />
                            </TableRow>
                          ))}
                        </>
                      );
                    })}
                    {(!scoresData.dimension_scores || scoresData.dimension_scores.length === 0) && (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-gray-500">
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
              <div className="mt-4 rounded-md border overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item ID</TableHead>
                      <TableHead className="text-right">Raw Value</TableHead>
                      <TableHead className="text-right">Scored Value</TableHead>
                      <TableHead>Reverse Scored</TableHead>
                      <TableHead>Method Type</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(scoresData.item_scores || []).map((item, idx) => (
                      <TableRow key={item.item_id || idx}>
                        <TableCell className="font-mono text-sm" title={item.item_id}>
                          {truncateUuid(item.item_id)}
                        </TableCell>
                        <TableCell className="text-right">{item.raw_value ?? '—'}</TableCell>
                        <TableCell className="text-right font-medium">{item.scored_value ?? '—'}</TableCell>
                        <TableCell>
                          {item.reverse_scored ? (
                            <span className="inline-flex items-center rounded-full bg-purple-100 text-purple-800 px-2 py-0.5 text-xs font-medium">
                              Reversed
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-700">
                            {item.method_type || '—'}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                    {(!scoresData.item_scores || scoresData.item_scores.length === 0) && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-gray-500">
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
