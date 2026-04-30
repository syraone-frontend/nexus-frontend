import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { ManualOverrideBanner } from '@/components/ManualOverrideBanner';

const SECONDARY_INDEX_KEYS = {
  social_perceptiveness: 'socialPerceptiveness',
  relational_strategy: 'relationalStrategy',
  interpersonal_resilience: 'interpersonalResilience',
  social_confidence: 'socialConfidence',
  empathic_accuracy: 'empathicAccuracy',
  network_leverage: 'networkLeverage',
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
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${colors[band] || 'bg-transparent text-[var(--text-muted)] border-[var(--divider)]'}`}>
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
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[level] || 'bg-transparent text-[var(--text-muted)]'}`}>
      {level || 'N/A'}
    </span>
  );
}

export default function DomainSixCompute() {
  const { t } = useTranslation('admin');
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
      setError(err.response?.data?.detail || err.message || t('domainSixCompute.errors.computeFailed'));
    } finally {
      setComputing(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <ManualOverrideBanner engine="domain6" />
      <PageHeader title={t('domainSixCompute.title')} subtitle={t('domainSixCompute.subtitle')} glowColor="emerald" />

      {/* Input Card */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9673;</span>
            {t('domainSixCompute.params.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="d6-session" className="text-[var(--text-muted)]">{t('domainSixCompute.params.sessionIdLabel')}</Label>
              <Input
                id="d6-session"
                placeholder={t('domainSixCompute.params.sessionIdPlaceholder')}
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCompute()}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="d6-context" className="text-[var(--text-muted)]">
                {t('domainSixCompute.params.contextIdLabel')} <span className="text-[var(--text-mute2)]">{t('domainSixCompute.params.contextOptional')}</span>
              </Label>
              <Input
                id="d6-context"
                placeholder={t('domainSixCompute.params.contextIdPlaceholder')}
                value={contextId}
                onChange={(e) => setContextId(e.target.value)}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
              <p className="text-xs text-[var(--text-mute2)]">
                {t('domainSixCompute.params.noContextHint')}{' '}
                <Link to="/admin/context-form" className="text-cyan-400 hover:text-cyan-300 underline">
                  {t('domainSixCompute.params.createOne')}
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
              {computing ? t('domainSixCompute.params.computing') : t('domainSixCompute.params.compute')}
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
            <Card className="bg-transparent border-[var(--divider)] hover:border-cyan-400/20 hover:bg-cyan-400/5 transition-all duration-300">
              <CardContent className="pt-6 text-center">
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-2">{t('domainSixCompute.scores.caiScore')}</p>
                <p className="text-4xl font-bold font-mono text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
                  {result.cai_score != null ? result.cai_score.toFixed(2) : '--'}
                </p>
                <div className="mt-2">
                  <ScoreBand band={result.cai_band} />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-transparent border-[var(--divider)] hover:border-violet-400/20 hover:bg-violet-400/5 transition-all duration-300">
              <CardContent className="pt-6 text-center">
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-2">{t('domainSixCompute.scores.diiScore')}</p>
                <p className="text-4xl font-bold font-mono text-violet-400">
                  {result.dii_score != null ? result.dii_score.toFixed(2) : '--'}
                </p>
                <p className="text-xs text-[var(--text-faint)] mt-2">{t('domainSixCompute.scores.diiSubtitle')}</p>
              </CardContent>
            </Card>

            <Card className="bg-transparent border-[var(--divider)] hover:border-amber-400/20 hover:bg-amber-400/5 transition-all duration-300">
              <CardContent className="pt-6 text-center">
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-2">{t('domainSixCompute.scores.confidence')}</p>
                <div className="flex items-center justify-center mt-2">
                  <ConfidenceBadge level={result.confidence_level || result.confidence_band} />
                </div>
                <p className="text-xs text-[var(--text-mute2)] mt-3">{t('domainSixCompute.scores.confidenceSubtitle')}</p>
              </CardContent>
            </Card>
          </div>

          {/* Secondary Indices */}
          <Card className="bg-transparent border-[var(--divider)]">
            <CardHeader className="border-b border-[var(--divider)]">
              <CardTitle className="text-[var(--text-primary)] text-base">{t('domainSixCompute.secondary.heading')}</CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              {result.secondary_indices && Object.keys(result.secondary_indices).length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Object.entries(result.secondary_indices).map(([key, value], idx) => {
                    const labelKey = SECONDARY_INDEX_KEYS[key];
                    const label = labelKey
                      ? t(`domainSixCompute.secondary.labels.${labelKey}`)
                      : key.replace(/_/g, ' ');
                    return (
                      <div
                        key={key}
                        className="rounded-xl border border-[var(--divider)] bg-transparent p-4 hover:bg-transparent transition-all duration-200"
                        style={{ animationDelay: `${idx * 60}ms` }}
                      >
                        <p className="text-xs text-[var(--text-faint)] mb-1">{label}</p>
                        <p className="text-2xl font-bold font-mono text-[var(--text-primary)]">
                          {typeof value === 'number' ? value.toFixed(2) : typeof value === 'object' && value?.score != null ? value.score.toFixed(2) : '--'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-16 h-16 rounded-2xl bg-transparent border border-[var(--divider)] flex items-center justify-center mb-4">
                    <span className="text-2xl text-[var(--text-mute2)]">&#9673;</span>
                  </div>
                  <p className="text-sm text-[var(--text-faint)]">{t('domainSixCompute.secondary.empty')}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Raw Response */}
          <details className="group">
            <summary className="cursor-pointer text-xs text-[var(--text-mute2)] hover:text-[var(--text-faint)] transition-colors">
              {t('domainSixCompute.rawResponse')}
            </summary>
            <pre className="mt-3 rounded-lg bg-transparent border border-[var(--divider)] p-4 text-xs text-[var(--text-faint)] overflow-auto max-h-64 font-mono">
              {JSON.stringify(result, null, 2)}
            </pre>
          </details>
        </div>
      )}

      {/* Empty state when no result */}
      {!result && !error && (
        <EmptyState icon="\u25C9" title={t('domainSixCompute.empty.title')} description={t('domainSixCompute.empty.description')} />
      )}
    </div>
  );
}
