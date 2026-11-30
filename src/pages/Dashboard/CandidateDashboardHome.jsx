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
        <div role="alert" className="rounded-[22px] border border-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)] bg-[color-mix(in_srgb,var(--sy-tomato)_8%,transparent)] p-6 text-center">
          <p className="text-sm font-semibold text-[var(--sy-text)] mb-1">{t('candidateHome.loadError', { defaultValue: "Couldn't load your assessments." })}</p>
          <p className="text-xs text-[var(--sy-muted)] mb-4 break-words">{error}</p>
          <button
            type="button"
            onClick={load}
            className={INK_PILL_SM}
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
        <SummaryTile
          label={t('candidateHome.totalLabel')}
          value={sessions.length}
          sub={t('candidateHome.totalSub')}
          dot="var(--sy-faint)"
        />
        {/* Pending = needs the candidate's attention (butter); done = pine */}
        <SummaryTile
          label={t('candidateHome.pendingLabel')}
          value={pending.length}
          sub={pending.length > 0 ? t('candidateHome.pendingActionRequired') : t('candidateHome.pendingAllCaughtUp')}
          dot={pending.length > 0 ? 'var(--sy-butter)' : 'var(--sy-faint)'}
        />
        <SummaryTile
          label={t('candidateHome.completedLabel')}
          value={completed.length}
          sub={completed.length > 0 ? t('candidateHome.completedReportsAvailable') : t('candidateHome.completedNoneYet')}
          dot={completed.length > 0 ? 'var(--sy-pine-line)' : 'var(--sy-faint)'}
        />
      </div>

      {/* Next assessment action */}
      {latestPending ? (
        <div className="glass-card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span aria-hidden="true" className="w-2 h-2 shrink-0 rounded-full bg-[var(--sy-butter)]" />
                <p className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)]">{t('candidateHome.assessmentWaiting')}</p>
              </div>
              {/* eslint-disable-next-line react-hooks/rules-of-hooks -- useCaseLabel is a plain i18n helper, not a React hook */}
              <p className="text-[13.5px] text-[var(--sy-muted)] mt-1">{useCaseLabel(latestPending.use_case)}</p>
              <p className="text-[13.5px] text-[var(--sy-muted)] mt-1 tabular-nums">
                {latestPending.status === 'not_started'
                  ? t('candidateHome.readyToBegin')
                  : t('candidateHome.percentComplete', { percent: Math.round((latestPending.completion_ratio || 0) * 100) })}
              </p>
            </div>
            <Link
              to={`/assessment/${latestPending.id}`}
              className={INK_PILL}
            >
              {latestPending.status === 'not_started' ? t('candidateHome.startNow') : t('candidateHome.resume')}
            </Link>
          </div>
        </div>
      ) : sessions.length === 0 ? (
        <div className="glass-card p-8 text-center">
          <div className="flex items-center justify-center mx-auto mb-3">
            <span aria-hidden="true" className="text-[28px] leading-none text-[var(--sy-muted)] opacity-70">◈</span>
          </div>
          <p className="text-[15px] font-semibold text-[var(--sy-text)]">{t('candidateHome.emptyTitle')}</p>
          <p className="text-[13px] text-[var(--sy-muted)] mt-1 max-w-[300px] mx-auto">{t('candidateHome.emptySub')}</p>
        </div>
      ) : null}

      {/* Quick links */}
      <div>
        <h2 className="section-label mb-3">{t('candidateHome.quickActions')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Link to="/assessments" className={LINK_TILE}>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-[var(--sy-text)]">{t('candidateHome.viewAllAssessments')}</span>
              <span className="block text-[13px] text-[var(--sy-muted)] mt-1">{t('candidateHome.viewAllAssessmentsDesc')}</span>
            </span>
            <Arrow />
          </Link>
          <Link to="/reports" className={LINK_TILE}>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-[var(--sy-text)]">{t('candidateHome.viewReports')}</span>
              <span className="block text-[13px] text-[var(--sy-muted)] mt-1">{t('candidateHome.viewReportsDesc')}</span>
            </span>
            <Arrow />
          </Link>
        </div>
      </div>

      {/* Recent completed */}
      {completed.length > 0 && (
        <div>
          <h2 className="section-label mb-3">{t('candidateHome.recentResults')}</h2>
          <div className="glass-card px-4 py-1">
            {completed.slice(0, 3).map(s => (
              <div key={s.id} className="flex items-center justify-between gap-3 py-3 border-b border-[var(--sy-line)] last:border-0">
                <div className="min-w-0">
                  {/* eslint-disable-next-line react-hooks/rules-of-hooks -- useCaseLabel is a plain i18n helper, not a React hook */}
                  <p className="text-[13.5px] font-semibold text-[var(--sy-text)] truncate">{useCaseLabel(s.use_case)}</p>
                  <p className="text-xs text-[var(--sy-muted)] tabular-nums">{s.completed_at ? new Date(s.completed_at).toLocaleDateString(localeTag) : '—'}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--sy-well)] px-2.5 py-1 text-xs font-semibold text-[var(--sy-text)]">
                  <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[var(--sy-pine-line)]" />
                  {t('candidateHome.completed')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Primary action (Start / Resume): the one ink pill on the page.
const INK_PILL = 'inline-flex h-11 shrink-0 items-center justify-center self-start sm:self-auto rounded-full px-6 bg-[var(--sy-ink)] text-[var(--sy-on-ink)] text-[13.5px] font-semibold transition-[filter] hover:brightness-[1.15] dark:hover:brightness-[.92]';
const INK_PILL_SM = 'inline-flex h-11 items-center justify-center rounded-full px-5 bg-[var(--sy-ink)] text-[var(--sy-on-ink)] text-[13.5px] font-semibold transition-[filter] hover:brightness-[1.15] dark:hover:brightness-[.92]';
const LINK_TILE = 'glass-card group flex items-center justify-between gap-4 p-5 transition-colors hover:bg-[var(--sy-glass-2)]';

function SummaryTile({ label, value, sub, dot }) {
  return (
    <div className="glass-card p-5">
      <p className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--sy-muted)] mb-2">
        <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: dot }} />
        {label}
      </p>
      <p className="text-[clamp(30px,3vw,38px)] font-semibold leading-none tracking-[-0.03em] text-[var(--sy-text)] tabular-nums">{value}</p>
      <p className="text-[12.5px] text-[var(--sy-muted)] mt-2">{sub}</p>
    </div>
  );
}

function Arrow() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
      className="shrink-0 text-[var(--sy-muted)] transition-transform group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
