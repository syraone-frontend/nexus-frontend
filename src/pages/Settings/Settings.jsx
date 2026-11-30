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

// Syra look (DESIGN §9): glass panes, status dots (good / butter / bad), neutral rows.
const CARD = 'glass-card gap-0 py-0 ring-0';
const CARD_HEAD = 'px-[18px] pt-[18px] pb-[14px] border-b border-sy-line';
const CARD_TITLE = 'text-[15px] font-semibold tracking-[-0.005em] text-sy-text flex items-center gap-2';
const CARD_BODY = 'p-[18px] pt-5';
const GROUP_LABEL = 'section-label mb-3';
const ROW = 'flex items-center justify-between gap-4 py-3 border-b border-sy-line';
const ROW_LAST = 'flex items-center justify-between gap-4 py-3';
const ROW_KEY = 'text-sm text-sy-muted';
const ROW_VAL = 'text-sm font-semibold text-sy-text text-end';
const DOT = 'w-[7px] h-[7px] rounded-full shrink-0';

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
      <Card className={CARD}>
        <CardHeader className={`${CARD_HEAD} flex flex-row items-center justify-between`}>
          <CardTitle className={CARD_TITLE}>
            <span className="text-sy-muted" aria-hidden="true">{'\u25C8'}</span>
            {t('settings.platformHealth.heading')}
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={checkHealth}
            disabled={healthLoading}
            className="neu-btn min-h-[34px] px-3.5 text-[12.5px] [html[lang=ar]_&]:text-[14px]"
          >
            {healthLoading ? t('settings.platformHealth.checking') : t('settings.platformHealth.refresh')}
          </Button>
        </CardHeader>
        <CardContent className={CARD_BODY}>
          {healthError ? (
            <div className="flex items-center gap-3">
              <span className={`${DOT} bg-sy-bad`} aria-hidden="true" />
              <span className="text-sm font-semibold text-sy-bad">{healthError}</span>
            </div>
          ) : healthLoading ? (
            <div className="flex items-center gap-3">
              <div className={`${DOT} bg-sy-butter animate-pulse`} aria-hidden="true" />
              <span className="text-sm text-sy-muted">{t('settings.platformHealth.checkingFull')}</span>
            </div>
          ) : health ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted mb-1.5">{t('settings.platformHealth.apiStatus')}</p>
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className={`${DOT} ${health.status === 'healthy' || health.status === 'ok' ? 'bg-sy-good' : 'bg-sy-bad'}`} />
                  <span className="text-sm font-semibold text-sy-text">{health.status ? healthStatusLabel(t, health.status) : t('settings.platformHealth.unknown')}</span>
                </div>
              </div>
              <div>
                <p className="text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted mb-1.5">{t('settings.platformHealth.database')}</p>
                <div className="flex items-center gap-2">
                  <span aria-hidden="true" className={`${DOT} ${health.database === 'connected' || health.db_status === 'ok' ? 'bg-sy-good' : 'bg-sy-butter'}`} />
                  <span className="text-sm font-semibold text-sy-text">
                    {(health.database || health.db_status)
                      ? healthStatusLabel(t, health.database || health.db_status)
                      : t('settings.platformHealth.notAvailable')}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted mb-1.5">{t('settings.platformHealth.version')}</p>
                <span className="text-sm font-semibold text-sy-text tabular-nums">{health.version || health.api_version || 'V1'}</span>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* V1 Configuration */}
      <Card className={CARD}>
        <CardHeader className={CARD_HEAD}>
          <CardTitle className={CARD_TITLE}>
            <span className="text-sy-muted" aria-hidden="true">{'\u2699'}</span>
            {t('settings.v1Configuration.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className={`${CARD_BODY} space-y-6`}>
          {/* Active Domains */}
          <div>
            <p className={GROUP_LABEL}>{t('settings.v1Configuration.assessmentDomains')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ACTIVE_DOMAINS.map((d) => (
                <div
                  key={d.id}
                  className={`rounded-[18px] p-3.5 ${
                    d.status === 'active'
                      ? 'bg-sy-glass-2 border border-sy-rim'
                      : 'bg-sy-well border border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-sm font-semibold tabular-nums ${d.status === 'active' ? 'text-sy-text' : 'text-sy-muted'}`}>{d.id}</span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-sy-well px-2.5 py-0.5 text-xs font-semibold text-sy-text">
                      <span aria-hidden="true" className={`${DOT} ${d.status === 'active' ? 'bg-[var(--sy-pine-ink)]' : 'bg-sy-faint'}`} />
                      {d.status === 'active' ? t('settings.v1Configuration.active') : t('settings.v1Configuration.phase2')}
                    </span>
                  </div>
                  <p className="text-xs text-sy-muted mt-1">{t(`glossary:domain.${d.id.toLowerCase()}`)}</p>
                </div>
              ))}
            </div>
          </div>

          <Separator className="bg-sy-line" />

          {/* Use Cases */}
          <div>
            <p className={GROUP_LABEL}>{t('settings.v1Configuration.supportedUseCases')}</p>
            <div className="flex flex-wrap gap-2">
              {v1Config.use_cases.map((uc) => (
                <span
                  key={uc}
                  className="inline-flex items-center rounded-full border border-sy-line-2 bg-sy-glass-2 px-3 py-1.5 text-xs font-semibold text-sy-text"
                >
                  {glossaryLabel(t, 'useCase', uc)}
                </span>
              ))}
            </div>
          </div>

          <Separator className="bg-sy-line" />

          {/* Governance */}
          <div>
            <p className={GROUP_LABEL}>{t('settings.v1Configuration.governanceRules')}</p>
            <div>
              <div className={ROW}>
                <span className={ROW_KEY}>{t('settings.v1Configuration.minimumCompletionRatio')}</span>
                {/* validity_resolver: completion_ratio < 0.85 is INCOMPLETE (PRD §6.1) */}
                <span className={`${ROW_VAL} tabular-nums`}>{Math.round(v1Config.min_completion_ratio * 100)}%</span>
              </div>
              <div className={ROW}>
                <span className={ROW_KEY}>{t('settings.v1Configuration.confidenceThreshold')}</span>
                <span className={`${ROW_VAL} tabular-nums`}>{t('settings.v1Configuration.moderate')}</span>
              </div>
              <div className={ROW}>
                <span className={ROW_KEY}>{t('settings.v1Configuration.missingValuePolicy')}</span>
                <span className={ROW_VAL}>{t('settings.v1Configuration.flagMeanImputation')}</span>
              </div>
              <div className={ROW_LAST}>
                <span className={ROW_KEY}>{t('settings.v1Configuration.outputStateResolution')}</span>
                <span className={ROW_VAL}>{t('settings.v1Configuration.fourLevelStates')}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Retention */}
      <Card className={CARD}>
        <CardHeader className={CARD_HEAD}>
          <CardTitle className={CARD_TITLE}>
            <span className="text-sy-muted" aria-hidden="true">{'\u25A9'}</span>
            {t('settings.dataRetention.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className={CARD_BODY}>
          <div>
            <div className={ROW}>
              <span className={ROW_KEY}>{t('settings.dataRetention.assessmentData')}</span>
              <span className={ROW_VAL}>{t('settings.dataRetention.assessmentDataValue', { months: v1Config.retention.data_months, days: v1Config.retention.deletion_request_days })}</span>
            </div>
            <div className={ROW}>
              <span className={ROW_KEY}>{t('settings.dataRetention.scoringRuns')}</span>
              <span className={ROW_VAL}>{t('settings.dataRetention.scoringRunsValue')}</span>
            </div>
            <div className={ROW}>
              <span className={ROW_KEY}>{t('settings.dataRetention.reports')}</span>
              <span className={ROW_VAL}>{t('settings.dataRetention.reportsValue')}</span>
            </div>
            <div className={ROW_LAST}>
              <span className={ROW_KEY}>{t('settings.dataRetention.sessionTokens')}</span>
              <span className={ROW_VAL}>{t('settings.dataRetention.sessionTokensValue')}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* API Documentation */}
      <Card className={CARD}>
        <CardHeader className={CARD_HEAD}>
          <CardTitle className={CARD_TITLE}>
            <span className="text-sy-muted" aria-hidden="true">{'\u2630'}</span>
            {t('settings.apiDocumentation.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className={CARD_BODY}>
          <p className="text-sm text-sy-muted mb-4">
            {t('settings.apiDocumentation.description')}
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href={`${API_ROOT_URL}/docs`}
              target="_blank"
              rel="noopener noreferrer"
              className="neu-btn neu-btn-primary"
            >
              {t('settings.apiDocumentation.swaggerUI')}
              <span aria-hidden="true">{'\u2197'}</span>
            </a>
            <a
              href={`${API_ROOT_URL}/redoc`}
              target="_blank"
              rel="noopener noreferrer"
              className="neu-btn"
            >
              {t('settings.apiDocumentation.redoc')}
              <span className="text-sy-muted" aria-hidden="true">{'\u2197'}</span>
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
