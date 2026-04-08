import { useState, useEffect } from 'react';
import api from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const FIT_BAND_COLORS = {
  EXCELLENT: 'bg-emerald-400/10 text-emerald-400 border-emerald-400/20',
  GOOD: 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20',
  ADEQUATE: 'bg-amber-400/10 text-amber-400 border-amber-400/20',
  MARGINAL: 'bg-orange-400/10 text-orange-400 border-orange-400/20',
  POOR: 'bg-rose-400/10 text-rose-400 border-rose-400/20',
};

function FitBadge({ band }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${FIT_BAND_COLORS[band] || 'bg-white/[0.06] text-white/50 border-white/[0.08]'}`}>
      {band || 'N/A'}
    </span>
  );
}

function FitBar({ label, score, max = 1 }) {
  const pct = Math.max(0, Math.min(100, (score / max) * 100));
  const color = pct >= 80 ? 'from-emerald-400 to-cyan-400' : pct >= 60 ? 'from-cyan-400 to-sky-400' : pct >= 40 ? 'from-amber-400 to-orange-400' : 'from-rose-400 to-orange-400';
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-white/50">{label}</span>
        <span className="text-xs font-mono text-white/60">{typeof score === 'number' ? score.toFixed(2) : '--'}</span>
      </div>
      <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${color} transition-all duration-700 ease-out`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function RoleFitCompute() {
  const [sessionId, setSessionId] = useState('');
  const [blueprints, setBlueprints] = useState([]);
  const [selectedBlueprint, setSelectedBlueprint] = useState('');
  const [computing, setComputing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [loadingBp, setLoadingBp] = useState(true);

  useEffect(() => {
    async function loadBlueprints() {
      try {
        const res = await api.get('/blueprints', { params: { status: 'validated' } });
        let bps = res.data || [];
        // Also fetch approved blueprints as fallback
        if (bps.length === 0) {
          const res2 = await api.get('/blueprints');
          bps = res2.data || [];
        }
        setBlueprints(bps);
      } catch {
        // Silently fail — user can still type blueprint ID
      } finally {
        setLoadingBp(false);
      }
    }
    loadBlueprints();
  }, []);

  const handleCompute = async () => {
    const sid = sessionId.trim();
    const bid = selectedBlueprint.trim();
    if (!sid || !bid) return;
    setComputing(true);
    setError('');
    setResult(null);
    try {
      const res = await api.post(`/role-fit/${sid}/${bid}`);
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Role-fit computation failed');
    } finally {
      setComputing(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Header with ambient glow */}
      <div className="relative">
        <div className="absolute -top-10 -left-10 w-40 h-40 bg-cyan-400/10 rounded-full blur-3xl pointer-events-none" />
        <h1 className="text-2xl font-bold text-white relative">Role-Fit Compute</h1>
        <p className="text-sm text-white/40 mt-1 relative">
          Match a candidate's assessment scores against a role blueprint to compute fit scores.
        </p>
      </div>

      {/* Input Card */}
      <Card className="bg-white/[0.03] border-white/[0.06]">
        <CardHeader className="border-b border-white/[0.06]">
          <CardTitle className="text-white flex items-center gap-2">
            <span className="text-white/30">&#9672;</span>
            Compute Parameters
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="rf-session" className="text-white/50">Session ID</Label>
              <Input
                id="rf-session"
                placeholder="Enter scored session UUID..."
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/20"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/50">Blueprint</Label>
              {blueprints.length > 0 ? (
                <Select value={selectedBlueprint} onValueChange={setSelectedBlueprint}>
                  <SelectTrigger className="bg-white/[0.04] border-white/[0.08]">
                    <SelectValue placeholder="Select a blueprint..." />
                  </SelectTrigger>
                  <SelectContent>
                    {blueprints.map((bp) => (
                      <SelectItem key={bp.id} value={String(bp.id)}>
                        {bp.role_title} ({bp.blueprint_code}) — {bp.approval_status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  placeholder={loadingBp ? 'Loading blueprints...' : 'Enter blueprint ID...'}
                  value={selectedBlueprint}
                  onChange={(e) => setSelectedBlueprint(e.target.value)}
                  disabled={loadingBp}
                  className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/20"
                />
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              onClick={handleCompute}
              disabled={computing || !sessionId.trim() || !selectedBlueprint.trim()}
              className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
            >
              {computing ? 'Computing...' : 'Compute Role-Fit'}
            </Button>
          </div>

          {error && (
            <div className="rounded-md bg-rose-400/10 border border-rose-400/20 p-3 text-sm text-rose-400">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results */}
      {result && (
        <div className="space-y-6 animate-in fade-in duration-500">
          {/* Prerequisites */}
          {result.prerequisites_failed && (
            <Card className="bg-rose-400/5 border-rose-400/20">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <span className="text-rose-400 text-lg">&#9888;</span>
                  <div>
                    <p className="text-sm font-medium text-rose-400">Prerequisites Not Met</p>
                    <p className="text-xs text-rose-400/70 mt-1">
                      {result.prerequisite_reason || 'One or more prerequisite conditions were not satisfied.'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Overall Fit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="bg-white/[0.03] border-white/[0.06] hover:border-cyan-400/20 hover:bg-cyan-400/5 transition-all duration-300">
              <CardContent className="pt-6 text-center">
                <p className="text-xs text-white/30 uppercase tracking-wider mb-2">Overall Fit Score</p>
                <p className="text-5xl font-bold font-mono text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
                  {result.overall_fit_score != null ? result.overall_fit_score.toFixed(2) : result.fit_score != null ? result.fit_score.toFixed(2) : '--'}
                </p>
                <div className="mt-3">
                  <FitBadge band={result.fit_band || result.overall_fit_band} />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/[0.03] border-white/[0.06]">
              <CardContent className="pt-6">
                <p className="text-xs text-white/30 uppercase tracking-wider mb-4">Fit Details</p>
                <div className="space-y-3">
                  {result.role_title && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-white/40">Role</span>
                      <span className="text-sm text-white/70">{result.role_title}</span>
                    </div>
                  )}
                  {result.blueprint_code && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-white/40">Blueprint</span>
                      <span className="text-sm font-mono text-white/50">{result.blueprint_code}</span>
                    </div>
                  )}
                  {result.dimensions_matched != null && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-white/40">Dimensions Matched</span>
                      <span className="text-sm font-mono text-white/60">{result.dimensions_matched}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Per-dimension fit bars */}
          {result.dimension_fits && Object.keys(result.dimension_fits).length > 0 && (
            <Card className="bg-white/[0.03] border-white/[0.06]">
              <CardHeader className="border-b border-white/[0.06]">
                <CardTitle className="text-white text-base">Per-Dimension Fit</CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-4">
                {Object.entries(result.dimension_fits).map(([dim, data]) => {
                  const score = typeof data === 'number' ? data : data?.fit_score ?? data?.score ?? 0;
                  return <FitBar key={dim} label={dim} score={score} />;
                })}
              </CardContent>
            </Card>
          )}

          {/* Raw Response */}
          <details className="group">
            <summary className="cursor-pointer text-xs text-white/20 hover:text-white/40 transition-colors">
              Show raw response
            </summary>
            <pre className="mt-3 rounded-lg bg-white/[0.02] border border-white/[0.06] p-4 text-xs text-white/40 overflow-auto max-h-64 font-mono">
              {JSON.stringify(result, null, 2)}
            </pre>
          </details>
        </div>
      )}

      {/* Empty state */}
      {!result && !error && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-4">
            <span className="text-2xl text-white/20">&#9672;</span>
          </div>
          <p className="text-sm text-white/40 max-w-md">
            Select a scored session and a validated role blueprint above, then click Compute to generate the role-fit analysis.
          </p>
        </div>
      )}
    </div>
  );
}
