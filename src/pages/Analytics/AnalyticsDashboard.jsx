import { useState, useEffect } from 'react';
import api from '@/services/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function StatCard({ title, value, subtitle }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wide">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold text-gray-900">{value}</div>
        {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
      </CardContent>
    </Card>
  );
}

function SeverityBar({ label, count, maxCount }) {
  const pct = maxCount > 0 ? (count / maxCount) * 100 : 0;
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm font-medium text-gray-700 w-32 truncate">{label}</span>
      <div className="flex-1 h-5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-blue-500 rounded-full transition-all"
          style={{ width: `${Math.max(pct, 2)}%` }}
        />
      </div>
      <span className="text-sm font-mono text-gray-600 w-10 text-right">{count}</span>
    </div>
  );
}

export default function AnalyticsDashboard() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState(null);
  const [itemStats, setItemStats] = useState(null);
  const [dimensions, setDimensions] = useState(null);

  async function loadOverview() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/analytics/overview');
      setOverview(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }

  async function loadItemStats() {
    if (itemStats) return;
    try {
      const res = await api.get('/analytics/items/stats');
      setItemStats(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Failed to load item stats');
    }
  }

  async function loadDimensions() {
    if (dimensions) return;
    try {
      const res = await api.get('/analytics/dimensions/distributions');
      setDimensions(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Failed to load dimension data');
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  const sessions = overview?.sessions;
  const qc = overview?.qc;
  const confidence = overview?.confidence_distribution || {};

  const maxByType = qc ? Math.max(...Object.values(qc.by_type || {}), 1) : 1;
  const maxBySeverity = qc ? Math.max(...Object.values(qc.by_severity || {}), 1) : 1;

  return (
    <div className="space-y-8 max-w-6xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
        <p className="text-sm text-gray-500 mt-1">
          Platform-wide metrics across items, dimensions, sessions, and quality control.
        </p>
      </div>

      {error && (
        <div className="rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !overview && (
        <div className="text-sm text-gray-500">Loading analytics...</div>
      )}

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="items" onClick={loadItemStats}>Item Health</TabsTrigger>
          <TabsTrigger value="dimensions" onClick={loadDimensions}>Dimensions</TabsTrigger>
          <TabsTrigger value="sessions">Sessions</TabsTrigger>
          <TabsTrigger value="qc">QC Flags</TabsTrigger>
        </TabsList>

        {/* ── Overview Tab ── */}
        <TabsContent value="overview">
          {overview && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  title="Total Sessions"
                  value={sessions?.total_sessions ?? 0}
                />
                <StatCard
                  title="Avg Completion"
                  value={`${((sessions?.avg_completion_ratio ?? 0) * 100).toFixed(1)}%`}
                  subtitle="Completed sessions"
                />
                <StatCard
                  title="QC Flags"
                  value={qc?.total_flags ?? 0}
                />
                <StatCard
                  title="Confidence Bands"
                  value={Object.keys(confidence).length}
                  subtitle="Distinct bands seen"
                />
              </div>

              {/* Confidence distribution */}
              {Object.keys(confidence).length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Confidence Band Distribution</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-3">
                      {Object.entries(confidence).map(([band, count]) => (
                        <div key={band} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 border">
                          <Badge variant={
                            band === 'HIGH' ? 'default' :
                            band === 'MODERATE' ? 'secondary' :
                            band === 'LOW' ? 'outline' : 'destructive'
                          }>
                            {band}
                          </Badge>
                          <span className="text-sm font-mono font-semibold">{count}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        {/* ── Item Health Tab ── */}
        <TabsContent value="items">
          {itemStats === null ? (
            <div className="text-sm text-gray-500">
              <Button variant="outline" onClick={loadItemStats}>Load Item Stats</Button>
            </div>
          ) : itemStats.length === 0 ? (
            <div className="text-sm text-gray-500">No item data available.</div>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Item Health ({itemStats.length} items)</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-auto max-h-[600px]">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-50">
                        <TableHead className="pl-4">Item Code</TableHead>
                        <TableHead>Domain</TableHead>
                        <TableHead>Dimension</TableHead>
                        <TableHead>Method</TableHead>
                        <TableHead className="text-right">Responses</TableHead>
                        <TableHead className="text-right">Mean</TableHead>
                        <TableHead className="text-right">SD</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {itemStats.map((item) => (
                        <TableRow key={item.item_code} className={item.dif_flagged ? 'bg-yellow-50/50' : ''}>
                          <TableCell className="pl-4 font-mono text-sm">{item.item_code}</TableCell>
                          <TableCell className="text-sm">{item.domain_id}</TableCell>
                          <TableCell className="text-sm">{item.dimension_id}</TableCell>
                          <TableCell className="text-sm">{item.method_family}</TableCell>
                          <TableCell className="text-right font-mono text-sm">{item.response_count}</TableCell>
                          <TableCell className="text-right font-mono text-sm">
                            {item.mean_score != null ? item.mean_score : '-'}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm">
                            {item.score_sd != null ? item.score_sd : '-'}
                          </TableCell>
                          <TableCell>
                            {item.dif_flagged ? (
                              <Badge variant="destructive">DIF</Badge>
                            ) : (
                              <span className="text-xs text-gray-400">{item.review_status}</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ── Dimensions Tab ── */}
        <TabsContent value="dimensions">
          {dimensions === null ? (
            <div className="text-sm text-gray-500">
              <Button variant="outline" onClick={loadDimensions}>Load Dimension Data</Button>
            </div>
          ) : dimensions.length === 0 ? (
            <div className="text-sm text-gray-500">No dimension data available.</div>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Dimension Score Distributions ({dimensions.length} dimensions)</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-50">
                        <TableHead className="pl-4">Dimension</TableHead>
                        <TableHead>Domain</TableHead>
                        <TableHead className="text-right">N</TableHead>
                        <TableHead className="text-right">Mean</TableHead>
                        <TableHead className="text-right">SD</TableHead>
                        <TableHead className="text-right">Min</TableHead>
                        <TableHead className="text-right">Max</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {dimensions.map((dim) => (
                        <TableRow key={`${dim.dimension_id}-${dim.domain_id}`}>
                          <TableCell className="pl-4 font-mono text-sm font-medium">{dim.dimension_id}</TableCell>
                          <TableCell className="text-sm">{dim.domain_id}</TableCell>
                          <TableCell className="text-right font-mono text-sm">{dim.n}</TableCell>
                          <TableCell className="text-right font-mono text-sm">{dim.mean ?? '-'}</TableCell>
                          <TableCell className="text-right font-mono text-sm">{dim.sd ?? '-'}</TableCell>
                          <TableCell className="text-right font-mono text-sm">{dim.min ?? '-'}</TableCell>
                          <TableCell className="text-right font-mono text-sm">{dim.max ?? '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ── Sessions Tab ── */}
        <TabsContent value="sessions">
          {sessions ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatCard
                  title="Total Sessions"
                  value={sessions.total_sessions}
                />
                <StatCard
                  title="Avg Completion"
                  value={`${((sessions.avg_completion_ratio ?? 0) * 100).toFixed(1)}%`}
                  subtitle="Among completed sessions"
                />
                <StatCard
                  title="Use Cases"
                  value={Object.keys(sessions.by_use_case || {}).length}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle>By Status</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {Object.keys(sessions.by_status || {}).length > 0 ? (
                      <div className="space-y-2">
                        {Object.entries(sessions.by_status).map(([status, count]) => (
                          <div key={status} className="flex justify-between items-center">
                            <span className="text-sm text-gray-700">{status}</span>
                            <span className="font-mono text-sm font-semibold">{count}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">No sessions yet.</p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>By Use Case</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {Object.keys(sessions.by_use_case || {}).length > 0 ? (
                      <div className="space-y-2">
                        {Object.entries(sessions.by_use_case).map(([uc, count]) => (
                          <div key={uc} className="flex justify-between items-center">
                            <span className="text-sm text-gray-700">{uc}</span>
                            <span className="font-mono text-sm font-semibold">{count}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">No sessions yet.</p>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : (
            <div className="text-sm text-gray-500">Loading session data...</div>
          )}
        </TabsContent>

        {/* ── QC Tab ── */}
        <TabsContent value="qc">
          {qc ? (
            <div className="space-y-6">
              <StatCard
                title="Total QC Flags"
                value={qc.total_flags}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>By Type</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {Object.keys(qc.by_type || {}).length > 0 ? (
                      <div className="space-y-3">
                        {Object.entries(qc.by_type).map(([type, count]) => (
                          <SeverityBar key={type} label={type} count={count} maxCount={maxByType} />
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">No QC flags recorded.</p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>By Severity</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {Object.keys(qc.by_severity || {}).length > 0 ? (
                      <div className="space-y-3">
                        {Object.entries(qc.by_severity).map(([sev, count]) => (
                          <SeverityBar key={sev} label={sev} count={count} maxCount={maxBySeverity} />
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500">No QC flags recorded.</p>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : (
            <div className="text-sm text-gray-500">Loading QC data...</div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
