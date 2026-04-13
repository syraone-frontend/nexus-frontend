import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import api, { API_ROOT_URL } from '@/services/api';

/* ── Static governance configuration ── */
const V1_RULES = [
  { rule: 'P1 — Absolute Block', detail: 'Derailment Risk Index permanently blocked', status: 'active', color: '#fb7185' },
  { rule: 'P2 — Validity Gate', detail: 'INVALID/INCOMPLETE sessions suppress all outputs', status: 'active', color: '#34d399' },
  { rule: 'P3 — Use Case Gate', detail: 'V1: developmental + hiring_support only', status: 'active', color: '#34d399' },
  { rule: 'P4 — Response Quality', detail: 'RQ-3→HIDDEN, RQ-4→NOT_GENERATED', status: 'active', color: '#34d399' },
  { rule: 'P5 — Construct Restriction', detail: 'D3/D5 blocked for hiring, MV_HIGH→HIDDEN', status: 'active', color: '#34d399' },
  { rule: 'P6 — Confidence Gate', detail: 'UNACCEPTABLE→HIDDEN, LOW→DOWNGRADED', status: 'active', color: '#34d399' },
  { rule: 'P7 — Audience Gate', detail: 'Role-based content filtering', status: 'active', color: '#22d3ee' },
];

const NON_NEGOTIABLES = [
  'V1 = developmental + hiring_support only',
  'Derailment Risk Index BLOCKED entirely',
  'No omnibus total-person score — ever',
  'Role-fit requires validated blueprint',
  'Audit failure blocks ALL operations (SEV-1)',
  'Consent is per-use-case, separate, revocable',
];

export default function GovernanceDashboard() {
  const { user } = useAuth();
  const [systemHealth, setSystemHealth] = useState(null);
  const [pendingReviewCount, setPendingReviewCount] = useState(null);

  useEffect(() => {
    // Check system health (at root, not under /api/v1)
    fetch(`${API_ROOT_URL}/health`)
      .then(r => setSystemHealth(r.ok ? 'ok' : 'error'))
      .catch(() => setSystemHealth('error'));

    // Load blueprints pending review
    api.get('/blueprints').then(r => {
      if (Array.isArray(r.data)) {
        const pending = r.data.filter(bp =>
          (bp.status || '').toLowerCase() === 'under_review'
        ).length;
        setPendingReviewCount(pending);
      }
    }).catch(() => {});
  }, []);

  return (
    <div className="space-y-8">
      <div className="relative">
        <div className="absolute -top-20 -left-20 w-64 h-64 bg-rose-500/[0.07] rounded-full blur-[100px] pointer-events-none" />
        <div className="relative">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-[0.3em] mb-2">Governance Portal</p>
          <h1 className="text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
            Welcome, <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-pink-400">{user?.full_name}</span>
          </h1>
          <p className="text-sm text-[var(--text-primary)]/25 mt-2">Oversee platform governance, blueprint approvals, and compliance</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">Governance Rules</p>
          <p className="text-3xl font-bold font-mono text-rose-400">7</p>
          <p className="text-xs text-[var(--text-faint)] mt-2">P1-P7 active</p>
        </div>
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">Non-Negotiables</p>
          <p className="text-3xl font-bold font-mono text-amber-400">6</p>
          <p className="text-xs text-[var(--text-faint)] mt-2">PRD mandates enforced</p>
        </div>
        <div className="glass-card p-6">
          <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest mb-2">Pending Review</p>
          <p className="text-3xl font-bold font-mono text-violet-400">
            {pendingReviewCount !== null ? pendingReviewCount : '-'}
          </p>
          <p className="text-xs text-[var(--text-faint)] mt-2">Blueprints awaiting sign-off</p>
        </div>
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-2">
            <span className={`w-2 h-2 rounded-full animate-glow-pulse ${systemHealth === 'ok' ? 'bg-emerald-400' : systemHealth === 'error' ? 'bg-rose-400' : 'bg-amber-400'}`}
                  style={{color: systemHealth === 'ok' ? '#34d399' : systemHealth === 'error' ? '#fb7185' : '#fbbf24'}} />
            <p className="text-xs text-[var(--text-faint)] uppercase tracking-widest">Compliance</p>
          </div>
          <p className={`text-3xl font-bold ${systemHealth === 'ok' ? 'text-emerald-400' : systemHealth === 'error' ? 'text-rose-400' : 'text-amber-400'}`}>
            {systemHealth === 'ok' ? '100%' : systemHealth === 'error' ? 'CHECK' : '...'}
          </p>
          <p className="text-xs text-[var(--text-faint)] mt-2">{systemHealth === 'ok' ? 'All systems governed' : systemHealth === 'error' ? 'System issue detected' : 'Checking systems...'}</p>
        </div>
      </div>

      <div>
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Link to="/admin/blueprints" className="glass-card p-5 group hover-float">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-rose-400 transition-colors">Review Blueprints</p>
                <p className="text-xs text-[var(--text-faint)] mt-1">Approve or reject role blueprints awaiting governance sign-off</p>
              </div>
              {pendingReviewCount !== null && pendingReviewCount > 0 && (
                <span className="text-xs font-bold font-mono px-2 py-1 rounded-full bg-violet-400/10 text-violet-400 border border-violet-400/20">
                  {pendingReviewCount}
                </span>
              )}
            </div>
          </Link>
          <Link to="/admin/governance" className="glass-card p-5 group hover-float">
            <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-rose-400 transition-colors">Governance Overview</p>
            <p className="text-xs text-[var(--text-faint)] mt-1">View platform governance status and compliance details</p>
          </Link>
        </div>
      </div>

      <div className="glass-card p-6">
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">P1-P7 Rule Status</h2>
        <div className="space-y-3">
          {V1_RULES.map((r, i) => (
            <div key={i} className="flex items-center gap-4 p-3 rounded-lg bg-transparent hover:bg-transparent transition-colors">
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: r.color }} />
              <div className="flex-1">
                <p className="text-sm font-medium text-[var(--text-secondary)]">{r.rule}</p>
                <p className="text-xs text-[var(--text-faint)]">{r.detail}</p>
              </div>
              <span className="text-xs font-mono text-emerald-400 uppercase">{r.status}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="glass-card p-6">
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">Non-Negotiable Mandates</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {NON_NEGOTIABLES.map((rule, i) => (
            <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-transparent">
              <span className="text-rose-400 mt-0.5">&#10022;</span>
              <p className="text-sm text-[var(--text-muted)]">{rule}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
