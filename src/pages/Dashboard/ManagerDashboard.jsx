import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { notificationText } from '@/utils/notificationText';
import { useAuth } from '@/hooks/useAuth';
import api, { API_ROOT_URL } from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import { formatRelativeTime } from '@/utils/formatRelativeTime';
import { defaultAudienceForRole } from '@/lib/reportAudience';
import { canAccess } from '@/routes/routeAccess';
import { onePerSession } from '@/pages/Reports/reportFilters';

function snakeToCamel(s) {
  if (!s || typeof s !== 'string') return s;
  return s.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

const COMPLETED_STATUSES = new Set(['completed', 'finished', 'scored', 'expired', 'voided']);

export default function ManagerDashboard() {
  const { t } = useTranslation(['dashboard', 'glossary', 'common']);
  const { user } = useAuth();
  // Open the report audience this role may see (lib/reportAudience)
  const reportAudience = defaultAudienceForRole(user?.role);
  const [systemHealth, setSystemHealth] = useState(null);
  const [blueprints, setBlueprints] = useState([]);
  const [reports, setReports] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // health at root path
      fetch(`${API_ROOT_URL}/health`)
        .then(r => r.ok ? r.json() : null)
        .then(j => !cancelled && setSystemHealth(j))
        .catch(() => !cancelled && setSystemHealth(null));

      try {
        const [bp, rep, noti] = await Promise.allSettled([
          api.get('/blueprints'),
          api.get('/reports'),
          api.get('/notifications?limit=10'),
        ]);
        if (cancelled) return;
        if (bp.status === 'fulfilled') setBlueprints(Array.isArray(bp.value.data) ? bp.value.data : []);
        if (rep.status === 'fulfilled') setReports(onePerSession(Array.isArray(rep.value.data) ? rep.value.data : (rep.value.data?.reports || [])));
        if (noti.status === 'fulfilled') setNotifications(Array.isArray(noti.value.data) ? noti.value.data : []);
        // /sessions/admin/all is admin/assessor-only: only those roles ask for it
        if (canAccess(user?.role, '/admin/sessions')) {
          try {
            const s = await api.get('/sessions/admin/all?limit=50');
            if (!cancelled) setSessions(Array.isArray(s.data) ? s.data : (s.data?.sessions || []));
          } catch { /* sessions are optional on this dashboard */ }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [user?.role]);

  // Derived metrics
  const metrics = useMemo(() => {
    const bpApproved = blueprints.filter(b => b.approval_status === 'approved' || b.approval_status === 'validated').length;
    const bpDraft    = blueprints.filter(b => b.approval_status === 'draft' || b.approval_status === 'under_review').length;

    const now = Date.now();
    const recentReports = reports.filter((r) => {
      const stamp = r.generated_at || r.created_at;
      return stamp && (now - new Date(stamp).getTime()) < 7 * 24 * 60 * 60 * 1000;
    }).length;

    const inProgress = sessions.filter(s => ['in_progress', 'active', 'started'].includes(s.status?.toLowerCase())).length;
    // Roles without the session list: every reported session was completed
    const completed  = sessions.length
      ? sessions.filter(s => COMPLETED_STATUSES.has(s.status?.toLowerCase())).length
      : reports.length;

    return {
      bpTotal: blueprints.length,
      bpApproved,
      bpDraft,
      reportsTotal: reports.length,
      recentReports,
      sessionsInProgress: inProgress,
      sessionsCompleted: completed,
    };
  }, [blueprints, reports, sessions]);

  const healthOk = systemHealth?.status === 'ok';

  return (
    <div className="space-y-8 max-w-6xl">
      <PageHeader
        eyebrow={t('manager.eyebrow')}
        title={t('manager.welcome', { name: user?.full_name || t('manager.fallbackName') })}
        subtitle={t('manager.subtitle')}
      />

      {/* Top stat strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label={t('manager.stats.platform')}
          value={
            systemHealth === null
              ? '—'
              : healthOk ? t('manager.stats.operational') : t('manager.stats.degraded')
          }
          sub={systemHealth ? t('manager.stats.version', { version: systemHealth.version || '0.1.0' }) : t('manager.stats.checking')}
          color={healthOk ? 'emerald' : systemHealth ? 'rose' : 'faint'}
        />
        <StatCard
          label={t('manager.stats.blueprints')}
          value={metrics.bpTotal}
          sub={t('manager.stats.blueprintsSub', { approved: metrics.bpApproved, drafting: metrics.bpDraft })}
          color="teal"
        />
        <StatCard
          label={t('manager.stats.sessionsInProgress')}
          value={metrics.sessionsInProgress}
          sub={t('manager.stats.sessionsCompletedSub', { count: metrics.sessionsCompleted })}
          color="amber"
        />
        <StatCard
          label={t('manager.stats.reports')}
          value={metrics.reportsTotal}
          sub={t('manager.stats.reportsRecent', { count: metrics.recentReports })}
          color="teal"
        />
      </div>

      {/* Workflow strip */}
      <div className="glass-card p-5">
        <h3 className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] font-mono mb-5">{t('manager.workflow')}</h3>
        <div className="flex items-start gap-2 overflow-x-auto pb-1">
          {[
            { step: '01', label: t('manager.workflowSteps.blueprintCreated'), value: metrics.bpTotal, to: '/admin/blueprints' },
            { step: '02', label: t('manager.workflowSteps.candidateAssessed'), value: metrics.sessionsCompleted, to: '/admin/sessions' },
            { step: '03', label: t('manager.workflowSteps.scoresGenerated'), value: metrics.reportsTotal, to: '/reports' },
            { step: '04', label: t('manager.workflowSteps.roleFitComputed'), value: metrics.reportsTotal, to: '/admin/role-fit' },
            { step: '05', label: t('manager.workflowSteps.reportDelivered'), value: metrics.reportsTotal, to: '/reports' },
          ].map((s, i) => (
            <div key={s.step} className="flex items-start gap-3 min-w-[160px]">
              {i > 0 && <div className="h-px flex-1 bg-white/[0.06] mt-4" style={{ minWidth: 12 }} />}
              <MaybeLink to={canAccess(user?.role, s.to) ? s.to : null} className="group flex flex-col items-center gap-2 min-w-[120px]">
                <div className="w-8 h-8 rounded-full border border-teal-400/30 bg-teal-400/5 flex items-center justify-center text-teal-400 text-[10px] font-mono group-hover:bg-teal-400/15 group-hover:border-teal-400/60 transition-colors">
                  {s.step}
                </div>
                <div className="text-center">
                  <div className="text-xs text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">{s.label}</div>
                  <div className="text-lg font-mono text-[var(--text-primary)] mt-1 tabular-nums">{s.value}</div>
                </div>
              </MaybeLink>
            </div>
          ))}
        </div>
      </div>

      {/* Two-column lower area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent reports */}
        <div>
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] font-mono">{t('manager.recentReports')}</h3>
            <Link to="/reports" className="text-[10px] text-teal-400 hover:text-teal-300 uppercase tracking-widest font-mono">{t('manager.all')}</Link>
          </div>
          <div className="space-y-2">
            {loading && <p className="text-xs text-[var(--text-faint)]">{t('manager.loading')}</p>}
            {!loading && reports.length === 0 && <p className="text-xs text-[var(--text-faint)]">{t('manager.noReports')}</p>}
            {reports.slice(0, 5).map(r => (
              <Link key={r.session_id} to={`/reports/${r.session_id}/${reportAudience}`} className="glass-card p-3 block hover-float">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm text-[var(--text-primary)] truncate">{r.subject_name || t('manager.fallbackSubject')}</span>
                  <span className="text-[10px] text-[var(--text-faint)] tracking-wider font-mono shrink-0">
                    {r.use_case ? t(`glossary:useCase.${snakeToCamel(r.use_case)}`, { defaultValue: r.use_case.replace(/_/g, ' ') }).toUpperCase() : ''}
                  </span>
                </div>
                <div className="text-[10px] text-[var(--text-faint)] font-mono mt-1">
                  {r.session_id?.slice(0, 8)}{(r.generated_at || r.created_at) ? ` · ${formatRelativeTime(r.generated_at || r.created_at, t)}` : ''}
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Recent activity */}
        <div>
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] font-mono">{t('manager.recentActivity')}</h3>
            <Link to="/notifications" className="text-[10px] text-teal-400 hover:text-teal-300 uppercase tracking-widest font-mono">{t('manager.all')}</Link>
          </div>
          <div className="space-y-2">
            {loading && <p className="text-xs text-[var(--text-faint)]">{t('manager.loading')}</p>}
            {!loading && notifications.length === 0 && <p className="text-xs text-[var(--text-faint)]">{t('manager.noActivity')}</p>}
            {notifications.slice(0, 5).map(n => (
              <div key={n.id} className="glass-card p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm text-[var(--text-primary)]">{notificationText(t, n).title}</span>
                  <span className="text-[10px] text-[var(--text-faint)] tracking-wider font-mono shrink-0">{formatRelativeTime(n.created_at, t)}</span>
                </div>
                {notificationText(t, n).detail && <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">{notificationText(t, n).detail}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// A link only where this role may open the target; plain text otherwise (no 403 page)
function MaybeLink({ to, className, children }) {
  if (to) return <Link to={to} className={className}>{children}</Link>;
  return <div className={className}>{children}</div>;
}

function StatCard({ label, value, sub, color }) {
  const colorMap = {
    emerald: 'text-emerald-400',
    rose: 'text-rose-400',
    teal: 'text-teal-400',
    amber: 'text-amber-400',
    faint: 'text-[var(--text-faint)]',
  };
  return (
    <div className="glass-card p-5">
      <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] mb-2 font-mono">{label}</p>
      <p className={`text-2xl font-mono ${colorMap[color] || colorMap.teal} tabular-nums`}>{value}</p>
      {sub && <p className="text-[10px] text-[var(--text-faint)] mt-2 font-mono tracking-wide">{sub}</p>}
    </div>
  );
}
