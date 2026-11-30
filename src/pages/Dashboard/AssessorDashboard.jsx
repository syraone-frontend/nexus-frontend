import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { notificationText } from '@/utils/notificationText';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import DashboardCharts from './DashboardCharts';
import { formatRelativeTime } from '@/utils/formatRelativeTime';
import { TONE } from '@/lib/chartTheme';

function snakeToCamel(s) {
  if (!s || typeof s !== 'string') return s;
  return s.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

const COMPLETED_STATUSES = new Set(['completed', 'finished', 'scored', 'expired', 'voided']);

export default function AssessorDashboard() {
  const { t } = useTranslation(['dashboard', 'glossary', 'common']);
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [s, n, d] = await Promise.allSettled([
        api.get('/sessions/admin/all?limit=100'),
        api.get('/notifications?limit=5'),
        api.get('/dashboard/stats'),
      ]);
      if (cancelled) return;
      if (s.status === 'fulfilled') setSessions(Array.isArray(s.value.data) ? s.value.data : (s.value.data?.sessions || []));
      if (n.status === 'fulfilled') setNotifications(Array.isArray(n.value.data) ? n.value.data : []);
      if (d.status === 'fulfilled') setStats(d.value.data || null);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  // Card metrics come from the aggregate /dashboard/stats endpoint (works for the
  // assessor role, counts only). Fall back to the session/report lists if it fails.
  const metrics = useMemo(() => {
    const completedList = sessions.filter(s => COMPLETED_STATUSES.has((s.status || '').toLowerCase()));
    const inProgressList = sessions.filter(s => ['in_progress', 'active', 'started'].includes((s.status || '').toLowerCase()));
    const total = stats?.sessions?.total ?? sessions.length;
    const completed = stats?.sessions?.completed ?? completedList.length;
    const rate = stats?.sessions?.completion_rate != null
      ? stats.sessions.completion_rate
      : (total ? completed / total : 0);
    return {
      total,
      inProgress: stats?.sessions?.in_progress ?? inProgressList.length,
      completionRate: Math.round(rate * 100),
      reports: stats?.reports ?? 0,
      totalUsers: stats?.users?.total ?? 0,
      admins: stats?.users?.admins ?? 0,
      candidates: stats?.users?.candidates ?? 0,
    };
  }, [sessions, stats]);

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={t('assessor.eyebrow')}
        title={t('assessor.welcome', { name: user?.full_name || t('assessor.fallbackName') })}
        subtitle={t('assessor.subtitle')}
      />

      {/* Overview */}
      <section className="space-y-4">
        <SectionLabel>{t('assessor.sections.overview')}</SectionLabel>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard
            label={t('assessor.stats.totalSessions')}
            value={metrics.total}
            sub={loading ? t('assessor.stats.totalSessionsLoading') : t('assessor.stats.totalSessionsSub')}
            color="primary"
          />
          <StatCard
            label={t('assessor.stats.inProgress')}
            value={metrics.inProgress}
            sub={t('assessor.stats.inProgressSub')}
            color="amber"
          />
          <StatCard
            label={t('assessor.stats.completionRate')}
            value={`${metrics.completionRate}%`}
            sub={t('assessor.stats.completionRateSub')}
            color="emerald"
          />
          <StatCard
            label={t('assessor.stats.reports')}
            value={metrics.reports}
            sub={loading ? '' : t('assessor.stats.reportsReady')}
            color="accent"
          />
        </div>
      </section>

      {/* People */}
      <section className="space-y-4">
        <SectionLabel>{t('assessor.sections.people')}</SectionLabel>
        {/* Assessor data is candidate-scoped, so platform-wide "Total users" and
            "Admins" tiles are always 0/duplicative here — show only the
            assessor's own candidate count. */}
        <div className="grid grid-cols-1 gap-4">
          <StatCard
            label={t('assessor.stats.candidates')}
            value={metrics.candidates}
            sub={t('assessor.stats.candidatesSub')}
            color="emerald"
          />
        </div>
      </section>

      {/* Data analysis */}
      <DashboardCharts stats={stats} loading={loading} />

      {/* Quick actions */}
      <section className="space-y-4">
        <SectionLabel>{t('assessor.sections.quickActions')}</SectionLabel>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* The one feature card on the page: solid pine with cream text (DESIGN §9.3) */}
          <Link
            to="/admin/agent-intake"
            className="group relative block overflow-hidden rounded-[26px] bg-[var(--sy-pine)] p-6 text-[var(--sy-on-pine)] shadow-[var(--sy-shadow-tile)] transition-[filter] hover:brightness-110"
          >
            <div className="flex items-center gap-2">
              <span aria-hidden style={{ fontSize: 15, lineHeight: 1 }}>＋</span>
              <p className="text-[15px] font-semibold tracking-[-0.005em]">{t('assessor.links.createAssessment')}</p>
            </div>
            <p className="text-[13px] mt-1.5 leading-relaxed opacity-[.78]">{t('assessor.links.createAssessmentDesc')}</p>
          </Link>
          <Link to="/admin/sessions" className={LINK_CARD}>
            <p className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)]">{t('assessor.links.allSessions')}</p>
            <p className="text-[13px] text-[var(--sy-muted)] mt-1.5 leading-relaxed">{t('assessor.links.allSessionsDesc')}</p>
          </Link>
          <Link to="/reports" className={LINK_CARD}>
            <p className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)]">{t('assessor.links.reports')}</p>
            <p className="text-[13px] text-[var(--sy-muted)] mt-1.5 leading-relaxed">{t('assessor.links.reportsDesc')}</p>
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent completed sessions */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="section-label">{t('assessor.recentSessions')}</h3>
            <Link to="/admin/sessions" className={ALL_LINK}>{t('assessor.all')}</Link>
          </div>
          <div className="space-y-2">
            {loading && <p className="text-xs text-[var(--sy-muted)]">{t('assessor.loading')}</p>}
            {!loading && sessions.length === 0 && <p className="text-xs text-[var(--sy-muted)]">{t('assessor.noSessions')}</p>}
            {sessions.slice(0, 6).map(s => {
              const status = (s.status || '').toLowerCase();
              // Status dot (DESIGN §9.5): done = good, in progress = pine, other = faint
              const statusColor = COMPLETED_STATUSES.has(status) ? 'var(--sy-good)'
                : ['in_progress', 'active', 'started'].includes(status) ? TONE.pine
                : TONE.faint;
              const statusLabel = s.status
                ? t(`glossary:sessionStatus.${snakeToCamel(s.status)}`, { defaultValue: s.status }).toUpperCase()
                : t('assessor.unknownStatus');
              const useCaseLabel = s.use_case
                ? t(`glossary:useCase.${snakeToCamel(s.use_case)}`, { defaultValue: s.use_case.replace(/_/g, ' ') }).toUpperCase()
                : '';
              return (
                <Link key={s.id} to={`/admin/sessions/${s.id}`} className={`${ROW_CARD} block`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13.5px] font-semibold text-[var(--sy-text)] truncate">
                      {s.candidate_email || s.candidate_name || s.id.slice(0, 8) + '…'}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--sy-well)] px-2.5 py-1 text-xs font-semibold text-[var(--sy-text)]">
                      <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full" style={{ background: statusColor }} />
                      {statusLabel}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--sy-muted)] mt-1 flex flex-wrap items-center gap-2 tabular-nums">
                    <span>{useCaseLabel}</span>
                    {s.completion_ratio != null && <span>· {t('assessor.percentComplete', { percent: Math.round(s.completion_ratio * 100) })}</span>}
                    {s.completed_at && <span>· {formatRelativeTime(s.completed_at, t)}</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Recent activity */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="section-label">{t('assessor.recentActivity')}</h3>
            <Link to="/notifications" className={ALL_LINK}>{t('assessor.all')}</Link>
          </div>
          <div className="space-y-2">
            {loading && <p className="text-xs text-[var(--sy-muted)]">{t('assessor.loading')}</p>}
            {!loading && notifications.length === 0 && <p className="text-xs text-[var(--sy-muted)]">{t('assessor.noActivity')}</p>}
            {notifications.slice(0, 5).map(n => (
              <div key={n.id} className={ROW_CARD}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[13.5px] font-semibold text-[var(--sy-text)]">{notificationText(t, n).title}</span>
                  <span className="text-xs text-[var(--sy-muted)] shrink-0 tabular-nums">{formatRelativeTime(n.created_at, t)}</span>
                </div>
                {notificationText(t, n).detail && <p className="text-xs text-[var(--sy-muted)] mt-1 leading-relaxed">{notificationText(t, n).detail}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Group label (DESIGN §4): section-label is uppercase + tracked in EN and plain in AR.
function SectionLabel({ children }) {
  return <h3 className="section-label">{children}</h3>;
}

// Stat dots by meaning: ink = totals, pine = in progress / released, good = done.
const STAT_ACCENT = {
  teal: TONE.pine,
  amber: TONE.pine,
  emerald: 'var(--sy-good)',
  rose: 'var(--sy-bad)',
  primary: TONE.ink,
  accent: TONE.pine,
};

const LINK_CARD = 'glass-card block p-6 transition-colors hover:bg-[var(--sy-glass-2)]';
const ROW_CARD = 'rounded-[18px] border border-[var(--sy-rim)] bg-[var(--sy-glass)] px-4 py-3 transition-colors hover:bg-[var(--sy-glass-2)]';
const ALL_LINK = 'inline-flex min-h-11 items-center rounded-full px-3 -me-3 text-[12.5px] font-semibold text-[var(--sy-text)] hover:bg-[var(--sy-well)]';

function StatCard({ label, value, sub, color }) {
  const accent = STAT_ACCENT[color] || STAT_ACCENT.teal;
  return (
    <div className="glass-card p-5">
      <div className="flex items-center gap-2 mb-2">
        <span aria-hidden style={{ width: 8, height: 8, borderRadius: 999, background: accent, flexShrink: 0 }} />
        <p className="text-[12.5px] font-semibold text-[var(--sy-muted)]">{label}</p>
      </div>
      <p className="text-[clamp(26px,2.6vw,32px)] font-semibold leading-none tracking-[-0.03em] text-[var(--sy-text)] tabular-nums">{value}</p>
      {sub && <p className="text-xs text-[var(--sy-muted)] mt-2">{sub}</p>}
    </div>
  );
}
