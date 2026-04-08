import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

const SECONDARY_INDEX_LABELS = {
  social_perceptiveness: 'Social Perceptiveness',
  relational_strategy: 'Relational Strategy',
  interpersonal_resilience: 'Interpersonal Resilience',
  social_confidence: 'Social Confidence',
  empathic_accuracy: 'Empathic Accuracy',
  network_leverage: 'Network Leverage',
};

function ScoreBand({ band }) {
  const colors = {
    HIGH: 'bg-emerald-400/10 text-emerald-400 border-emerald-400/20',
    ABOVE_AVERAGE: 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20',
    AVERAGE: 'bg-amber-400/10 text-amber-400 border-amber-400/20',
    BELOW_AVERAGE: 'bg-orange-400/10 text-orange-400 border-orange-400/20',
    LOW: 'bg-rose-400/10 text-rose-400 border-rose-400/20',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${colors[band] || 'bg-white/[0.06] text-white/50 border-white/[0.08]'}`}>
      {band || 'N/A'}
    </span>
  );
}

function ConfidenceBadge({ level }) {
  const colors = {
    HIGH: 'bg-emerald-400/10 text-emerald-400',
    MODERATE: 'bg-amber-400/10 text-amber-400',
    LOW: 'bg-orange-400/10 text-orange-400',
    UNACCEPTABLE: 'bg-rose-400/10 text-rose-400',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[level] || 'bg-white/[0.06] text-white/50'}`}>
      {level || 'N/A'}
    </span>
  );
}

export default function DomainSixCompute() {
  const [sessionId, setSessionId] = useState('');
  const [contextId, setContextId] = useState('');
  const [computing, setComputing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleCompute = async () => {
    const sid = sessionId.trim();
    if (!sid) return;
    setComputing(true);
    setError('');
    setResult(null);
    try {
      const params = {};
      if (contextId.trim()) params.context_id = contextId.trim();
      const res = await api.post(`/scoring/sessions/${sid}/domain6`, params);
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Domain 6 computation failed');
    } finally {
      setComputing(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Header with ambient glow */}
      <div className="relative">
        <div className="absolute -top-10 -left-10 w-40 h-40 bg-emerald-400/10 rounded-full blur-3xl pointer-events-none" />
        <h1 className="text-2xl font-bold text-white relative">Domain 6 Compute</h1>
        <p className="text-sm text-white/40 mt-1 relative">
          Compute the Composite Adaptive Index (CAI) and secondary indices for Domain 6 — Social & Relational Intelligence.
        </p>
      </div>

      {/* Input Card */}
      <Card className="bg-white/[0.03] border-white/[0.06]">
        <CardHeader className="border-b border-white/[0.06]">
          <CardTitle className="text-white flex items-center gap-2">
            <span className="text-white/30">&#9673;</span>
            Compute Parameters
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="d6-session" className="text-white/50">Session ID</Label>
              <Input
                id="d6-session"
                placeholder="Enter completed session UUID..."
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCompute()}
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/20"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="d6-context" className="text-white/50">
                Context ID <span className="text-white/20">(optional)</span>
              </Label>
              <Input
                id="d6-context"
                placeholder="Enter context UUID or leave blank..."
                value={contextId}
                onChange={(e) => setContextId(e.target.value)}
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/20"
              />
              <p className="text-xs text-white/20">
                No context yet?{' '}
                <Link to="/admin/context-form" className="text-cyan-400 hover:text-cyan-300 underline">
                  Create one here
                </Link>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              onClick={handleCompute}
              disabled={computing || !sessionId.trim()}
              className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
            >
              {computing ? 'Computing...' : 'Compute Domain 6'}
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
          {/* Primary Scores */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="bg-white/[0.03] border-white/[0.06] hover:border-cyan-400/20 hover:bg-cyan-400/5 transition-all duration-300">
              <CardContent className="pt-6 text-center">
                <p className="text-xs text-white/30 uppercase tracking-wider mb-2">CAI Score</p>
                <p className="text-4xl font-bold font-mono text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
                  {result.cai_score != null ? result.cai_score.toFixed(2) : '--'}
                </p>
                <div className="mt-2">
                  <ScoreBand band={result.cai_band} />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/[0.03] border-white/[0.06] hover:border-violet-400/20 hover:bg-violet-400/5 transition-all duration-300">
              <CardContent className="pt-6 text-center">
                <p className="text-xs text-white/30 uppercase tracking-wider mb-2">DII Score</p>
                <p className="text-4xl font-bold font-mono text-violet-400">
                  {result.dii_score != null ? result.dii_score.toFixed(2) : '--'}
                </p>
                <p className="text-xs text-white/30 mt-2">Developmental Integration Index</p>
              </CardContent>
            </Card>

            <Card className="bg-white/[0.03] border-white/[0.06] hover:border-amber-400/20 hover:bg-amber-400/5 transition-all duration-300">
              <CardContent className="pt-6 text-center">
                <p className="text-xs text-white/30 uppercase tracking-wider mb-2">Confidence</p>
                <div className="flex items-center justify-center mt-2">
                  <ConfidenceBadge level={result.confidence_level || result.confidence_band} />
                </div>
                <p className="text-xs text-white/20 mt-3">Data quality assessment</p>
              </CardContent>
            </Card>
          </div>

          {/* Secondary Indices */}
          <Card className="bg-white/[0.03] border-white/[0.06]">
            <CardHeader className="border-b border-white/[0.06]">
              <CardTitle className="text-white text-base">Secondary Indices</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              {result.secondary_indices && Object.keys(result.secondary_indices).length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Object.entries(result.secondary_indices).map(([key, value], idx) => (
                    <div
                      key={key}
                      className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 hover:bg-white/[0.04] transition-all duration-200"
                      style={{ animationDelay: `${idx * 60}ms` }}
                    >
                      <p className="text-xs text-white/40 mb-1">
                        {SECONDARY_INDEX_LABELS[key] || key.replace(/_/g, ' ')}
                      </p>
                      <p className="text-2xl font-bold font-mono text-white">
                        {typeof value === 'number' ? value.toFixed(2) : typeof value === 'object' && value?.score != null ? value.score.toFixed(2) : '--'}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-4">
                    <span className="text-2xl text-white/20">&#9673;</span>
                  </div>
                  <p className="text-sm text-white/40">No secondary indices returned.</p>
                </div>
              )}
            </CardContent>
          </Card>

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

      {/* Empty state when no result */}
      {!result && !error && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-4">
            <span className="text-2xl text-white/20">&#9673;</span>
          </div>
          <p className="text-sm text-white/40 max-w-md">
            Enter a completed session ID above to compute Domain 6 scores. Optionally provide a context for contextual weighting.
          </p>
        </div>
      )}
    </div>
  );
}
