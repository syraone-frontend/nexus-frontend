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
        <div className="absolute -top-20 -left-20 w-64 h-64 bg-[#d4a853]/[0.07] rounded-full blur-[100px] pointer-events-none" />
        <div className="relative">
          <p className="text-xs text-white/30 uppercase tracking-[0.3em] mb-2">Candidate Portal</p>
          <h1 className="text-3xl font-bold text-white tracking-tight">
            Welcome, <span className="text-[#d4a853]">{user?.full_name}</span>
          </h1>
          <p className="text-sm text-slate-400 mt-2">Your assessment overview and quick actions</p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#111827] border border-white/[0.08] rounded-lg p-6 relative">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#d4a853] to-transparent" />
          <p className="text-xs text-slate-400 uppercase tracking-widest mb-2">Total Assessments</p>
          <p className="text-3xl font-bold font-mono text-white">{sessions.length}</p>
          <p className="text-xs text-white/30 mt-2">Assigned to you</p>
        </div>
        <div className="bg-[#111827] border border-white/[0.08] rounded-lg p-6 relative">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#b8942e] to-transparent" />
          <p className="text-xs text-slate-400 uppercase tracking-widest mb-2">Pending</p>
          <p className="text-3xl font-bold font-mono text-amber-400">{pending.length}</p>
          <p className="text-xs text-white/30 mt-2">{pending.length > 0 ? 'Action required' : 'All caught up'}</p>
        </div>
        <div className="bg-[#111827] border border-white/[0.08] rounded-lg p-6 relative">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#917520] to-transparent" />
          <p className="text-xs text-slate-400 uppercase tracking-widest mb-2">Completed</p>
          <p className="text-3xl font-bold font-mono text-emerald-400">{completed.length}</p>
          <p className="text-xs text-white/30 mt-2">{completed.length > 0 ? 'Reports available' : 'None yet'}</p>
        </div>
      </div>

      {/* Next assessment action */}
      {latestPending ? (
        <div className="bg-[#111827] border border-white/[0.08] rounded-lg p-6 relative">
          <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full bg-gradient-to-b from-[#d4a853] to-transparent" />
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2 h-2 rounded-full bg-[#d4a853] animate-glow-pulse" style={{color: '#d4a853'}} />
                <p className="text-sm font-medium text-white/70">Assessment Waiting</p>
              </div>
              <p className="text-xs text-white/40 mt-1 capitalize">{latestPending.use_case?.replace(/_/g, ' ') || 'Assessment'}</p>
              <p className="text-xs text-white/30 mt-1">
                {latestPending.status === 'not_started' ? 'Ready to begin' : `${Math.round((latestPending.completion_ratio || 0) * 100)}% complete`}
              </p>
            </div>
            <Link
              to={`/assessment/${latestPending.id}`}
              className="px-6 py-2.5 rounded-lg bg-[#d4a853] text-[#0a0f1a] font-semibold text-sm hover:bg-[#b8942e] shadow-[0_0_20px_rgba(212,168,83,0.3)] hover:shadow-[0_0_30px_rgba(212,168,83,0.5)] transition-all duration-300"
            >
              {latestPending.status === 'not_started' ? 'Start Now' : 'Resume'}
            </Link>
          </div>
        </div>
      ) : sessions.length === 0 ? (
        <div className="bg-[#111827] border border-white/[0.08] rounded-lg p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl text-[#d4a853]/40">◈</span>
          </div>
          <p className="text-sm text-white/40">No assessments assigned yet.</p>
          <p className="text-xs text-white/25 mt-1">Contact your administrator to get started.</p>
        </div>
      ) : null}

      {/* Quick links */}
      <div>
        <h2 className="text-sm text-[#d4a853] uppercase tracking-widest mb-4 font-medium letter-spacing-[0.2em]">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Link to="/assessments" className="bg-[#111827] border border-white/[0.08] rounded-lg p-5 group hover-float">
            <p className="text-sm font-medium text-white/70 group-hover:text-[#d4a853] transition-colors">View All Assessments</p>
            <p className="text-xs text-white/30 mt-1">See all your assigned assessments and their status</p>
          </Link>
          <Link to="/reports" className="bg-[#111827] border border-white/[0.08] rounded-lg p-5 group hover-float">
            <p className="text-sm font-medium text-white/70 group-hover:text-[#d4a853] transition-colors">View Reports</p>
            <p className="text-xs text-white/30 mt-1">Access your completed assessment reports</p>
          </Link>
        </div>
      </div>

      {/* Recent completed */}
      {completed.length > 0 && (
        <div>
          <h2 className="text-sm text-[#d4a853] uppercase tracking-widest mb-4 font-medium">Recent Results</h2>
          <div className="space-y-2">
            {completed.slice(0, 3).map(s => (
              <div key={s.id} className="bg-[#111827] border border-white/[0.08] rounded-lg p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm text-white/60 capitalize">{s.use_case?.replace(/_/g, ' ') || 'Assessment'}</p>
                  <p className="text-xs text-white/30">{s.completed_at ? new Date(s.completed_at).toLocaleDateString() : '—'}</p>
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
