import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/http';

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
      <div className="relative">
        <div className="absolute -top-20 -start-20 w-64 h-64 bg-sky-500/[0.07] rounded-full blur-[100px] pointer-events-none" />
        <div className="relative">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-[0.3em] mb-2">{t('analyticsMini.eyebrow')}</p>
          <h1 className="text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
            <Trans
              t={t}
              i18nKey="analyticsMini.welcome"
              values={{ name: user?.full_name || '' }}
              components={{ name: <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 to-blue-400" /> }}
            />
          </h1>
          <p className="text-sm text-[var(--text-primary)]/25 mt-2">{t('analyticsMini.subtitle')}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">{t('analyticsMini.stats.sessions')}</p>
          <p className="text-3xl font-bold font-mono text-sky-400">{sessions?.total_sessions ?? '—'}</p>
        </div>
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">{t('analyticsMini.stats.avgCompletion')}</p>
          <p className="text-3xl font-bold font-mono text-emerald-400">
            {sessions ? `${((sessions.avg_completion_ratio || 0) * 100).toFixed(0)}%` : '—'}
          </p>
        </div>
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">{t('analyticsMini.stats.qcFlags')}</p>
          <p className="text-3xl font-bold font-mono text-amber-400">{qc?.total_flags ?? '—'}</p>
        </div>
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">{t('analyticsMini.stats.confidenceBands')}</p>
          <p className="text-3xl font-bold font-mono text-violet-400">{Object.keys(confidence).length || '—'}</p>
        </div>
      </div>

      {Object.keys(confidence).length > 0 && (
        <div className="glass-card p-6">
          <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">{t('analyticsMini.confidenceTitle')}</h2>
          <div className="flex flex-wrap gap-4">
            {Object.entries(confidence).map(([band, count]) => {
              const colors = { HIGH: '#34d399', MODERATE: '#fbbf24', LOW: '#fb923c', UNACCEPTABLE: '#fb7185' };
              const labelKey = CONFIDENCE_I18N[band];
              const label = labelKey ? t(labelKey, { defaultValue: band }) : band;
              return (
                <div key={band} className="flex items-center gap-3 p-3 rounded-lg bg-transparent border border-[var(--divider)]">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: colors[band] || '#666' }} />
                  <span className="text-sm text-[var(--text-muted)]">{label}</span>
                  <span className="text-sm font-mono font-bold text-[var(--text-primary)]">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">{t('analyticsMini.deepDive')}</h2>
        <Link to="/admin/analytics" className="glass-card p-5 block group hover-float">
          <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-sky-400 transition-colors">{t('analyticsMini.openFullDashboard')}</p>
          <p className="text-xs text-[var(--text-faint)] mt-1">{t('analyticsMini.openFullDashboardDesc')}</p>
        </Link>
      </div>
    </div>
  );
}
