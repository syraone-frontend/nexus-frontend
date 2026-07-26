import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api, { translateError } from '@/lib/http';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import PageHeader from '@/components/common/PageHeader';

function snakeToCamel(s) {
  if (!s || typeof s !== 'string') return s;
  return s.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

const REPORTABLE_STATUSES = new Set(['completed', 'expired', 'voided']);

export default function CandidateDashboardHome() {
  const { t, i18n } = useTranslation(['dashboard', 'glossary']);
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api.get('/sessions/my/sessions')
      .then(r => setSessions(r.data || []))
      .catch(err => setError(translateError(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingSpinner text={t('candidateHome.loading')} />;

  if (error) {
    return (
      <div className="space-y-8">
        <PageHeader
          eyebrow={t('candidateHome.eyebrow')}
          title={t('candidateHome.welcome', { name: user?.full_name || '' }).trim()}
          subtitle={t('candidateHome.subtitle')}
        />
        <div role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/5 p-6 text-center">
          <p className="text-sm text-[var(--text-secondary)] mb-1">{t('candidateHome.loadError', { defaultValue: "Couldn't load your assessments." })}</p>
          <p className="text-xs text-[var(--text-faint)] mb-4 break-words">{error}</p>
          <button
            type="button"
            onClick={load}
            className="px-3 py-1.5 rounded-md text-[11px] font-semibold text-black"
            style={{ backgroundColor: '#2DB4A5' }}
          >
            {t('candidateHome.retry', { defaultValue: 'Retry' })}
          </button>
        </div>
      </div>
    );
  }

  const pending = sessions.filter(s => ['not_started', 'in_progress', 'paused'].includes(s.status));
  const completed = sessions.filter(s => REPORTABLE_STATUSES.has(s.status));
  const latestPending = pending[0];

  const useCaseLabel = (uc) =>
    uc ? t(`glossary:useCase.${snakeToCamel(uc)}`, { defaultValue: uc.replace(/_/g, ' ') }) : t('candidateHome.fallbackName');

  const localeTag = i18n.language === 'ar' ? 'ar-EG' : 'en-US';

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t('candidateHome.eyebrow')}
        title={t('candidateHome.welcome', { name: user?.full_name || '' }).trim()}
        subtitle={t('candidateHome.subtitle')}
      />

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-6 relative">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#2DB4A5] to-transparent" />
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">{t('candidateHome.totalLabel')}</p>
          <p className="text-3xl font-bold font-mono text-[var(--text-primary)]">{sessions.length}</p>
          <p className="text-xs text-[var(--text-faint)] mt-2">{t('candidateHome.totalSub')}</p>
        </div>
        <div className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-6 relative">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#1A968A] to-transparent" />
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">{t('candidateHome.pendingLabel')}</p>
          <p className="text-3xl font-bold font-mono text-amber-400">{pending.length}</p>
          <p className="text-xs text-[var(--text-faint)] mt-2">{pending.length > 0 ? t('candidateHome.pendingActionRequired') : t('candidateHome.pendingAllCaughtUp')}</p>
        </div>
        <div className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-6 relative">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#1A968A] to-transparent" />
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">{t('candidateHome.completedLabel')}</p>
          <p className="text-3xl font-bold font-mono text-emerald-400">{completed.length}</p>
          <p className="text-xs text-[var(--text-faint)] mt-2">{completed.length > 0 ? t('candidateHome.completedReportsAvailable') : t('candidateHome.completedNoneYet')}</p>
        </div>
      </div>

      {/* Next assessment action */}
      {latestPending ? (
        <div className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-6 relative">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#2DB4A5] to-transparent" />
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2 h-2 rounded-full bg-[#2DB4A5] animate-glow-pulse" style={{color: '#2DB4A5'}} />
                <p className="text-sm font-medium text-[var(--text-secondary)]">{t('candidateHome.assessmentWaiting')}</p>
              </div>
              {/* eslint-disable-next-line react-hooks/rules-of-hooks -- useCaseLabel is a plain i18n helper, not a React hook */}
              <p className="text-xs text-[var(--text-faint)] mt-1">{useCaseLabel(latestPending.use_case)}</p>
              <p className="text-xs text-[var(--text-faint)] mt-1">
                {latestPending.status === 'not_started'
                  ? t('candidateHome.readyToBegin')
                  : t('candidateHome.percentComplete', { percent: Math.round((latestPending.completion_ratio || 0) * 100) })}
              </p>
            </div>
            <Link
              to={`/assessment/${latestPending.id}`}
              className="px-6 py-2.5 rounded-lg bg-[#2DB4A5] text-white font-semibold text-sm hover:bg-[#1A968A] shadow-[0_0_20px_rgba(45,180,165,0.3)] hover:shadow-[0_0_30px_rgba(45,180,165,0.5)] transition-all duration-300"
            >
              {latestPending.status === 'not_started' ? t('candidateHome.startNow') : t('candidateHome.resume')}
            </Link>
          </div>
        </div>
      ) : sessions.length === 0 ? (
        <div className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-transparent border border-[var(--divider)] flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl text-[#2DB4A5]/40">◈</span>
          </div>
          <p className="text-sm text-[var(--text-faint)]">{t('candidateHome.emptyTitle')}</p>
          <p className="text-xs text-[var(--text-primary)]/25 mt-1">{t('candidateHome.emptySub')}</p>
        </div>
      ) : null}

      {/* Quick links */}
      <div>
        <h2 className="text-sm text-[#2DB4A5] uppercase tracking-widest mb-4 font-medium letter-spacing-[0.2em]">{t('candidateHome.quickActions')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Link to="/assessments" className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-5 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-[#2DB4A5] transition-colors">{t('candidateHome.viewAllAssessments')}</p>
            <p className="text-xs text-[var(--text-faint)] mt-1">{t('candidateHome.viewAllAssessmentsDesc')}</p>
          </Link>
          <Link to="/reports" className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-5 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-[#2DB4A5] transition-colors">{t('candidateHome.viewReports')}</p>
            <p className="text-xs text-[var(--text-faint)] mt-1">{t('candidateHome.viewReportsDesc')}</p>
          </Link>
        </div>
      </div>

      {/* Recent completed */}
      {completed.length > 0 && (
        <div>
          <h2 className="text-sm text-[#2DB4A5] uppercase tracking-widest mb-4 font-medium">{t('candidateHome.recentResults')}</h2>
          <div className="space-y-2">
            {completed.slice(0, 3).map(s => (
              <div key={s.id} className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-4 flex items-center justify-between">
                <div>
                  {/* eslint-disable-next-line react-hooks/rules-of-hooks -- useCaseLabel is a plain i18n helper, not a React hook */}
                  <p className="text-sm text-[var(--text-muted)]">{useCaseLabel(s.use_case)}</p>
                  <p className="text-xs text-[var(--text-faint)]">{s.completed_at ? new Date(s.completed_at).toLocaleDateString(localeTag) : '—'}</p>
                </div>
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-emerald-400/10 text-emerald-400 border border-emerald-400/20">{t('candidateHome.completed')}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
