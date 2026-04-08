import { useState } from 'react';
import api from '@/services/api';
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

export default function QCDashboard() {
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
      setError(err.response?.data?.detail || err.message || 'Failed to load governance data');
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
      <div>
        <h1 className="text-2xl font-bold text-white">QC Review</h1>
        <p className="text-sm text-white/40 mt-1">
          Inspect governance state, QC flags, and dimension output resolution for a scoring session.
        </p>
      </div>

      <Card className="bg-white/[0.03] border-white/[0.06]">
        <CardHeader>
          <CardTitle className="text-white">Load Governance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-3">
            <div className="flex-1 max-w-md space-y-1.5">
              <Label htmlFor="gov-session-id" className="text-white/50">Session ID</Label>
              <Input
                id="gov-session-id"
                placeholder="Enter session UUID..."
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLoad()}
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/20"
              />
            </div>
            <Button
              onClick={handleLoad}
              disabled={loading || !sessionId.trim()}
              className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
            >
              {loading ? 'Loading...' : 'Load Governance'}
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
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-4">
            <span className="text-2xl text-white/20">&#8856;</span>
          </div>
          <p className="text-sm text-white/40 max-w-md">Enter a session ID to review quality control flags and governance state.</p>
        </div>
      )}

      {governance && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="bg-white/[0.03] border-white/[0.06]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-white/40 uppercase tracking-wide">
                  Session Validity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3">
                  <ValidityBadge state={governance.validity_state} />
                  <span className="text-sm text-white/40 font-mono">
                    {governance.validity_state}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/[0.03] border-white/[0.06]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-white/40 uppercase tracking-wide">
                  QC Flag Count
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
                  <span className="text-sm text-white/40">
                    {governance.qc_flag_count === 1 ? 'flag' : 'flags'} detected
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-white/[0.03] border-white/[0.06]">
            <CardHeader>
              <CardTitle className="text-white">Dimension Governance</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="rounded-b-lg overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-white/[0.02] border-white/[0.06]">
                      <TableHead className="pl-6 text-white/50">Dimension ID</TableHead>
                      <TableHead className="text-white/50">RQ Level</TableHead>
                      <TableHead className="text-white/50">Output State</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length > 0 ? (
                      rows.map(({ dimId, rqLevel, outputState }) => (
                        <TableRow
                          key={dimId}
                          className={`border-white/[0.06] transition-colors ${
                            outputState === 'BLOCKED'
                              ? 'bg-rose-400/5'
                              : outputState === 'VISIBLE_WITH_CAUTION' || outputState === 'DOWNGRADED'
                              ? 'bg-amber-400/5'
                              : 'hover:bg-purple-500/10'
                          }`}
                        >
                          <TableCell className="pl-6 font-mono text-sm font-medium text-white/70">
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
                        <TableCell colSpan={3} className="text-center py-8 text-white/40">
                          No dimension data available.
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
