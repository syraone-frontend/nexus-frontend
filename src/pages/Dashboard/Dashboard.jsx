import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import api from '@/services/api';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar,
} from 'recharts';

/* ── Mock Data ── */
const mockSessionData = [
  { day: 'Mon', sessions: 4 },
  { day: 'Tue', sessions: 7 },
  { day: 'Wed', sessions: 5 },
  { day: 'Thu', sessions: 12 },
  { day: 'Fri', sessions: 9 },
  { day: 'Sat', sessions: 3 },
  { day: 'Sun', sessions: 6 },
];

const mockDomainData = [
  { domain: 'D1 — Character', score: 78, color: '#22d3ee' },
  { domain: 'D2 — Thinking', score: 62, color: '#34d399' },
  { domain: 'D4 — Emotional', score: 85, color: '#a78bfa' },
];

const mockConfidenceData = [
  { name: 'HIGH', value: 65, color: '#34d399' },
  { name: 'MODERATE', value: 25, color: '#fbbf24' },
  { name: 'LOW', value: 8, color: '#fb923c' },
  { name: 'UNACCEPTABLE', value: 2, color: '#fb7185' },
];

const mockQCHealth = [
  { type: 'Straightlining', count: 0, color: '#34d399' },
  { type: 'Latency', count: 1, color: '#fbbf24' },
  { type: 'Missingness', count: 0, color: '#34d399' },
  { type: 'Fatigue', count: 2, color: '#fb7185' },
];

const mockActivity = [
  { text: 'Session #abc123 completed', detail: 'candidate_42', time: '2 min ago', color: '#34d399' },
  { text: 'Report generated', detail: 'admin', time: '5 min ago', color: '#22d3ee' },
  { text: 'Bank uploaded — 543 items', detail: 'v1.0', time: '1 hour ago', color: '#a78bfa' },
  { text: 'QC flag resolved', detail: 'latency', time: '3 hours ago', color: '#fbbf24' },
];

/* ── Pipeline Stages ── */
const pipelineStages = [
  { name: 'Response', status: 'active' },
  { name: 'Item Scoring', status: 'active' },
  { name: 'Aggregation', status: 'active' },
  { name: 'Standardization', status: 'active' },
  { name: 'QC', status: 'active' },
  { name: 'Governance', status: 'active' },
  { name: 'Domain 6', status: 'partial' },
  { name: 'Role-Fit', status: 'active' },
  { name: 'Reporting', status: 'active' },
];

/* ── Item Method Distribution ── */
const mockItemMethods = [
  { method: 'Contextual', count: 200 },
  { method: 'Likert', count: 187 },
  { method: 'Cognitive', count: 90 },
  { method: 'Forced Choice', count: 54 },
  { method: 'SJT', count: 12 },
];

/* ── Bank Governance State ── */
const mockGovernanceState = [
  { state: 'Production', count: 380 },
  { state: 'Pilot', count: 120 },
  { state: 'Research', count: 43 },
];

/* ── Role-Fit Data ── */
const mockBlueprints = [
  { status: 'Approved', count: 5, color: '#34d399' },
  { status: 'Validated', count: 3, color: '#22d3ee' },
  { status: 'Under Review', count: 4, color: '#fbbf24' },
  { status: 'Draft', count: 7, color: '#fb923c' },
];

const mockFitScores = [
  { role: 'Engineering Lead', score: 87, label: 'Strong Fit', color: '#34d399' },
  { role: 'Product Manager', score: 72, label: 'Conditional Fit', color: '#fbbf24' },
  { role: 'Data Scientist', score: 91, label: 'Strong Fit', color: '#34d399' },
  { role: 'UX Researcher', score: 64, label: 'Conditional Fit', color: '#fbbf24' },
  { role: 'QA Analyst', score: 55, label: 'Weak Fit', color: '#fb923c' },
];

/* ── System Health ── */
const mockSystemHealth = [
  { name: 'Database', status: 'Connected', color: '#34d399', note: '' },
  { name: 'Audit System', status: 'Active', color: '#34d399', note: 'SEV-1 Protected' },
  { name: 'Auth Service', status: 'Operational', color: '#34d399', note: '' },
  { name: 'Scoring Engine', status: 'Ready', color: '#34d399', note: '' },
  { name: 'Governance', status: 'V1 Active', color: '#22d3ee', note: '' },
  { name: 'API Version', status: '0.1.0', color: '#a78bfa', note: '' },
];

/* ── Dimension Heatmap Data ── */
const mockDimensions = [
  { id: 'D1.1', label: 'Integrity', score: 4.2, domain: 'D1 — Character' },
  { id: 'D1.2', label: 'Accountability', score: 3.8, domain: 'D1 — Character' },
  { id: 'D1.3', label: 'Resilience', score: 4.5, domain: 'D1 — Character' },
  { id: 'D1.4', label: 'Humility', score: 3.6, domain: 'D1 — Character' },
  { id: 'D1.5', label: 'Courage', score: 4.0, domain: 'D1 — Character' },
  { id: 'D1.6', label: 'Discipline', score: 3.9, domain: 'D1 — Character' },
  { id: 'D2.1', label: 'Analytical', score: 4.3, domain: 'D2 — Thinking' },
  { id: 'D2.2', label: 'Strategic', score: 3.7, domain: 'D2 — Thinking' },
  { id: 'D2.3', label: 'Creative', score: 4.1, domain: 'D2 — Thinking' },
  { id: 'D2.4', label: 'Systems', score: 3.5, domain: 'D2 — Thinking' },
  { id: 'D2.5', label: 'Critical', score: 4.4, domain: 'D2 — Thinking' },
  { id: 'D2.6', label: 'Adaptive', score: 3.9, domain: 'D2 — Thinking' },
  { id: 'D4.1', label: 'Self-Awareness', score: 4.6, domain: 'D4 — Emotional' },
  { id: 'D4.2', label: 'Empathy', score: 4.2, domain: 'D4 — Emotional' },
  { id: 'D4.3', label: 'Regulation', score: 3.8, domain: 'D4 — Emotional' },
  { id: 'D4.4', label: 'Social Skill', score: 4.0, domain: 'D4 — Emotional' },
  { id: 'D4.5', label: 'Motivation', score: 4.3, domain: 'D4 — Emotional' },
  { id: 'D4.6', label: 'Composure', score: 3.7, domain: 'D4 — Emotional' },
];

/* ── Funnel Data ── */
const mockFunnel = [
  { stage: 'Created', pct: 100, color: '#22d3ee' },
  { stage: 'Started', pct: 85, color: '#34d399' },
  { stage: 'Completed', pct: 72, color: '#a78bfa' },
  { stage: 'Scored', pct: 68, color: '#fbbf24' },
  { stage: 'Reported', pct: 55, color: '#fb923c' },
];

/* ── Stat card accent colors ── */
const STAT_ACCENTS = [
  { color1: '#22d3ee', color2: '#06b6d4' },   // cyan
  { color1: '#34d399', color2: '#10b981' },   // emerald
  { color1: '#fbbf24', color2: '#f59e0b' },   // amber
  { color1: '#a78bfa', color2: '#8b5cf6' },   // violet
];

/* ── Stat icons (simple SVG) ── */
const StatIcons = [
  <svg key="sessions" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="5" width="14" height="12" rx="2"/><path d="M7 3v4M13 3v4M3 9h14"/></svg>,
  <svg key="bank" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 17V8l6-5 6 5v9"/><rect x="8" y="11" width="4" height="6"/></svg>,
  <svg key="flags" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 3v14M4 3l10 4-10 4"/></svg>,
  <svg key="rate" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/></svg>,
];

/* ── Animated Counter ── */
function AnimatedCounter({ target, duration = 1000, prefix = '', suffix = '' }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (target === 0) { setCount(0); return; }
    const increment = target / (duration / 16);
    let current = 0;
    const timer = setInterval(() => {
      current += increment;
      if (current >= target) {
        setCount(target);
        clearInterval(timer);
      } else {
        setCount(Math.floor(current));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [target, duration]);
  return <span style={{ fontFamily: 'var(--font-mono)' }}>{prefix}{typeof target === 'number' && target % 1 !== 0 ? count.toFixed(1) : count}{suffix}</span>;
}

/* ── Dark Tooltip ── */
function DarkTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#09090b]/95 border border-white/[0.1] rounded-xl px-4 py-3 shadow-2xl backdrop-blur-xl">
      <p className="text-xs text-white/40 mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-sm font-bold" style={{ color: p.color || '#22d3ee', fontFamily: 'var(--font-mono)' }}>
          {p.value}
        </p>
      ))}
    </div>
  );
}

/* ── Section Header ── */
function SectionHeader({ children, color = 'cyan-400' }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <div className={`w-1 h-5 rounded-full bg-gradient-to-b from-${color} to-${color}/0`} />
      <h2 className="text-sm text-white/40 uppercase tracking-[0.2em] font-medium">{children}</h2>
      <div className="flex-1 h-px bg-gradient-to-r from-white/[0.06] to-transparent" />
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    // Only fetch analytics for admin/analytics roles
    if (user?.role === 'admin' || user?.role === 'analytics') {
      api.get('/analytics/overview').then(r => setOverview(r.data)).catch(() => {});
    }
  }, [user?.role]);

  const sessions = overview?.sessions;
  const qc = overview?.qc;

  const stats = [
    {
      label: 'Total Sessions',
      value: sessions?.total_sessions ?? 24,
      subtitle: '+12% from last week',
      icon: StatIcons[0],
    },
    {
      label: 'Item Bank',
      value: 543,
      subtitle: 'Bank v1.0 active',
      icon: StatIcons[1],
    },
    {
      label: 'QC Flags',
      value: qc?.total_flags ?? 3,
      subtitle: '2 fewer than last week',
      icon: StatIcons[2],
    },
    {
      label: 'Completion Rate',
      value: sessions ? `${((sessions.avg_completion_ratio ?? 0) * 100).toFixed(1)}%` : '87.5%',
      subtitle: 'Across all sessions',
      isPercent: true,
      icon: StatIcons[3],
    },
  ];

  return (
    <div className="space-y-6">
      {/* ── Hero Header with Ambient Glow ── */}
      <div className="relative mb-8 animate-fade-in" style={{ animationDelay: '0ms' }}>
        {/* Background ambient glow */}
        <div className="absolute -top-20 -left-20 w-64 h-64 bg-cyan-500/[0.07] rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute -top-10 right-20 w-48 h-48 bg-emerald-500/[0.05] rounded-full blur-[80px] pointer-events-none" />

        <div className="relative flex items-end justify-between">
          <div>
            <p className="text-xs text-white/30 uppercase tracking-[0.3em] mb-2">Command Center</p>
            <h1 className="text-3xl font-semibold text-white tracking-tight">
              Welcome back, <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-emerald-400 to-cyan-400">{user?.full_name}</span>
            </h1>
            <p className="text-sm text-white/25 mt-2">Nexus Assessment Platform — Neural Intelligence Dashboard</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-400/10 border border-emerald-400/20">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-glow-pulse" style={{color: '#34d399'}} />
              <span className="text-sm text-emerald-400 font-medium">All Systems Operational</span>
            </div>
            <span className="text-xs text-white/20 font-mono">v0.1.0</span>
          </div>
        </div>
      </div>

      {/* ── Stat Cards with Left Accent ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => {
          const accent = STAT_ACCENTS[i];
          return (
            <div
              key={stat.label}
              className="glass-card stat-card-accent p-6 group cursor-default hover-float animate-fade-in"
              style={{ animationDelay: `${(i + 1) * 80}ms` }}
            >
              <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full"
                   style={{background: `linear-gradient(180deg, ${accent.color1}, transparent)`}} />
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-white/30 uppercase tracking-[0.2em] font-medium">{stat.label}</p>
                  <p className="text-4xl font-bold mt-3 text-transparent bg-clip-text bg-gradient-to-r"
                     style={{backgroundImage: `linear-gradient(135deg, ${accent.color1}, ${accent.color2})`}}>
                    {stat.isPercent ? <span style={{ fontFamily: 'var(--font-mono)' }}>{stat.value}</span> : <AnimatedCounter target={typeof stat.value === 'number' ? stat.value : 0} />}
                  </p>
                  <p className="text-sm text-white/20 mt-2">{stat.subtitle}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-white/[0.03] flex items-center justify-center text-white/20 group-hover:text-white/40 transition-colors">
                  {stat.icon}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Session Activity Chart ── */}
      <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '400ms' }}>
        <SectionHeader color="cyan-400">Session Activity</SectionHeader>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={mockSessionData}>
            <defs>
              <linearGradient id="colorSessions" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="day" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<DarkTooltip />} />
            <Area type="monotone" dataKey="sessions" stroke="#22d3ee" strokeWidth={2} fill="url(#colorSessions)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* ── Domain Scores + Confidence Distribution ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Domain Scores */}
        <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '500ms' }}>
          <SectionHeader color="emerald-400">Domain Performance</SectionHeader>
          <div className="space-y-5">
            {mockDomainData.map((d) => (
              <div key={d.domain} className="group">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-white/50 group-hover:text-white/70 transition-colors">{d.domain}</span>
                  <span className="text-xs font-mono text-white/30 group-hover:text-white/60 transition-colors">{d.score}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-white/[0.04] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-1000 ease-out relative overflow-hidden"
                    style={{width: `${d.score}%`, background: `linear-gradient(90deg, ${d.color}80, ${d.color})`}}
                  >
                    <div className="absolute inset-0 animate-shimmer" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Confidence Distribution Donut */}
        <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '600ms' }}>
          <SectionHeader color="violet-400">Confidence Distribution</SectionHeader>
          <div className="flex items-center gap-6">
            <div className="w-40 h-40 flex-shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={mockConfidenceData}
                    cx="50%" cy="50%"
                    innerRadius={42} outerRadius={65}
                    paddingAngle={3}
                    dataKey="value"
                    stroke="none"
                  >
                    {mockConfidenceData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<DarkTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2 flex-1">
              {mockConfidenceData.map((d) => (
                <div key={d.name} className="flex items-center gap-3">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0 animate-glow-pulse" style={{ backgroundColor: d.color, color: d.color }} />
                  <span className="text-xs text-white/50 flex-1">{d.name}</span>
                  <span className="text-sm font-bold text-white/80 font-mono">{d.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── QC Health + Quick Actions ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* QC Health */}
        <div className="glass-card p-6 animate-fade-in" style={{ animationDelay: '700ms' }}>
          <SectionHeader color="amber-400">QC Health</SectionHeader>
          <div className="space-y-3">
            {mockQCHealth.map((item) => (
              <div key={item.type} className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
                <div className="flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full animate-glow-pulse" style={{ backgroundColor: item.color, color: item.color }} />
                  <span className="text-sm text-white/60">{item.type}</span>
                </div>
                <span className="text-sm font-bold font-mono" style={{ color: item.color }}>
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="glass-card p-6 animate-fade-in" style={{ animationDelay: '800ms' }}>
          <SectionHeader color="cyan-400">Quick Actions</SectionHeader>
          <div className="space-y-2">
            {[
              { label: 'Upload Item Bank', desc: 'Import CSV assessment items', path: '/admin/item-banks' },
              { label: 'Create Form', desc: 'Assemble assessment form', path: '/admin/forms' },
              { label: 'View Reports', desc: 'Access generated reports', path: '/reports' },
              { label: 'Scoring', desc: 'Score assessment sessions', path: '/admin/scoring' },
            ].map((action) => (
              <a
                key={action.label}
                href={action.path}
                className="group/action flex items-center justify-between p-3 rounded-xl border border-white/[0.04] bg-white/[0.02] hover:bg-white/[0.06] hover:border-white/[0.12] hover:shadow-[0_4px_20px_rgba(0,0,0,0.3)] transition-all duration-300"
              >
                <div>
                  <p className="text-sm font-medium text-white/70 group-hover/action:text-cyan-400 transition-colors">{action.label}</p>
                  <p className="text-xs text-white/30 mt-0.5">{action.desc}</p>
                </div>
                <span className="text-white/20 group-hover/action:text-cyan-400 group-hover/action:translate-x-1 transition-all duration-300">&rarr;</span>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* ── Recent Activity ── */}
      <div className="glass-card p-6 animate-fade-in" style={{ animationDelay: '900ms' }}>
        <SectionHeader color="emerald-400">Recent Activity</SectionHeader>
        <div className="space-y-0">
          {mockActivity.map((item, i) => (
            <div key={i} className="flex items-center gap-4 py-3 border-b border-white/[0.04] last:border-0">
              <span className="relative flex-shrink-0">
                <span className="w-2.5 h-2.5 rounded-full block animate-glow-pulse" style={{ backgroundColor: item.color, color: item.color }} />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white/70 truncate">{item.text}</p>
                <p className="text-xs text-white/30">{item.detail}</p>
              </div>
              <span className="text-xs text-white/20 flex-shrink-0 font-mono">{item.time}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Scoring Pipeline with Track ── */}
      <div className="glass-card p-6 animate-fade-in" style={{ animationDelay: '1000ms' }}>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-1 h-5 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-400/0" />
          <h2 className="text-sm text-white/40 uppercase tracking-[0.2em]">Scoring Pipeline</h2>
          <div className="flex-1 h-px bg-gradient-to-r from-white/[0.06] to-transparent" />
          <span className="text-xs text-emerald-400 font-mono">9/9 ACTIVE</span>
        </div>

        <div className="flex items-center justify-between relative">
          {/* Connection track */}
          <div className="absolute top-1/2 left-4 right-4 h-px bg-gradient-to-r from-cyan-400/20 via-emerald-400/20 to-cyan-400/20" />

          {pipelineStages.map((stage, i) => (
            <div key={i} className="relative flex flex-col items-center gap-2 z-10">
              <div className={`w-3 h-3 rounded-full ${
                stage.status === 'active'
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]'
                  : 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
              }`} />
              <span className="text-xs text-white/30 whitespace-nowrap">{stage.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Assessment Bank Overview ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '1100ms' }}>
          <SectionHeader color="cyan-400">Item Method Distribution</SectionHeader>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={mockItemMethods} layout="vertical" margin={{ left: 20 }}>
              <defs>
                <linearGradient id="barGradientCyan" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.8} />
                  <stop offset="100%" stopColor="#34d399" stopOpacity={0.9} />
                </linearGradient>
              </defs>
              <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis dataKey="method" type="category" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }} axisLine={false} tickLine={false} width={90} />
              <Tooltip content={<DarkTooltip />} />
              <Bar dataKey="count" fill="url(#barGradientCyan)" radius={[0, 6, 6, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '1200ms' }}>
          <SectionHeader color="violet-400">Bank Governance State</SectionHeader>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={mockGovernanceState} layout="vertical" margin={{ left: 20 }}>
              <defs>
                <linearGradient id="barGradientViolet" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.8} />
                  <stop offset="100%" stopColor="#34d399" stopOpacity={0.9} />
                </linearGradient>
              </defs>
              <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis dataKey="state" type="category" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }} axisLine={false} tickLine={false} width={90} />
              <Tooltip content={<DarkTooltip />} />
              <Bar dataKey="count" fill="url(#barGradientViolet)" radius={[0, 6, 6, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Role-Fit Summary ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass-card p-6 animate-fade-in hover-float" style={{ animationDelay: '1300ms' }}>
          <SectionHeader color="emerald-400">Active Blueprints</SectionHeader>
          <div className="space-y-3">
            {mockBlueprints.map((bp) => (
              <div key={bp.status} className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
                <div className="flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full animate-glow-pulse" style={{ backgroundColor: bp.color, color: bp.color }} />
                  <span className="text-sm text-white/60">{bp.status}</span>
                </div>
                <span className="text-sm font-bold font-mono" style={{ color: bp.color }}>{bp.count}</span>
              </div>
            ))}
            <div className="pt-2 border-t border-white/[0.06]">
              <div className="flex items-center justify-between">
                <span className="text-sm text-white/40">Total Blueprints</span>
                <span className="text-lg font-bold font-mono text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
                  {mockBlueprints.reduce((a, b) => a + b.count, 0)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card p-6 animate-fade-in hover-float" style={{ animationDelay: '1400ms' }}>
          <SectionHeader color="cyan-400">Recent Fit Scores</SectionHeader>
          <div className="space-y-3">
            {mockFitScores.map((fit) => (
              <div key={fit.role} className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
                <span className="text-sm text-white/60">{fit.role}</span>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold font-mono" style={{ color: fit.color }}>{fit.score}%</span>
                  <span className="text-xs px-2 py-0.5 rounded-full border" style={{ color: fit.color, borderColor: `${fit.color}33`, backgroundColor: `${fit.color}11` }}>
                    {fit.label}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── System Health Grid ── */}
      <div className="animate-fade-in" style={{ animationDelay: '1500ms' }}>
        <SectionHeader color="emerald-400">System Health</SectionHeader>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {mockSystemHealth.map((sys) => (
            <div key={sys.name} className="glass-card p-4 flex items-center gap-3">
              <div className="w-2.5 h-2.5 rounded-full animate-glow-pulse"
                   style={{color: sys.color, backgroundColor: sys.color}} />
              <div className="flex-1">
                <p className="text-sm font-medium text-white/60">{sys.name}</p>
                <p className="text-xs text-white/30">{sys.note || sys.status}</p>
              </div>
              <span className="text-xs font-mono text-white/20">{sys.status}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Dimension Heatmap ── */}
      <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '1600ms' }}>
        <SectionHeader color="cyan-400">Dimension Heatmap — V1 (18 Dimensions)</SectionHeader>
        {['D1 — Character', 'D2 — Thinking', 'D4 — Emotional'].map((domain) => (
          <div key={domain} className="mb-5 last:mb-0">
            <p className="text-xs text-white/50 mb-2">{domain}</p>
            <div className="grid grid-cols-6 gap-2">
              {mockDimensions.filter(d => d.domain === domain).map((dim) => (
                <div
                  key={dim.id}
                  className="group relative rounded-lg p-3 border border-white/[0.04] hover:border-white/[0.15] transition-all duration-300 cursor-default"
                  style={{background: `rgba(34, 211, 238, ${(dim.score - 3) / 5 * 0.3})`}}
                >
                  <p className="text-xs text-white/40 group-hover:text-white/60 transition-colors">{dim.label}</p>
                  <p className="text-lg font-mono font-bold text-white/80 group-hover:text-white transition-colors mt-0.5">{dim.score}</p>

                  {/* Hover glow */}
                  <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
                       style={{boxShadow: `inset 0 0 20px rgba(34, 211, 238, ${(dim.score - 3) / 5 * 0.15})`}} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* ── Assessment Completion Funnel ── */}
      <div className="glass-card p-6 animate-fade-in" style={{ animationDelay: '1700ms' }}>
        <SectionHeader color="violet-400">Assessment Completion Funnel</SectionHeader>
        <div className="space-y-3">
          {mockFunnel.map((step, i) => (
            <div key={step.stage} className="flex items-center gap-4">
              <span className="text-xs text-white/40 w-20 text-right">{step.stage}</span>
              <div className="flex-1 h-3 rounded-full bg-white/[0.03] overflow-hidden">
                <div
                  className="h-full rounded-full relative overflow-hidden transition-all duration-1000"
                  style={{
                    width: `${step.pct}%`,
                    background: `linear-gradient(90deg, ${step.color}60, ${step.color})`,
                    transitionDelay: `${i * 150}ms`,
                  }}
                >
                  <div className="absolute inset-0 animate-shimmer" />
                </div>
              </div>
              <span className="text-xs font-mono text-white/40 w-10">{step.pct}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
