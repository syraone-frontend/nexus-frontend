import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import api from '@/services/api';
import LoadingSpinner from '@/components/common/LoadingSpinner';

export default function AssessorDashboard() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/sessions/admin/all').then(r => setSessions(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner text="Loading assessor dashboard..." />;

  const completed = sessions.filter(s => s.status === 'completed');
  const inProgress = sessions.filter(s => s.status === 'in_progress');

  return (
    <div className="space-y-8">
      <div className="relative">
        <div className="absolute -top-20 -left-20 w-64 h-64 bg-violet-500/[0.07] rounded-full blur-[100px] pointer-events-none" />
        <div className="relative">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-[0.3em] mb-2">Assessor Portal</p>
          <h1 className="text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
            Welcome, <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-fuchsia-400">{user?.full_name}</span>
          </h1>
          <p className="text-sm text-[var(--text-primary)]/25 mt-2">Review sessions and generate assessment reports</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">Total Sessions</p>
          <p className="text-3xl font-bold font-mono text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-fuchsia-400">{sessions.length}</p>
        </div>
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">Completed</p>
          <p className="text-3xl font-bold font-mono text-emerald-400">{completed.length}</p>
        </div>
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">In Progress</p>
          <p className="text-3xl font-bold font-mono text-amber-400">{inProgress.length}</p>
        </div>
      </div>

      <div>
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Link to="/admin/sessions" className="glass-card p-5 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-violet-400 transition-colors">View All Sessions</p>
            <p className="text-xs text-[var(--text-faint)] mt-1">Browse and review assessment sessions</p>
          </Link>
          <Link to="/reports" className="glass-card p-5 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-violet-400 transition-colors">Generate Reports</p>
            <p className="text-xs text-[var(--text-faint)] mt-1">Create assessment reports for candidates</p>
          </Link>
        </div>
      </div>

      {completed.length > 0 && (
        <div>
          <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">Recent Completed Sessions</h2>
          <div className="glass-card overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--divider)]">
                  <th className="text-left p-4 text-xs text-[var(--text-faint)] uppercase">Session ID</th>
                  <th className="text-left p-4 text-xs text-[var(--text-faint)] uppercase">Use Case</th>
                  <th className="text-left p-4 text-xs text-[var(--text-faint)] uppercase">Completion</th>
                  <th className="text-left p-4 text-xs text-[var(--text-faint)] uppercase">Date</th>
                </tr>
              </thead>
              <tbody>
                {completed.slice(0, 5).map(s => (
                  <tr key={s.id} className="border-b border-[var(--divider)] hover:bg-transparent transition-colors">
                    <td className="p-4 text-sm font-mono text-[var(--text-muted)]">{s.id.slice(0, 8)}...</td>
                    <td className="p-4 text-sm text-[var(--text-muted)]">{s.use_case}</td>
                    <td className="p-4 text-sm font-mono text-emerald-400">{((s.completion_ratio || 0) * 100).toFixed(0)}%</td>
                    <td className="p-4 text-sm text-[var(--text-faint)]">{s.completed_at ? new Date(s.completed_at).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
