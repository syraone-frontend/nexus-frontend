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

  // Build a flat array of dimension rows from output_states + dimension_rq_levels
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
        <h1 className="text-2xl font-bold text-gray-900">QC Review</h1>
        <p className="text-sm text-gray-500 mt-1">
          Inspect governance state, QC flags, and dimension output resolution for a scoring session.
        </p>
      </div>

      {/* ── Session ID input ── */}
      <Card>
        <CardHeader>
          <CardTitle>Load Governance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-3">
            <div className="flex-1 max-w-md space-y-1.5">
              <Label htmlFor="gov-session-id">Session ID</Label>
              <Input
                id="gov-session-id"
                placeholder="Enter session UUID..."
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLoad()}
              />
            </div>
            <Button
              onClick={handleLoad}
              disabled={loading || !sessionId.trim()}
            >
              {loading ? 'Loading...' : 'Load Governance'}
            </Button>
          </div>

          {error && (
            <div className="mt-4 rounded-md bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Results ── */}
      {governance && (
        <div className="space-y-6">

          {/* ── Summary row ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            {/* Validity state */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wide">
                  Session Validity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3">
                  <ValidityBadge state={governance.validity_state} />
                  <span className="text-sm text-gray-500 font-mono">
                    {governance.validity_state}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* QC flag count */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-gray-500 uppercase tracking-wide">
                  QC Flag Count
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-4xl font-extrabold ${
                      governance.qc_flag_count === 0
                        ? 'text-green-600'
                        : governance.qc_flag_count <= 2
                        ? 'text-yellow-600'
                        : 'text-red-600'
                    }`}
                  >
                    {governance.qc_flag_count ?? 0}
                  </span>
                  <span className="text-sm text-gray-500">
                    {governance.qc_flag_count === 1 ? 'flag' : 'flags'} detected
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── Dimension governance table ── */}
          <Card>
            <CardHeader>
              <CardTitle>Dimension Governance</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="rounded-b-lg overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50">
                      <TableHead className="pl-6">Dimension ID</TableHead>
                      <TableHead>RQ Level</TableHead>
                      <TableHead>Output State</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length > 0 ? (
                      rows.map(({ dimId, rqLevel, outputState }) => (
                        <TableRow
                          key={dimId}
                          className={
                            outputState === 'BLOCKED'
                              ? 'bg-red-50/40'
                              : outputState === 'VISIBLE_WITH_CAUTION' || outputState === 'DOWNGRADED'
                              ? 'bg-yellow-50/40'
                              : ''
                          }
                        >
                          <TableCell className="pl-6 font-mono text-sm font-medium text-gray-800">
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
                        <TableCell colSpan={3} className="text-center py-8 text-gray-500">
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
