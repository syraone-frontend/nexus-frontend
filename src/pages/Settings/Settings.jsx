import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import api, { API_ROOT_URL } from '@/lib/http';
import { glossaryLabel } from '@/i18n/enumLabel';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import PageHeader from '@/components/common/PageHeader';

// Canonical enterprise domain names (glossary:domain.*), the ones reports and
// the intake use (PRD §10).
// V1 scope: D3 and D5 are Phase 2.
const ACTIVE_DOMAINS = [
  { id: 'D1', key: 'personality', status: 'active' },
  { id: 'D2', key: 'cognitive', status: 'active' },
  { id: 'D3', key: 'values', status: 'phase_2' },
  { id: 'D4', key: 'leadership', status: 'active' },
  { id: 'D5', key: 'resilience', status: 'phase_2' },
  { id: 'D6', key: 'social', status: 'active' },
];

// V1 use cases (PRD §0.4): developmental and hiring support on a validated blueprint only
const USE_CASES = ['developmental', 'hiring_support_validated_blueprint'];

// Fallback until GET /admin/v1-config answers; the backend is the source.
const DEFAULT_V1_CONFIG = {
  use_cases: USE_CASES,
  min_completion_ratio: 0.85,
  retention: { data_months: 24, audit_months: 36, deletion_request_days: 30 },
};

// Backend /health returns raw status codes ("ok"/"degraded"/"error"); translate
// them instead of printing the raw code.
function healthStatusLabel(t, value) {
  if (value === 'ok' || value === 'healthy' || value === 'connected') {
    return t('settings.platformHealth.statusOk');
  }
  if (value === 'degraded') return t('settings.platformHealth.statusDegraded');
  if (value === 'error') return t('settings.platformHealth.statusError');
  return value;
}

export default function Settings() {
  const { t } = useTranslation('admin');
  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState('');
  const [v1Config, setV1Config] = useState(DEFAULT_V1_CONFIG);

  useEffect(() => {
    api.get('/admin/v1-config')
      .then((r) => { if (r?.data?.use_cases) setV1Config(r.data); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    checkHealth();
  }, []);

  async function checkHealth() {
    setHealthLoading(true);
    setHealthError('');
    try {
      // /health lives at the API root, not under /api/v1. It answers 503 with
      // the same JSON body when degraded, so read the body whatever the status.
      const res = await fetch(`${API_ROOT_URL}/health`);
      let data = null;
      try { data = await res.json(); } catch { data = null; }
      if (data && typeof data === 'object') setHealth(data);
      else setHealthError(t('settings.platformHealth.couldNotReach'));
    } catch {
      setHealthError(t('settings.platformHealth.couldNotReach'));
    } finally {
      setHealthLoading(false);
    }
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader title={t('settings.heading')} subtitle={t('settings.subtitle')} glowColor="amber" />

      {/* Platform Health */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)] flex flex-row items-center justify-between">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9672;</span>
            {t('settings.platformHealth.heading')}
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={checkHealth}
            disabled={healthLoading}
            className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
          >
            {healthLoading ? t('settings.platformHealth.checking') : t('settings.platformHealth.refresh')}
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          {healthError ? (
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.6)]" />
              <span className="text-sm text-rose-400">{healthError}</span>
            </div>
          ) : healthLoading ? (
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-amber-400 animate-pulse" />
              <span className="text-sm text-[var(--text-faint)]">{t('settings.platformHealth.checkingFull')}</span>
            </div>
          ) : health ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('settings.platformHealth.apiStatus')}</p>
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${health.status === 'healthy' || health.status === 'ok' ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]' : 'bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.6)]'}`} />
                  <span className="text-sm text-[var(--text-secondary)]">{health.status ? healthStatusLabel(t, health.status) : t('settings.platformHealth.unknown')}</span>
                </div>
              </div>
              <div>
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('settings.platformHealth.database')}</p>
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${health.database === 'connected' || health.db_status === 'ok' ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]' : 'bg-amber-400'}`} />
                  <span className="text-sm text-[var(--text-secondary)]">
                    {(health.database || health.db_status)
                      ? healthStatusLabel(t, health.database || health.db_status)
                      : t('settings.platformHealth.notAvailable')}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('settings.platformHealth.version')}</p>
                <span className="text-sm font-mono text-[var(--text-muted)]">{health.version || health.api_version || 'V1'}</span>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* V1 Configuration */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9881;</span>
            {t('settings.v1Configuration.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          {/* Active Domains */}
          <div>
            <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-3">{t('settings.v1Configuration.assessmentDomains')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ACTIVE_DOMAINS.map((d) => (
                <div
                  key={d.id}
                  className={`rounded-lg border p-3 transition-all ${
                    d.status === 'active'
                      ? 'border-emerald-400/20 bg-emerald-400/5'
                      : 'border-[var(--divider)] bg-transparent opacity-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[var(--text-secondary)]">{d.id}</span>
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      d.status === 'active'
                        ? 'bg-emerald-400/10 text-emerald-400'
                        : 'bg-transparent text-[var(--text-faint)]'
                    }`}>
                      {d.status === 'active' ? t('settings.v1Configuration.active') : t('settings.v1Configuration.phase2')}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-faint)] mt-1">{t(`glossary:domain.${d.id.toLowerCase()}`)}</p>
                </div>
              ))}
            </div>
          </div>

          <Separator className="bg-transparent" />

          {/* Use Cases */}
          <div>
            <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-3">{t('settings.v1Configuration.supportedUseCases')}</p>
            <div className="flex flex-wrap gap-2">
              {v1Config.use_cases.map((uc) => (
                <span
                  key={uc}
                  className="inline-flex items-center rounded-lg border border-[var(--divider)] bg-transparent px-3 py-1.5 text-xs text-[var(--text-muted)]"
                >
                  {glossaryLabel(t, 'useCase', uc)}
                </span>
              ))}
            </div>
          </div>

          <Separator className="bg-transparent" />

          {/* Governance */}
          <div>
            <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-3">{t('settings.v1Configuration.governanceRules')}</p>
            <div className="space-y-2">
              <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
                <span className="text-sm text-[var(--text-faint)]">{t('settings.v1Configuration.minimumCompletionRatio')}</span>
                {/* validity_resolver: completion_ratio < 0.85 is INCOMPLETE (PRD §6.1) */}
                <span className="text-sm font-mono text-[var(--text-muted)]">{Math.round(v1Config.min_completion_ratio * 100)}%</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
                <span className="text-sm text-[var(--text-faint)]">{t('settings.v1Configuration.confidenceThreshold')}</span>
                <span className="text-sm font-mono text-[var(--text-muted)]">{t('settings.v1Configuration.moderate')}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
                <span className="text-sm text-[var(--text-faint)]">{t('settings.v1Configuration.missingValuePolicy')}</span>
                <span className="text-sm text-[var(--text-muted)]">{t('settings.v1Configuration.flagMeanImputation')}</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-sm text-[var(--text-faint)]">{t('settings.v1Configuration.outputStateResolution')}</span>
                <span className="text-sm text-[var(--text-muted)]">{t('settings.v1Configuration.fourLevelStates')}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Retention */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9641;</span>
            {t('settings.dataRetention.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
              <span className="text-sm text-[var(--text-faint)]">{t('settings.dataRetention.assessmentData')}</span>
              <span className="text-sm text-[var(--text-muted)]">{t('settings.dataRetention.assessmentDataValue', { months: v1Config.retention.data_months, days: v1Config.retention.deletion_request_days })}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
              <span className="text-sm text-[var(--text-faint)]">{t('settings.dataRetention.scoringRuns')}</span>
              <span className="text-sm text-[var(--text-muted)]">{t('settings.dataRetention.scoringRunsValue')}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
              <span className="text-sm text-[var(--text-faint)]">{t('settings.dataRetention.reports')}</span>
              <span className="text-sm text-[var(--text-muted)]">{t('settings.dataRetention.reportsValue')}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-sm text-[var(--text-faint)]">{t('settings.dataRetention.sessionTokens')}</span>
              <span className="text-sm text-[var(--text-muted)]">{t('settings.dataRetention.sessionTokensValue')}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* API Documentation */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9776;</span>
            {t('settings.apiDocumentation.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <p className="text-sm text-[var(--text-faint)] mb-4">
            {t('settings.apiDocumentation.description')}
          </p>
          <div className="flex gap-3">
            <a
              href={`${API_ROOT_URL}/docs`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/20 bg-cyan-400/5 px-4 py-2.5 text-sm text-cyan-400 hover:bg-cyan-400/10 transition-colors"
            >
              {t('settings.apiDocumentation.swaggerUI')}
              <span className="text-cyan-400/50">&#8599;</span>
            </a>
            <a
              href={`${API_ROOT_URL}/redoc`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--divider)] bg-transparent px-4 py-2.5 text-sm text-[var(--text-muted)] hover:bg-transparent transition-colors"
            >
              {t('settings.apiDocumentation.redoc')}
              <span className="text-[var(--text-faint)]">&#8599;</span>
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
