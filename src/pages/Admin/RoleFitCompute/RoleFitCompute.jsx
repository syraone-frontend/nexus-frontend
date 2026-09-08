import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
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
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { ManualOverrideBanner } from '@/components/ManualOverrideBanner';

const FIT_BAND_COLORS = {
  EXCELLENT: 'bg-emerald-400/10 text-emerald-400 border-emerald-400/20',
  GOOD: 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20',
  ADEQUATE: 'bg-amber-400/10 text-amber-400 border-amber-400/20',
  MARGINAL: 'bg-orange-400/10 text-orange-400 border-orange-400/20',
  POOR: 'bg-rose-400/10 text-rose-400 border-rose-400/20',
};

function FitBadge({ band }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${FIT_BAND_COLORS[band] || 'bg-transparent text-[var(--text-muted)] border-[var(--divider)]'}`}>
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
        <span className="text-xs text-[var(--text-muted)]">{label}</span>
        <span className="text-xs font-mono text-[var(--text-muted)]">{typeof score === 'number' ? score.toFixed(2) : '--'}</span>
      </div>
      <div className="h-2 bg-transparent rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${color} transition-all duration-700 ease-out`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function RoleFitCompute() {
  const { t } = useTranslation('admin');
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
      setError(translateError(err));
    } finally {
      setComputing(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <ManualOverrideBanner engine="rolefit" />
      <PageHeader title={t('roleFitCompute.title')} subtitle={t('roleFitCompute.subtitle')} glowColor="cyan" />

      {/* Input Card */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9672;</span>
            {t('roleFitCompute.params.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="rf-session" className="text-[var(--text-muted)]">{t('roleFitCompute.params.sessionIdLabel')}</Label>
              <Input
                id="rf-session"
                placeholder={t('roleFitCompute.params.sessionIdPlaceholder')}
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[var(--text-muted)]">{t('roleFitCompute.params.assessmentLabel')}</Label>
              {blueprints.length > 0 ? (
                <Select value={selectedBlueprint} onValueChange={setSelectedBlueprint}>
                  <SelectTrigger className="bg-transparent border-[var(--divider)]">
                    <SelectValue placeholder={t('roleFitCompute.params.selectAssessment')}>
                      {(value) => {
                        const bp = blueprints.find((b) => String(b.id) === value);
                        return bp ? `${bp.role_title} (${bp.blueprint_code}) — ${bp.approval_status}` : value;
                      }}
                    </SelectValue>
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
                  placeholder={loadingBp ? t('roleFitCompute.params.loadingBlueprints') : t('roleFitCompute.params.blueprintIdPlaceholder')}
                  value={selectedBlueprint}
                  onChange={(e) => setSelectedBlueprint(e.target.value)}
                  disabled={loadingBp}
                  className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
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
              {computing ? t('roleFitCompute.params.computing') : t('roleFitCompute.params.compute')}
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
                    <p className="text-sm font-medium text-rose-400">{t('roleFitCompute.prerequisites.heading')}</p>
                    <p className="text-xs text-rose-400/70 mt-1">
                      {result.prerequisite_reason || t('roleFitCompute.prerequisites.default')}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Overall Fit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card className="bg-transparent border-[var(--divider)] hover:border-cyan-400/20 hover:bg-cyan-400/5 transition-all duration-300">
              <CardContent className="pt-6 text-center">
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-2">{t('roleFitCompute.overall.heading')}</p>
                <p className="text-5xl font-bold font-mono text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
                  {result.overall_fit_score != null ? result.overall_fit_score.toFixed(2) : result.fit_score != null ? result.fit_score.toFixed(2) : '--'}
                </p>
                <div className="mt-3">
                  <FitBadge band={result.fit_band || result.overall_fit_band} />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-transparent border-[var(--divider)]">
              <CardContent className="pt-6">
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-4">{t('roleFitCompute.overall.detailsHeading')}</p>
                <div className="space-y-3">
                  {result.role_title && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[var(--text-faint)]">{t('roleFitCompute.overall.role')}</span>
                      <span className="text-sm text-[var(--text-secondary)]">{result.role_title}</span>
                    </div>
                  )}
                  {result.blueprint_code && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[var(--text-faint)]">{t('roleFitCompute.overall.assessment')}</span>
                      <span className="text-sm font-mono text-[var(--text-muted)]">{result.blueprint_code}</span>
                    </div>
                  )}
                  {result.dimensions_matched != null && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[var(--text-faint)]">{t('roleFitCompute.overall.dimensionsMatched')}</span>
                      <span className="text-sm font-mono text-[var(--text-muted)]">{result.dimensions_matched}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Per-dimension fit bars */}
          {result.dimension_fits && Object.keys(result.dimension_fits).length > 0 && (
            <Card className="bg-transparent border-[var(--divider)]">
              <CardHeader className="border-b border-[var(--divider)]">
                <CardTitle className="text-[var(--text-primary)] text-base">{t('roleFitCompute.perDimension.heading')}</CardTitle>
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
            <summary className="cursor-pointer text-xs text-[var(--text-mute2)] hover:text-[var(--text-faint)] transition-colors">
              {t('roleFitCompute.rawResponse')}
            </summary>
            <pre className="mt-3 rounded-lg bg-transparent border border-[var(--divider)] p-4 text-xs text-[var(--text-faint)] overflow-auto max-h-64 font-mono">
              {JSON.stringify(result, null, 2)}
            </pre>
          </details>
        </div>
      )}

      {/* Empty state */}
      {!result && !error && (
        <EmptyState icon="◈" title={t('roleFitCompute.empty.title')} description={t('roleFitCompute.empty.description')} />
      )}
    </div>
  );
}
