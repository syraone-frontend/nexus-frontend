import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/http';
import { CONFIDENCE, TONE } from '@/lib/chartTheme';

export default function AnalyticsDashboardMini() {
  const { t } = useTranslation(['dashboard', 'glossary']);
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    api.get('/analytics/overview').then(r => setOverview(r.data)).catch(() => {});
  }, []);

  const sessions = overview?.sessions;
  const qc = overview?.qc;
  const confidence = overview?.confidence_distribution || {};

  // Map raw confidence band keys to glossary i18n keys.
  const CONFIDENCE_I18N = {
    HIGH: 'glossary:confidence.high',
    MODERATE: 'glossary:confidence.moderate',
    LOW: 'glossary:confidence.low',
    UNACCEPTABLE: 'glossary:confidence.unacceptable',
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="section-label mb-2">{t('analyticsMini.eyebrow')}</p>
        <h1 className="text-[clamp(28px,2.6vw,38px)] font-semibold leading-[1.04] tracking-[-0.025em] text-[var(--sy-text)]">
          <Trans
            t={t}
            i18nKey="analyticsMini.welcome"
            values={{ name: user?.full_name || '' }}
            components={{ name: <span className="text-[var(--sy-muted)]" /> }}
          />
        </h1>
        <p className="text-[13.5px] text-[var(--sy-muted)] mt-2">{t('analyticsMini.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <MiniStat dot={TONE.ink} label={t('analyticsMini.stats.sessions')} value={sessions?.total_sessions ?? '—'} />
        <MiniStat
          dot={TONE.pine}
          label={t('analyticsMini.stats.avgCompletion')}
          value={sessions ? `${((sessions.avg_completion_ratio || 0) * 100).toFixed(0)}%` : '—'}
        />
        <MiniStat dot="var(--sy-butter)" label={t('analyticsMini.stats.qcFlags')} value={qc?.total_flags ?? '—'} />
        <MiniStat dot={TONE.faint} label={t('analyticsMini.stats.confidenceBands')} value={Object.keys(confidence).length || '—'} />
      </div>

      {Object.keys(confidence).length > 0 && (
        <div className="glass-card p-5">
          <h2 className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)] mb-4">{t('analyticsMini.confidenceTitle')}</h2>
          <div className="flex flex-wrap gap-3">
            {Object.entries(confidence).map(([band, count]) => {
              // Neutral confidence scale: never red/green on results
              const colors = {
                HIGH: CONFIDENCE.high,
                MODERATE: CONFIDENCE.moderate,
                LOW: CONFIDENCE.low,
                UNACCEPTABLE: 'color-mix(in srgb, var(--sy-conf-low) 45%, transparent)',
              };
              const labelKey = CONFIDENCE_I18N[band];
              const label = labelKey ? t(labelKey, { defaultValue: band }) : band;
              return (
                <div key={band} className="flex items-center gap-2.5 rounded-full bg-[var(--sy-well)] px-3.5 py-2">
                  <span aria-hidden="true" className="w-2 h-2 rounded-full" style={{ backgroundColor: colors[band] || TONE.faint }} />
                  <span className="text-[13px] text-[var(--sy-text)]">{label}</span>
                  <span className="text-[13px] font-semibold text-[var(--sy-text)] tabular-nums">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <h2 className="section-label mb-3">{t('analyticsMini.deepDive')}</h2>
        <Link to="/admin/analytics" className="glass-card group flex items-center justify-between gap-4 p-5 transition-colors hover:bg-[var(--sy-glass-2)]">
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)]">{t('analyticsMini.openFullDashboard')}</span>
            <span className="block text-[13px] text-[var(--sy-muted)] mt-1">{t('analyticsMini.openFullDashboardDesc')}</span>
          </span>
          <span aria-hidden="true" className="shrink-0 text-[var(--sy-muted)] transition-transform group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1">&rarr;</span>
        </Link>
      </div>
    </div>
  );
}

function MiniStat({ dot, label, value }) {
  return (
    <div className="glass-card p-5">
      <p className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--sy-muted)] mb-2">
        <span aria-hidden="true" className="w-2 h-2 shrink-0 rounded-full" style={{ background: dot }} />
        {label}
      </p>
      <p className="text-[clamp(26px,2.6vw,32px)] font-semibold leading-none tracking-[-0.03em] text-[var(--sy-text)] tabular-nums">{value}</p>
    </div>
  );
}
