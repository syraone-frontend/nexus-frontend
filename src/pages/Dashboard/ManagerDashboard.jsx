import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import api, { API_ROOT_URL } from '@/services/api';
import PageHeader from '@/components/common/PageHeader';

function timeAgo(ts) {
  if (!ts) return '';
  const t = new Date(ts).getTime();
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export default function ManagerDashboard() {
  const { user } = useAuth();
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
        if (rep.status === 'fulfilled') setReports(Array.isArray(rep.value.data) ? rep.value.data : (rep.value.data?.reports || []));
        if (noti.status === 'fulfilled') setNotifications(Array.isArray(noti.value.data) ? noti.value.data : []);
        try {
          const s = await api.get('/sessions/admin/all?limit=50');
          if (!cancelled) setSessions(Array.isArray(s.data) ? s.data : (s.data?.sessions || []));
        } catch { /* sessions endpoint may 403 for non-admin; silent */ }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, []);

  // Derived metrics
  const metrics = useMemo(() => {
    const bpApproved = blueprints.filter(b => b.approval_status === 'approved' || b.approval_status === 'validated').length;
    const bpDraft    = blueprints.filter(b => b.approval_status === 'draft' || b.approval_status === 'under_review').length;

    const now = Date.now();
    const recentReports = reports.filter(r => r.created_at && (now - new Date(r.created_at).getTime()) < 7 * 24 * 60 * 60 * 1000).length;

    const inProgress = sessions.filter(s => ['in_progress', 'active', 'started'].includes(s.status?.toLowerCase())).length;
    const completed  = sessions.filter(s => ['completed', 'finished', 'scored'].includes(s.status?.toLowerCase())).length;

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
        eyebrow="Manager Portal"
        title={`Welcome, ${user?.full_name || 'Manager'}`}
        subtitle="Platform status, assessment pipeline, and recent events."
      />

      {/* Top stat strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="Platform"
          value={
            systemHealth === null
              ? '—'
              : healthOk ? 'Operational' : 'Degraded'
          }
          sub={systemHealth ? `v${systemHealth.version || '0.1.0'}` : 'checking…'}
          color={healthOk ? 'emerald' : systemHealth ? 'rose' : 'faint'}
        />
        <StatCard
          label="Blueprints"
          value={metrics.bpTotal}
          sub={`${metrics.bpApproved} approved · ${metrics.bpDraft} drafting`}
          color="teal"
        />
        <StatCard
          label="Sessions in progress"
          value={metrics.sessionsInProgress}
          sub={`${metrics.sessionsCompleted} completed`}
          color="amber"
        />
        <StatCard
          label="Reports"
          value={metrics.reportsTotal}
          sub={`${metrics.recentReports} in last 7 days`}
          color="teal"
        />
      </div>

      {/* Workflow strip */}
      <div className="glass-card p-5">
        <h3 className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] font-mono mb-5">Assessment Workflow</h3>
        <div className="flex items-start gap-2 overflow-x-auto pb-1">
          {[
            { step: '01', label: 'Blueprint Created', value: metrics.bpTotal, to: '/admin/blueprints' },
            { step: '02', label: 'Candidate Assessed', value: metrics.sessionsCompleted, to: '/admin/sessions' },
            { step: '03', label: 'Scores Generated', value: metrics.reportsTotal, to: '/reports' },
            { step: '04', label: 'Role-Fit Computed', value: metrics.reportsTotal, to: '/admin/role-fit' },
            { step: '05', label: 'Report Delivered', value: metrics.reportsTotal, to: '/reports' },
          ].map((s, i) => (
            <div key={s.step} className="flex items-start gap-3 min-w-[160px]">
              {i > 0 && <div className="h-px flex-1 bg-white/[0.06] mt-4" style={{ minWidth: 12 }} />}
              <Link to={s.to} className="group flex flex-col items-center gap-2 min-w-[120px]">
                <div className="w-8 h-8 rounded-full border border-teal-400/30 bg-teal-400/5 flex items-center justify-center text-teal-400 text-[10px] font-mono group-hover:bg-teal-400/15 group-hover:border-teal-400/60 transition-colors">
                  {s.step}
                </div>
                <div className="text-center">
                  <div className="text-xs text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">{s.label}</div>
                  <div className="text-lg font-mono text-[var(--text-primary)] mt-1 tabular-nums">{s.value}</div>
                </div>
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* Two-column lower area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent reports */}
        <div>
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] font-mono">Recent reports</h3>
            <Link to="/reports" className="text-[10px] text-teal-400 hover:text-teal-300 uppercase tracking-widest font-mono">All →</Link>
          </div>
          <div className="space-y-2">
            {loading && <p className="text-xs text-[var(--text-faint)]">Loading…</p>}
            {!loading && reports.length === 0 && <p className="text-xs text-[var(--text-faint)]">No reports yet.</p>}
            {reports.slice(0, 5).map(r => (
              <Link key={r.session_id} to={`/reports/${r.session_id}/admin`} className="glass-card p-3 block hover-float">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm text-[var(--text-primary)] truncate">{r.subject_name || '—'}</span>
                  <span className="text-[10px] text-[var(--text-faint)] tracking-wider font-mono shrink-0">
                    {r.use_case ? r.use_case.replace(/_/g, ' ').toUpperCase() : ''}
                  </span>
                </div>
                <div className="text-[10px] text-[var(--text-faint)] font-mono mt-1">
                  {r.session_id?.slice(0, 8)}{r.created_at ? ` · ${timeAgo(r.created_at)}` : ''}
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Recent activity */}
        <div>
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] font-mono">Recent activity</h3>
            <Link to="/notifications" className="text-[10px] text-teal-400 hover:text-teal-300 uppercase tracking-widest font-mono">All →</Link>
          </div>
          <div className="space-y-2">
            {loading && <p className="text-xs text-[var(--text-faint)]">Loading…</p>}
            {!loading && notifications.length === 0 && <p className="text-xs text-[var(--text-faint)]">No activity yet — it will populate as scoring runs and reviews happen.</p>}
            {notifications.slice(0, 5).map(n => (
              <div key={n.id} className="glass-card p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm text-[var(--text-primary)]">{n.title}</span>
                  <span className="text-[10px] text-[var(--text-faint)] tracking-wider font-mono shrink-0">{timeAgo(n.created_at)}</span>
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
