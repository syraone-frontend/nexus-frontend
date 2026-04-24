import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import api from '@/services/api';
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

export default function AssessorDashboard() {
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
        eyebrow="Assessor Portal"
        title={`Welcome, ${user?.full_name || 'Assessor'}`}
        subtitle="Session throughput + recent reports ready for review."
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Total sessions" value={metrics.total} sub={loading ? 'loading…' : 'all time'} color="teal" />
        <StatCard label="In progress" value={metrics.inProgress} sub="candidate is actively taking" color="amber" />
        <StatCard label="Awaiting scoring" value={metrics.awaitingScore} sub="submitted, not yet scored" color="rose" />
        <StatCard label="Reports" value={metrics.reports} sub={`${loading ? '' : 'ready to view'}`} color="teal" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Link to="/admin/sessions" className="glass-card p-5 group hover-float">
          <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">All sessions →</p>
          <p className="text-xs text-[var(--text-faint)] mt-1">Filter by status, use-case, candidate.</p>
        </Link>
        <Link to="/reports" className="glass-card p-5 group hover-float">
          <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">Reports →</p>
          <p className="text-xs text-[var(--text-faint)] mt-1">Cinematic view + PDF download.</p>
        </Link>
        <Link to="/admin/qc" className="glass-card p-5 group hover-float">
          <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">QC review →</p>
          <p className="text-xs text-[var(--text-faint)] mt-1">Flagged sessions needing inspection.</p>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent completed sessions */}
        <div>
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.22em] font-mono">Recent sessions</h3>
            <Link to="/admin/sessions" className="text-[10px] text-teal-400 hover:text-teal-300 uppercase tracking-widest font-mono">All →</Link>
          </div>
          <div className="space-y-2">
            {loading && <p className="text-xs text-[var(--text-faint)]">Loading…</p>}
            {!loading && sessions.length === 0 && <p className="text-xs text-[var(--text-faint)]">No sessions yet.</p>}
            {sessions.slice(0, 6).map(s => {
              const status = (s.status || '').toLowerCase();
              const statusColor = ['completed', 'finished', 'scored'].includes(status) ? 'text-emerald-400'
                : ['in_progress', 'active', 'started'].includes(status) ? 'text-amber-400'
                : 'text-[var(--text-faint)]';
              return (
                <Link key={s.id} to={`/admin/sessions/${s.id}`} className="glass-card p-3 block hover-float">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm text-[var(--text-primary)] truncate">
                      {s.candidate_email || s.candidate_name || s.id.slice(0, 8) + '…'}
                    </span>
                    <span className={`text-[10px] tracking-wider font-mono shrink-0 ${statusColor}`}>
                      {(s.status || 'UNKNOWN').toUpperCase()}
                    </span>
                  </div>
                  <div className="text-[10px] text-[var(--text-faint)] font-mono mt-1 flex items-center gap-2">
                    <span>{(s.use_case || '').replace(/_/g, ' ').toUpperCase()}</span>
                    {s.completion_ratio != null && <span>· {Math.round(s.completion_ratio * 100)}% complete</span>}
                    {s.completed_at && <span>· {timeAgo(s.completed_at)}</span>}
                  </div>
                </Link>
              );
            })}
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
            {!loading && notifications.length === 0 && <p className="text-xs text-[var(--text-faint)]">No activity yet.</p>}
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
