import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import { formatRelativeTime } from '@/utils/formatRelativeTime';

function snakeToCamel(s) {
  if (!s || typeof s !== 'string') return s;
  return s.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

export default function AssessorDashboard() {
  const { t } = useTranslation(['dashboard', 'glossary', 'common']);
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [reports, setReports] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [s, r, n] = await Promise.allSettled([
        api.get('/sessions/admin/all?limit=100'),
        api.get('/reports'),
        api.get('/notifications?limit=5'),
      ]);
      if (cancelled) return;
      if (s.status === 'fulfilled') setSessions(Array.isArray(s.value.data) ? s.value.data : (s.value.data?.sessions || []));
      if (r.status === 'fulfilled') setReports(Array.isArray(r.value.data) ? r.value.data : (r.value.data?.reports || []));
      if (n.status === 'fulfilled') setNotifications(Array.isArray(n.value.data) ? n.value.data : []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const metrics = useMemo(() => {
    const completed = sessions.filter(s => ['completed', 'finished', 'scored'].includes((s.status || '').toLowerCase()));
    const inProgress = sessions.filter(s => ['in_progress', 'active', 'started'].includes((s.status || '').toLowerCase()));
    const awaitingScore = sessions.filter(s => (s.status || '').toLowerCase() === 'completed' && !s.scoring_run_id);
    return {
      total: sessions.length,
      completed: completed.length,
      inProgress: inProgress.length,
      awaitingScore: awaitingScore.length,
      reports: reports.length,
    };
  }, [sessions, reports]);

  return (
    <div className="space-y-8 max-w-6xl">
      <PageHeader
        eyebrow={t('assessor.eyebrow')}
        title={t('assessor.welcome', { name: user?.full_name || t('assessor.fallbackName') })}
        subtitle={t('assessor.subtitle')}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label={t('assessor.stats.totalSessions')}
          value={metrics.total}
          sub={loading ? t('assessor.stats.totalSessionsLoading') : t('assessor.stats.totalSessionsSub')}
          color="teal"
        />
        <StatCard
          label={t('assessor.stats.inProgress')}
          value={metrics.inProgress}
          sub={t('assessor.stats.inProgressSub')}
          color="amber"
        />
        <StatCard
          label={t('assessor.stats.awaitingScoring')}
          value={metrics.awaitingScore}
          sub={t('assessor.stats.awaitingScoringSub')}
          color="rose"
        />
        <StatCard
          label={t('assessor.stats.reports')}
          value={metrics.reports}
          sub={loading ? '' : t('assessor.stats.reportsReady')}
          color="teal"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Link to="/admin/sessions" className="glass-card p-5 group hover-float">
          <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">{t('assessor.links.allSessions')}</p>
          <p className="text-xs text-[var(--text-faint)] mt-1">{t('assessor.links.allSessionsDesc')}</p>
        </Link>
        <Link to="/reports" className="glass-card p-5 group hover-float">
          <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">{t('assessor.links.reports')}</p>
          <p className="text-xs text-[var(--text-faint)] mt-1">{t('assessor.links.reportsDesc')}</p>
        </Link>
        <Link to="/admin/qc" className="glass-card p-5 group hover-float">
          <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">{t('assessor.links.qcReview')}</p>
          <p className="text-xs text-[var(--text-faint)] mt-1">{t('assessor.links.qcReviewDesc')}</p>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent completed sessions */}
        <div>
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] font-mono">{t('assessor.recentSessions')}</h3>
            <Link to="/admin/sessions" className="text-[10px] text-teal-400 hover:text-teal-300 uppercase tracking-widest font-mono">{t('assessor.all')}</Link>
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
            <Link to="/notifications" className="text-[10px] text-teal-400 hover:text-teal-300 uppercase tracking-widest font-mono">{t('assessor.all')}</Link>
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

function StatCard({ label, value, sub, color }) {
  const colorMap = {
    emerald: 'text-emerald-400', rose: 'text-rose-400',
    teal: 'text-teal-400', amber: 'text-amber-400',
  };
  return (
    <div className="glass-card p-5">
      <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] mb-2 font-mono">{label}</p>
      <p className={`text-2xl font-mono ${colorMap[color] || colorMap.teal} tabular-nums`}>{value}</p>
      {sub && <p className="text-[10px] text-[var(--text-faint)] mt-2 font-mono tracking-wide">{sub}</p>}
    </div>
  );
}
