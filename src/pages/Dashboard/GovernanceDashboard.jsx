import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api, { API_ROOT_URL } from '@/lib/http';

/* ── Static governance configuration ── */
const V1_RULES = [
  { ruleKey: 'p1Rule', detailKey: 'p1Detail', color: '#fb7185' },
  { ruleKey: 'p2Rule', detailKey: 'p2Detail', color: '#34d399' },
  { ruleKey: 'p3Rule', detailKey: 'p3Detail', color: '#34d399' },
  { ruleKey: 'p4Rule', detailKey: 'p4Detail', color: '#34d399' },
  { ruleKey: 'p5Rule', detailKey: 'p5Detail', color: '#34d399' },
  { ruleKey: 'p6Rule', detailKey: 'p6Detail', color: '#34d399' },
  { ruleKey: 'p7Rule', detailKey: 'p7Detail', color: '#22d3ee' },
];

const PENDING_REVIEW_STATES = new Set(['under_review', 'reviewed']);

const NON_NEGOTIABLES = [
  'v1Scope',
  'drBlocked',
  'noOmnibus',
  'rolefitBlueprint',
  'auditSev1',
  'consentPerUseCase',
];

export default function GovernanceDashboard() {
  const { t } = useTranslation('dashboard');
  const { user } = useAuth();
  const [systemHealth, setSystemHealth] = useState(null);
  const [pendingReviewCount, setPendingReviewCount] = useState(null);

  useEffect(() => {
    // Check system health (at root, not under /api/v1)
    fetch(`${API_ROOT_URL}/health`)
      .then(r => setSystemHealth(r.ok ? 'ok' : 'error'))
      .catch(() => setSystemHealth('error'));

    // Load blueprints pending review
    api.get('/blueprints').then(r => {
      if (Array.isArray(r.data)) {
        // The API field is approval_status; `status` is kept for older payloads
        const pending = r.data.filter(bp =>
          PENDING_REVIEW_STATES.has(String(bp.approval_status ?? bp.status ?? '').toLowerCase())
        ).length;
        setPendingReviewCount(pending);
      }
    }).catch(() => {});
  }, []);

  return (
    <div className="space-y-8">
      <div className="relative">
        <div className="absolute -top-20 -start-20 w-64 h-64 bg-rose-500/[0.07] rounded-full blur-[100px] pointer-events-none" />
        <div className="relative">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-[0.3em] mb-2">{t('governance.eyebrow')}</p>
          <h1 className="text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
            <Trans
              t={t}
              i18nKey="governance.welcome"
              values={{ name: user?.full_name || '' }}
              components={{ name: <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-pink-400" /> }}
            />
          </h1>
          <p className="text-sm text-[var(--text-primary)]/25 mt-2">{t('governance.subtitle')}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">{t('governance.stats.rulesLabel')}</p>
          <p className="text-3xl font-bold font-mono text-rose-400">7</p>
          <p className="text-xs text-[var(--text-faint)] mt-2">{t('governance.stats.rulesSub')}</p>
        </div>
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">{t('governance.stats.nonNegotiablesLabel')}</p>
          <p className="text-3xl font-bold font-mono text-amber-400">6</p>
          <p className="text-xs text-[var(--text-faint)] mt-2">{t('governance.stats.nonNegotiablesSub')}</p>
        </div>
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">{t('governance.stats.pendingReviewLabel')}</p>
          <p className="text-3xl font-bold font-mono text-violet-400">
            {pendingReviewCount !== null ? pendingReviewCount : '-'}
          </p>
          <p className="text-xs text-[var(--text-faint)] mt-2">{t('governance.stats.pendingReviewSub')}</p>
        </div>
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-2">
            <span className={`w-2 h-2 rounded-full animate-glow-pulse ${systemHealth === 'ok' ? 'bg-emerald-400' : systemHealth === 'error' ? 'bg-rose-400' : 'bg-amber-400'}`}
                  style={{color: systemHealth === 'ok' ? '#34d399' : systemHealth === 'error' ? '#fb7185' : '#fbbf24'}} />
            <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest">{t('governance.stats.complianceLabel')}</p>
          </div>
          <p className={`text-3xl font-bold ${systemHealth === 'ok' ? 'text-emerald-400' : systemHealth === 'error' ? 'text-rose-400' : 'text-amber-400'}`}>
            {systemHealth === 'ok' ? '100%' : systemHealth === 'error' ? t('governance.stats.complianceErrorValue') : t('governance.stats.complianceCheckingValue')}
          </p>
          <p className="text-xs text-[var(--text-faint)] mt-2">
            {systemHealth === 'ok'
              ? t('governance.stats.complianceOk')
              : systemHealth === 'error'
                ? t('governance.stats.complianceError')
                : t('governance.stats.complianceChecking')}
          </p>
        </div>
      </div>

      <div>
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">{t('governance.quickActions')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Link to="/admin/blueprints" className="glass-card p-5 group hover-float">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-rose-400 transition-colors">{t('governance.reviewAssessments')}</p>
                <p className="text-xs text-[var(--text-faint)] mt-1">{t('governance.reviewAssessmentsDesc')}</p>
              </div>
              {pendingReviewCount !== null && pendingReviewCount > 0 && (
                <span className="text-xs font-bold font-mono px-2 py-1 rounded-full bg-violet-400/10 text-violet-400 border border-violet-400/20">
                  {pendingReviewCount}
                </span>
              )}
            </div>
          </Link>
          <Link to="/admin/report-reviews" className="glass-card p-5 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-rose-400 transition-colors">{t('governance.reportReviews')}</p>
            <p className="text-xs text-[var(--text-faint)] mt-1">{t('governance.reportReviewsDesc')}</p>
          </Link>
          <Link to="/admin/governance" className="glass-card p-5 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-rose-400 transition-colors">{t('governance.governanceOverview')}</p>
            <p className="text-xs text-[var(--text-faint)] mt-1">{t('governance.governanceOverviewDesc')}</p>
          </Link>
        </div>
      </div>

      <div className="glass-card p-6">
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">{t('governance.ruleStatusTitle')}</h2>
        <div className="space-y-3">
          {V1_RULES.map((r, i) => (
            <div key={i} className="flex items-center gap-4 p-3 rounded-lg bg-transparent hover:bg-transparent transition-colors">
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: r.color }} />
              <div className="flex-1">
                <p className="text-sm font-medium text-[var(--text-secondary)]">{t(`governance.rules.${r.ruleKey}`)}</p>
                <p className="text-xs text-[var(--text-faint)]">{t(`governance.rules.${r.detailKey}`)}</p>
              </div>
              <span className="text-xs font-mono text-emerald-400 uppercase">{t('governance.ruleStatusActive')}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="glass-card p-6">
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">{t('governance.nonNegotiablesTitle')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {NON_NEGOTIABLES.map((key, i) => (
            <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-transparent">
              <span className="text-rose-400 mt-0.5">&#10022;</span>
              <p className="text-sm text-[var(--text-muted)]">{t(`governance.nonNegotiables.${key}`)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
