import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import api, { API_ROOT_URL } from '@/services/api';

export default function ManagerDashboard() {
  const { user } = useAuth();
  const [systemHealth, setSystemHealth] = useState(null);
  const [blueprintCount, setBlueprintCount] = useState(null);

  useEffect(() => {
    // Check system health (at root, not under /api/v1)
    fetch(`${API_ROOT_URL}/health`)
      .then(r => setSystemHealth(r.ok ? 'ok' : 'error'))
      .catch(() => setSystemHealth('error'));

    // Try to load blueprints (managers may have access)
    api.get('/blueprints').then(r => {
      if (Array.isArray(r.data)) setBlueprintCount(r.data.length);
    }).catch(() => {});
  }, []);

  return (
    <div className="space-y-8">
      <div className="relative">
        <div className="absolute -top-20 -left-20 w-64 h-64 bg-amber-500/[0.07] rounded-full blur-[100px] pointer-events-none" />
        <div className="relative">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-[0.3em] mb-2">Manager Portal</p>
          <h1 className="text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
            Welcome, <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-400">{user?.full_name}</span>
          </h1>
          <p className="text-sm text-[var(--text-primary)]/25 mt-2">Manage role blueprints and review team reports</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">Your Role</p>
          <p className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-400 capitalize">{user?.role}</p>
          <p className="text-xs text-[var(--text-faint)] mt-2">Hiring & development oversight</p>
        </div>
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-2">
            <span className={`w-2 h-2 rounded-full animate-glow-pulse ${systemHealth === 'ok' ? 'bg-emerald-400' : systemHealth === 'error' ? 'bg-rose-400' : 'bg-amber-400'}`}
                  style={{color: systemHealth === 'ok' ? '#34d399' : systemHealth === 'error' ? '#fb7185' : '#fbbf24'}} />
            <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest">Platform Status</p>
          </div>
          <p className={`text-2xl font-bold ${systemHealth === 'ok' ? 'text-emerald-400' : systemHealth === 'error' ? 'text-rose-400' : 'text-amber-400'}`}>
            {systemHealth === 'ok' ? 'Operational' : systemHealth === 'error' ? 'Issue Detected' : 'Checking...'}
          </p>
          <p className="text-xs text-[var(--text-faint)] mt-2">Nexus v0.1.0</p>
        </div>
        {blueprintCount !== null && (
          <div className="glass-card p-6">
            <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">Assessments</p>
            <p className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-400 font-mono">{blueprintCount}</p>
            <p className="text-xs text-[var(--text-faint)] mt-2">Total assessment templates</p>
          </div>
        )}
      </div>

      <div>
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">Your Tools</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Link to="/reports" className="glass-card p-5 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-amber-400 transition-colors">View Reports</p>
            <p className="text-xs text-[var(--text-faint)] mt-1">Access candidate assessment reports and role-fit results</p>
          </Link>
          <Link to="/admin/blueprints" className="glass-card p-5 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-amber-400 transition-colors">Assessments</p>
            <p className="text-xs text-[var(--text-faint)] mt-1">Define and manage role requirements for hiring</p>
          </Link>
          <Link to="/role-fit" className="glass-card p-5 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-amber-400 transition-colors">Role-Fit Results</p>
            <p className="text-xs text-[var(--text-faint)] mt-1">View candidate-role fit scores and recommendations</p>
          </Link>
        </div>
      </div>

      <div className="glass-card p-6">
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">Assessment Workflow</h2>
        <div className="flex items-center justify-between">
          {['Blueprint Created', 'Candidate Assessed', 'Scores Generated', 'Role-Fit Computed', 'Report Delivered'].map((step, i) => (
            <div key={i} className="flex flex-col items-center gap-2 relative">
              {i > 0 && <div className="absolute right-full top-[10px] w-full h-px bg-gradient-to-r from-transparent to-white/[0.08]" />}
              <div className="w-5 h-5 rounded-full bg-amber-400/20 border border-amber-400/40 flex items-center justify-center">
                <span className="text-[8px] text-amber-400 font-bold">{i + 1}</span>
              </div>
              <span className="text-[10px] text-[var(--text-faint)] text-center max-w-[80px]">{step}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
