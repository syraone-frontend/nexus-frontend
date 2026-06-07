import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import DashboardCharts from './DashboardCharts';
import { formatRelativeTime } from '@/utils/formatRelativeTime';

function snakeToCamel(s) {
  if (!s || typeof s !== 'string') return s;
  return s.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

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
    const completedList = sessions.filter(s => ['completed', 'finished', 'scored'].includes((s.status || '').toLowerCase()));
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label={t('assessor.stats.totalUsers')}
            value={metrics.totalUsers}
            sub={t('assessor.stats.totalUsersSub')}
            color="primary"
          />
          <StatCard
            label={t('assessor.stats.admins')}
            value={metrics.admins}
            sub={t('assessor.stats.adminsSub')}
            color="amber"
          />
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
          <Link
            to="/admin/agent-intake"
            className="glass-card p-6 group hover-float relative overflow-hidden"
            style={{ borderColor: 'hsl(152 72% 47% / 0.4)' }}
          >
            <span aria-hidden className="absolute left-0 top-0 bottom-0" style={{ width: 3, background: 'linear-gradient(180deg, hsl(152 72% 47%), transparent 88%)' }} />
            <div className="flex items-center gap-2">
              <span aria-hidden style={{ fontSize: 15, lineHeight: 1, color: 'hsl(152 65% 58%)' }}>＋</span>
              <p className="text-sm font-semibold transition-colors" style={{ color: 'hsl(152 65% 64%)' }}>{t('assessor.links.createAssessment')}</p>
            </div>
            <p className="text-xs text-[var(--text-faint)] mt-1.5 leading-relaxed">{t('assessor.links.createAssessmentDesc')}</p>
          </Link>
          <Link to="/admin/sessions" className="glass-card p-6 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-cyan-300 transition-colors">{t('assessor.links.allSessions')}</p>
            <p className="text-xs text-[var(--text-faint)] mt-1.5 leading-relaxed">{t('assessor.links.allSessionsDesc')}</p>
          </Link>
          <Link to="/reports" className="glass-card p-6 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-cyan-300 transition-colors">{t('assessor.links.reports')}</p>
            <p className="text-xs text-[var(--text-faint)] mt-1.5 leading-relaxed">{t('assessor.links.reportsDesc')}</p>
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent completed sessions */}
        <div>
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] font-mono">{t('assessor.recentSessions')}</h3>
            <Link to="/admin/sessions" className="text-[10px] text-cyan-400 hover:text-cyan-300 uppercase tracking-widest font-mono">{t('assessor.all')}</Link>
          </div>
          <div className="space-y-2">
            {loading && <p className="text-xs text-[var(--text-faint)]">{t('assessor.loading')}</p>}
            {!loading && sessions.length === 0 && <p className="text-xs text-[var(--text-faint)]">{t('assessor.noSessions')}</p>}
            {sessions.slice(0, 6).map(s => {
              const status = (s.status || '').toLowerCase();
              const statusColor = ['completed', 'finished', 'scored'].includes(status) ? 'text-emerald-400'
                : ['in_progress', 'active', 'started'].includes(status) ? 'text-amber-400'
                : 'text-[var(--text-faint)]';
              const statusLabel = s.status
                ? t(`glossary:sessionStatus.${snakeToCamel(s.status)}`, { defaultValue: s.status }).toUpperCase()
                : t('assessor.unknownStatus');
              const useCaseLabel = s.use_case
                ? t(`glossary:useCase.${snakeToCamel(s.use_case)}`, { defaultValue: s.use_case.replace(/_/g, ' ') }).toUpperCase()
                : '';
              return (
                <Link key={s.id} to={`/admin/sessions/${s.id}`} className="glass-card p-3 block hover-float">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-[var(--text-primary)] truncate">
                      {s.candidate_email || s.candidate_name || s.id.slice(0, 8) + '…'}
                    </span>
                    <span className={`text-[10px] tracking-wider font-mono shrink-0 ${statusColor}`}>
                      {statusLabel}
                    </span>
                  </div>
                  <div className="text-[10px] text-[var(--text-faint)] font-mono mt-1 flex items-center gap-2">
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
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] font-mono">{t('assessor.recentActivity')}</h3>
            <Link to="/notifications" className="text-[10px] text-cyan-400 hover:text-cyan-300 uppercase tracking-widest font-mono">{t('assessor.all')}</Link>
          </div>
          <div className="space-y-2">
            {loading && <p className="text-xs text-[var(--text-faint)]">{t('assessor.loading')}</p>}
            {!loading && notifications.length === 0 && <p className="text-xs text-[var(--text-faint)]">{t('assessor.noActivity')}</p>}
            {notifications.slice(0, 5).map(n => (
              <div key={n.id} className="glass-card p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm text-[var(--text-primary)]">{n.title}</span>
                  <span className="text-[10px] text-[var(--text-faint)] tracking-wider font-mono shrink-0">{formatRelativeTime(n.created_at, t)}</span>
                </div>
                {n.detail && <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">{n.detail}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Section divider: glowing dot · mono label · hairline that trails off.
function SectionLabel({ children }) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        style={{ width: 6, height: 6, borderRadius: 999, background: 'hsl(185 90% 52%)', boxShadow: '0 0 10px hsl(185 90% 52%)', flexShrink: 0 }}
      />
      <h3 className="text-[10px] text-[var(--text-secondary)] uppercase tracking-[0.26em] font-mono whitespace-nowrap">{children}</h3>
      <span aria-hidden className="flex-1 h-px" style={{ background: 'linear-gradient(90deg, rgba(148,163,184,0.28), transparent)' }} />
    </div>
  );
}

// Deep-space palette: signal green + neon cyan / amber / lavender.
const STAT_ACCENT = {
  teal: 'hsl(186 70% 56%)',     // neon cyan
  amber: 'hsl(42 95% 57%)',     // amber yellow
  emerald: 'hsl(186 70% 56%)',  // cyan (completion)
  rose: 'hsl(0 80% 64%)',       // destructive
  primary: 'hsl(152 72% 47%)',  // signal green
  accent: 'hsl(258 70% 74%)',   // lavender
};

function StatCard({ label, value, sub, color }) {
  const accent = STAT_ACCENT[color] || STAT_ACCENT.teal;
  return (
    <div className="glass-card relative p-6">
      {/* left accent rail */}
      <span
        aria-hidden
        className="absolute left-0 top-0 bottom-0"
        style={{ width: 3, background: `linear-gradient(180deg, ${accent}, transparent 88%)` }}
      />
      <div className="flex items-center gap-2 mb-3">
        <span aria-hidden style={{ width: 6, height: 6, borderRadius: 999, background: accent, boxShadow: `0 0 10px ${accent}`, flexShrink: 0 }} />
        <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.2em] font-mono">{label}</p>
      </div>
      <p className="text-[2rem] leading-none font-mono tabular-nums" style={{ color: accent, textShadow: `0 0 24px ${accent}55` }}>{value}</p>
      {sub && <p className="text-[10px] text-[var(--text-faint)] mt-3 font-mono tracking-wide">{sub}</p>}
    </div>
  );
}
