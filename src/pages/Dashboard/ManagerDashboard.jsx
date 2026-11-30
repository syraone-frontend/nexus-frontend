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
import { TONE } from '@/lib/chartTheme';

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
        <h3 className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)] mb-5">{t('manager.workflow')}</h3>
        <div className="flex items-start gap-2 overflow-x-auto pb-1">
          {[
            { step: '01', label: t('manager.workflowSteps.blueprintCreated'), value: metrics.bpTotal, to: '/admin/blueprints' },
            { step: '02', label: t('manager.workflowSteps.candidateAssessed'), value: metrics.sessionsCompleted, to: '/admin/sessions' },
            { step: '03', label: t('manager.workflowSteps.scoresGenerated'), value: metrics.reportsTotal, to: '/reports' },
            { step: '04', label: t('manager.workflowSteps.roleFitComputed'), value: metrics.reportsTotal, to: '/admin/role-fit' },
            { step: '05', label: t('manager.workflowSteps.reportDelivered'), value: metrics.reportsTotal, to: '/reports' },
          ].map((s, i) => (
            <div key={s.step} className="flex items-start gap-3 min-w-[160px]">
              {i > 0 && <div aria-hidden="true" className="h-px flex-1 bg-[var(--sy-line-2)] mt-5" style={{ minWidth: 12 }} />}
              <MaybeLink to={canAccess(user?.role, s.to) ? s.to : null} className="group flex flex-col items-center gap-2 min-w-[120px]">
                <div className="w-10 h-10 rounded-full border border-[var(--sy-line-2)] bg-[var(--sy-glass-2)] flex items-center justify-center text-[var(--sy-text)] text-xs font-semibold tabular-nums group-hover:bg-[var(--sy-ink)] group-hover:text-[var(--sy-on-ink)] group-hover:border-transparent transition-colors">
                  {s.step}
                </div>
                <div className="text-center">
                  <div className="text-xs font-semibold text-[var(--sy-muted)] group-hover:text-[var(--sy-text)] transition-colors">{s.label}</div>
                  <div className="text-[21px] font-semibold tracking-[-0.01em] text-[var(--sy-text)] mt-1 tabular-nums">{s.value}</div>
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
          <div className="flex items-center justify-between mb-2">
            <h3 className="section-label">{t('manager.recentReports')}</h3>
            <Link to="/reports" className={ALL_LINK}>{t('manager.all')}</Link>
          </div>
          <div className="space-y-2">
            {loading && <p className="text-xs text-[var(--sy-muted)]">{t('manager.loading')}</p>}
            {!loading && reports.length === 0 && <p className="text-xs text-[var(--sy-muted)]">{t('manager.noReports')}</p>}
            {reports.slice(0, 5).map(r => (
              <Link key={r.session_id} to={`/reports/${r.session_id}/${reportAudience}`} className={`${ROW_CARD} block`}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[13.5px] font-semibold text-[var(--sy-text)] truncate">{r.subject_name || t('manager.fallbackSubject')}</span>
                  <span className="text-xs font-semibold text-[var(--sy-muted)] shrink-0">
                    {r.use_case ? t(`glossary:useCase.${snakeToCamel(r.use_case)}`, { defaultValue: r.use_case.replace(/_/g, ' ') }).toUpperCase() : ''}
                  </span>
                </div>
                <div className="text-xs text-[var(--sy-muted)] mt-1 tabular-nums">
                  {r.session_id?.slice(0, 8)}{(r.generated_at || r.created_at) ? ` · ${formatRelativeTime(r.generated_at || r.created_at, t)}` : ''}
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Recent activity */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="section-label">{t('manager.recentActivity')}</h3>
            <Link to="/notifications" className={ALL_LINK}>{t('manager.all')}</Link>
          </div>
          <div className="space-y-2">
            {loading && <p className="text-xs text-[var(--sy-muted)]">{t('manager.loading')}</p>}
            {!loading && notifications.length === 0 && <p className="text-xs text-[var(--sy-muted)]">{t('manager.noActivity')}</p>}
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

// A link only where this role may open the target; plain text otherwise (no 403 page)
function MaybeLink({ to, className, children }) {
  if (to) return <Link to={to} className={className}>{children}</Link>;
  return <div className={className}>{children}</div>;
}

const ROW_CARD = 'rounded-[18px] border border-[var(--sy-rim)] bg-[var(--sy-glass)] px-4 py-3 transition-colors hover:bg-[var(--sy-glass-2)]';
const ALL_LINK = 'inline-flex min-h-11 items-center rounded-full px-3 -me-3 text-[12.5px] font-semibold text-[var(--sy-text)] hover:bg-[var(--sy-well)]';

function StatCard({ label, value, sub, color }) {
  // Dot by meaning: good / bad for platform health, pine = in progress, faint = unknown.
  const dotMap = {
    emerald: 'var(--sy-good)',
    rose: 'var(--sy-bad)',
    teal: TONE.pine,
    amber: TONE.pine,
    faint: TONE.faint,
  };
  return (
    <div className="glass-card p-5">
      <p className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--sy-muted)] mb-2">
        <span aria-hidden="true" className="w-2 h-2 shrink-0 rounded-full" style={{ background: dotMap[color] || dotMap.teal }} />
        {label}
      </p>
      <p
        className="text-[clamp(22px,2.2vw,28px)] font-semibold leading-tight tracking-[-0.02em] tabular-nums"
        style={{ color: color === 'rose' ? 'var(--sy-bad)' : 'var(--sy-text)' }}
      >
        {value}
      </p>
      {sub && <p className="text-xs text-[var(--sy-muted)] mt-2">{sub}</p>}
    </div>
  );
}
