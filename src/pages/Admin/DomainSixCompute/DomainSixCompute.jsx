import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { translateError } from '@/lib/http';
import { computeDomain6, getDomain6Scores } from '@/api/scoring';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { ManualOverrideBanner } from '@/components/ManualOverrideBanner';
import Domain6Results from '@/components/scoring/Domain6Results';

const INPUT_CLS = 'bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]';

/**
 * Domain 6 compute (POST /domain6/compute, which needs both a session and a
 * context) and latest-results lookup (GET /domain6/{session_id}/scores).
 * Backend allows admin + assessor.
 */
export default function DomainSixCompute() {
  const { t } = useTranslation('admin');
  const [sessionId, setSessionId] = useState('');
  const [contextId, setContextId] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const sid = sessionId.trim();
  const cid = contextId.trim();

  async function run(kind) {
    if (!sid || (kind === 'compute' && !cid)) return;
    setBusy(kind);
    setError('');
    setResult(null);
    try {
      setResult(kind === 'compute' ? await computeDomain6(sid, cid) : await getDomain6Scores(sid));
    } catch (err) {
      setError(translateError(err));
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="space-y-8 max-w-5xl">
      <ManualOverrideBanner engine="domain6" />
      <PageHeader title={t('domainSixCompute.title')} subtitle={t('w3Scoring.d6Page.subtitle')} glowColor="emerald" />

      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)]">{t('domainSixCompute.params.heading')}</CardTitle>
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
                className={INPUT_CLS}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="d6-context" className="text-[var(--text-muted)]">{t('domainSixCompute.params.contextIdLabel')}</Label>
              <Input
                id="d6-context"
                placeholder={t('w3Scoring.d6Page.contextPlaceholder')}
                value={contextId}
                onChange={(e) => setContextId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && run('compute')}
                className={INPUT_CLS}
              />
              <p className="text-xs text-[var(--text-mute2)]">
                {t('domainSixCompute.params.noContextHint')}{' '}
                <Link to="/admin/context-form" className="text-cyan-400 hover:text-cyan-300 underline">
                  {t('domainSixCompute.params.createOne')}
                </Link>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => run('compute')} disabled={!!busy || !sid || !cid}>
              {busy === 'compute' ? t('domainSixCompute.params.computing') : t('domainSixCompute.params.compute')}
            </Button>
            <Button variant="outline" onClick={() => run('latest')} disabled={!!busy || !sid}>
              {busy === 'latest' ? t('w3Scoring.d6.loading') : t('w3Scoring.d6Page.loadLatest')}
            </Button>
          </div>
          <p className="text-xs text-[var(--text-mute2)]">{t('w3Scoring.d6Page.contextRequired')}</p>

          {error && (
            <div role="alert" className="rounded-md bg-rose-400/10 border border-rose-400/20 p-3 text-sm text-rose-400">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {result && (
        <Card className="bg-transparent border-[var(--divider)]">
          <CardHeader className="border-b border-[var(--divider)]">
            <CardTitle className="text-[var(--text-primary)] text-base">{t('w3Scoring.d6.heading')}</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <Domain6Results data={result} />
          </CardContent>
        </Card>
      )}

      {!result && !error && (
        <EmptyState icon="◉" title={t('domainSixCompute.empty.title')} description={t('w3Scoring.d6Page.emptyDescription')} />
      )}
    </div>
  );
}
