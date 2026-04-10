import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import api from '@/services/api';
import LoadingSpinner from '@/components/common/LoadingSpinner';

export default function CandidateDashboardHome() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/sessions/my/sessions').then(r => setSessions(r.data || [])).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner text="Loading dashboard..." />;

  const pending = sessions.filter(s => ['not_started', 'in_progress', 'paused'].includes(s.status));
  const completed = sessions.filter(s => s.status === 'completed');
  const latestPending = pending[0];

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <div className="relative">
        <div className="absolute -top-20 -left-20 w-64 h-64 bg-[#2DB4A5]/[0.07] rounded-full blur-[100px] pointer-events-none" />
        <div className="relative">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-[0.3em] mb-2">Candidate Portal</p>
          <h1 className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            Welcome, <span className="text-[#2DB4A5]">{user?.full_name}</span>
          </h1>
          <p className="text-sm text-[var(--text-faint)] mt-2">Your assessment overview and quick actions</p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-6 relative">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#2DB4A5] to-transparent" />
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">Total Assessments</p>
          <p className="text-3xl font-bold font-mono text-[var(--text-primary)]">{sessions.length}</p>
          <p className="text-xs text-[var(--text-faint)] mt-2">Assigned to you</p>
        </div>
        <div className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-6 relative">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#1A968A] to-transparent" />
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">Pending</p>
          <p className="text-3xl font-bold font-mono text-amber-400">{pending.length}</p>
          <p className="text-xs text-[var(--text-faint)] mt-2">{pending.length > 0 ? 'Action required' : 'All caught up'}</p>
        </div>
        <div className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-6 relative">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#1A968A] to-transparent" />
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">Completed</p>
          <p className="text-3xl font-bold font-mono text-emerald-400">{completed.length}</p>
          <p className="text-xs text-[var(--text-faint)] mt-2">{completed.length > 0 ? 'Reports available' : 'None yet'}</p>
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
                <p className="text-sm font-medium text-[var(--text-secondary)]">Assessment Waiting</p>
              </div>
              <p className="text-xs text-[var(--text-faint)] mt-1 capitalize">{latestPending.use_case?.replace(/_/g, ' ') || 'Assessment'}</p>
              <p className="text-xs text-[var(--text-faint)] mt-1">
                {latestPending.status === 'not_started' ? 'Ready to begin' : `${Math.round((latestPending.completion_ratio || 0) * 100)}% complete`}
              </p>
            </div>
            <Link
              to={`/assessment/${latestPending.id}`}
              className="px-6 py-2.5 rounded-lg bg-[#2DB4A5] text-white font-semibold text-sm hover:bg-[#1A968A] shadow-[0_0_20px_rgba(45,180,165,0.3)] hover:shadow-[0_0_30px_rgba(45,180,165,0.5)] transition-all duration-300"
            >
              {latestPending.status === 'not_started' ? 'Start Now' : 'Resume'}
            </Link>
          </div>
        </div>
      ) : sessions.length === 0 ? (
        <div className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-transparent border border-[var(--divider)] flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl text-[#2DB4A5]/40">◈</span>
          </div>
          <p className="text-sm text-[var(--text-faint)]">No assessments assigned yet.</p>
          <p className="text-xs text-[var(--text-primary)]/25 mt-1">Contact your administrator to get started.</p>
        </div>
      ) : null}

      {/* Quick links */}
      <div>
        <h2 className="text-sm text-[#2DB4A5] uppercase tracking-widest mb-4 font-medium letter-spacing-[0.2em]">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Link to="/assessments" className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-5 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-[#2DB4A5] transition-colors">View All Assessments</p>
            <p className="text-xs text-[var(--text-faint)] mt-1">See all your assigned assessments and their status</p>
          </Link>
          <Link to="/reports" className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-5 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-[#2DB4A5] transition-colors">View Reports</p>
            <p className="text-xs text-[var(--text-faint)] mt-1">Access your completed assessment reports</p>
          </Link>
        </div>
      </div>

      {/* Recent completed */}
      {completed.length > 0 && (
        <div>
          <h2 className="text-sm text-[#2DB4A5] uppercase tracking-widest mb-4 font-medium">Recent Results</h2>
          <div className="space-y-2">
            {completed.slice(0, 3).map(s => (
              <div key={s.id} className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm text-[var(--text-muted)] capitalize">{s.use_case?.replace(/_/g, ' ') || 'Assessment'}</p>
                  <p className="text-xs text-[var(--text-faint)]">{s.completed_at ? new Date(s.completed_at).toLocaleDateString() : '—'}</p>
                </div>
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-emerald-400/10 text-emerald-400 border border-emerald-400/20">Completed</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
