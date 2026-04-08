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

export default function Dashboard() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);

  useEffect(() => {
    api.get('/analytics/overview').then(r => setOverview(r.data)).catch(() => {});
  }, []);

  const sessions = overview?.sessions;
  const qc = overview?.qc;

  const stats = [
    {
      label: 'Total Sessions',
      value: sessions?.total_sessions ?? 24,
      subtitle: '+12% from last week',
      gradient: 'from-cyan-400 to-cyan-300',
    },
    {
      label: 'Item Bank',
      value: 543,
      subtitle: 'Bank v1.0 active',
      gradient: 'from-emerald-400 to-emerald-300',
    },
    {
      label: 'QC Flags',
      value: qc?.total_flags ?? 3,
      subtitle: '2 fewer than last week',
      gradient: 'from-amber-400 to-amber-300',
    },
    {
      label: 'Completion Rate',
      value: sessions ? `${((sessions.avg_completion_ratio ?? 0) * 100).toFixed(1)}%` : '87.5%',
      subtitle: 'Across all sessions',
      gradient: 'from-violet-400 to-violet-300',
      isPercent: true,
    },
  ];

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="animate-fade-in flex items-center justify-between" style={{ animationDelay: '0ms' }}>
        <div>
          <h1 className="text-2xl font-semibold text-white">
            Welcome back,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
              {user?.full_name}
            </span>
          </h1>
          <p className="text-sm text-white/30 mt-1">Nexus Assessment Command Center</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-400/10 border border-emerald-400/20 text-emerald-400 text-xs font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse-glow" />
            Live
          </span>
          <span className="text-xs text-white/20 px-3 py-1.5 rounded-full border border-white/[0.06]" style={{ fontFamily: 'var(--font-mono)' }}>v0.1.0</span>
        </div>
      </div>

      {/* ── Stat Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className="animate-fade-in group relative overflow-hidden bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:bg-purple-500/10 hover:border-purple-400/20 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:scale-[1.01] hover:-translate-y-0.5 transition-all duration-300 cursor-default"
            style={{ animationDelay: `${(index + 1) * 100}ms` }}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-purple-400/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            <div className="relative z-10">
              <p className="text-[10px] text-white/40 uppercase tracking-[0.2em] font-medium">{stat.label}</p>
              <p className={`text-3xl font-bold mt-2 text-transparent bg-clip-text bg-gradient-to-r ${stat.gradient}`} style={{ fontFamily: 'var(--font-mono)' }}>
                {stat.isPercent ? stat.value : <AnimatedCounter target={typeof stat.value === 'number' ? stat.value : 0} />}
              </p>
              <p className="text-xs text-white/30 mt-1">{stat.subtitle}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Session Activity Chart ── */}
      <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '500ms' }}>
        <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-4">Session Activity</h2>
        <ResponsiveContainer width="100%" height={200}>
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
        <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '600ms' }}>
          <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-5">Domain Performance</h2>
          <div className="space-y-4">
            {mockDomainData.map((d) => (
              <div key={d.domain}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm text-white/60">{d.domain}</span>
                  <span className="text-sm font-bold" style={{ color: d.color, fontFamily: 'var(--font-mono)' }}>{d.score}%</span>
                </div>
                <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-1000 ease-out"
                    style={{ width: `${d.score}%`, background: `linear-gradient(90deg, ${d.color}, ${d.color}88)` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Confidence Distribution Donut */}
        <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '700ms' }}>
          <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-4">Confidence Distribution</h2>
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
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} />
                  <span className="text-xs text-white/50 flex-1">{d.name}</span>
                  <span className="text-sm font-bold text-white/80" style={{ fontFamily: 'var(--font-mono)' }}>{d.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── QC Health + Quick Actions ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* QC Health */}
        <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '800ms' }}>
          <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-5">QC Health</h2>
          <div className="space-y-3">
            {mockQCHealth.map((item) => (
              <div key={item.type} className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
                <div className="flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-sm text-white/60">{item.type}</span>
                </div>
                <span className="text-sm font-bold" style={{ color: item.color, fontFamily: 'var(--font-mono)' }}>
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '900ms' }}>
          <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-5">Quick Actions</h2>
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
                className="group/action flex items-center justify-between p-3 rounded-xl border border-white/[0.04] bg-white/[0.02] hover:bg-purple-500/10 hover:border-purple-400/20 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:scale-[1.01] hover:-translate-y-0.5 transition-all duration-300"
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
      <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '1000ms' }}>
        <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-5">Recent Activity</h2>
        <div className="space-y-0">
          {mockActivity.map((item, i) => (
            <div key={i} className="flex items-center gap-4 py-3 border-b border-white/[0.04] last:border-0">
              <span className="relative flex-shrink-0">
                <span className="w-2.5 h-2.5 rounded-full block" style={{ backgroundColor: item.color }} />
                <span className="absolute inset-0 w-2.5 h-2.5 rounded-full animate-ping" style={{ backgroundColor: item.color, opacity: 0.3 }} />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white/70 truncate">{item.text}</p>
                <p className="text-xs text-white/30">{item.detail}</p>
              </div>
              <span className="text-xs text-white/20 flex-shrink-0" style={{ fontFamily: 'var(--font-mono)' }}>{item.time}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Scoring Pipeline Health ── */}
      <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '1100ms' }}>
        <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-6">Scoring Pipeline Health</h2>
        <div className="flex items-center justify-between overflow-x-auto gap-0">
          {pipelineStages.map((stage, i) => (
            <div key={stage.name} className="flex items-center flex-shrink-0">
              <div className="flex flex-col items-center gap-2">
                <span className={`relative w-4 h-4 rounded-full flex-shrink-0 ${
                  stage.status === 'active' ? 'bg-emerald-400' : stage.status === 'partial' ? 'bg-amber-400' : 'bg-white/20'
                }`}>
                  <span className={`absolute inset-0 w-4 h-4 rounded-full animate-pulse ${
                    stage.status === 'active' ? 'bg-emerald-400/40' : stage.status === 'partial' ? 'bg-amber-400/40' : 'bg-transparent'
                  }`} />
                </span>
                <span className="text-[10px] text-white/50 text-center whitespace-nowrap">{stage.name}</span>
                <span className="text-xs" style={{ fontFamily: 'var(--font-mono)' }}>
                  {stage.status === 'active' ? <span className="text-emerald-400">&#10003;</span> : stage.status === 'partial' ? <span className="text-amber-400">~</span> : <span className="text-white/20">&#x2022;</span>}
                </span>
              </div>
              {i < pipelineStages.length - 1 && (
                <div className={`w-8 lg:w-14 h-px mx-1 flex-shrink-0 ${
                  stage.status === 'active' ? 'bg-emerald-400/40' : 'bg-white/10'
                }`} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── Assessment Bank Overview ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '1200ms' }}>
          <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-4">Item Method Distribution</h2>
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

        <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '1300ms' }}>
          <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-4">Bank Governance State</h2>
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
        <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '1400ms' }}>
          <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-5">Active Blueprints</h2>
          <div className="space-y-3">
            {mockBlueprints.map((bp) => (
              <div key={bp.status} className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
                <div className="flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: bp.color }} />
                  <span className="text-sm text-white/60">{bp.status}</span>
                </div>
                <span className="text-sm font-bold font-mono" style={{ color: bp.color }}>{bp.count}</span>
              </div>
            ))}
            <div className="pt-2 border-t border-white/[0.06]">
              <div className="flex items-center justify-between">
                <span className="text-xs text-white/40">Total Blueprints</span>
                <span className="text-lg font-bold font-mono text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">
                  {mockBlueprints.reduce((a, b) => a + b.count, 0)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '1500ms' }}>
          <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-5">Recent Fit Scores</h2>
          <div className="space-y-3">
            {mockFitScores.map((fit) => (
              <div key={fit.role} className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
                <span className="text-sm text-white/60">{fit.role}</span>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold font-mono" style={{ color: fit.color }}>{fit.score}%</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full border" style={{ color: fit.color, borderColor: `${fit.color}33`, backgroundColor: `${fit.color}11` }}>
                    {fit.label}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── System Health Grid ── */}
      <div className="animate-fade-in" style={{ animationDelay: '1600ms' }}>
        <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-4">System Health</h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {mockSystemHealth.map((sys) => (
            <div key={sys.name} className="bg-white/[0.03] border border-white/[0.06] rounded-2xl p-5 hover:bg-white/[0.05] hover:border-white/[0.12] transition-all duration-300">
              <div className="flex items-center gap-3 mb-2">
                <span className="relative flex-shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full block" style={{ backgroundColor: sys.color }} />
                  <span className="absolute inset-0 w-2.5 h-2.5 rounded-full animate-pulse" style={{ backgroundColor: sys.color, opacity: 0.4 }} />
                </span>
                <span className="text-xs text-white/40 uppercase tracking-wider">{sys.name}</span>
              </div>
              <p className="text-sm font-bold font-mono" style={{ color: sys.color }}>{sys.status}</p>
              {sys.note && <p className="text-[10px] text-white/30 mt-1">{sys.note}</p>}
            </div>
          ))}
        </div>
      </div>

      {/* ── Dimension Heatmap ── */}
      <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '1700ms' }}>
        <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-5">Dimension Heatmap — V1 (18 Dimensions)</h2>
        {['D1 — Character', 'D2 — Thinking', 'D4 — Emotional'].map((domain) => (
          <div key={domain} className="mb-5 last:mb-0">
            <p className="text-xs text-white/50 mb-2">{domain}</p>
            <div className="grid grid-cols-6 gap-2">
              {mockDimensions.filter(d => d.domain === domain).map((dim) => {
                const intensity = (dim.score - 3.0) / 2.0;
                const r = Math.round(34 + (34 - 34) * intensity);
                const g = Math.round(100 + (211 - 100) * intensity);
                const b = Math.round(80 + (238 - 80) * intensity);
                return (
                  <div
                    key={dim.id}
                    className="rounded-xl p-3 text-center border border-white/[0.04] hover:scale-105 transition-transform duration-200 cursor-default"
                    style={{ backgroundColor: `rgba(${r}, ${g}, ${b}, ${0.15 + intensity * 0.35})` }}
                  >
                    <p className="text-[10px] text-white/60 mb-1">{dim.id}</p>
                    <p className="text-xs font-bold font-mono" style={{ color: `rgb(${r}, ${g}, ${b})` }}>{dim.score.toFixed(1)}</p>
                    <p className="text-[9px] text-white/30 mt-0.5 truncate">{dim.label}</p>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* ── Assessment Completion Funnel ── */}
      <div className="animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:border-white/[0.12] hover:bg-white/[0.05] transition-all duration-500" style={{ animationDelay: '1800ms' }}>
        <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-5">Assessment Completion Funnel</h2>
        <div className="space-y-3">
          {mockFunnel.map((step, i) => (
            <div key={step.stage} className="flex items-center gap-4">
              <span className="text-xs text-white/50 w-20 text-right flex-shrink-0">{step.stage}</span>
              <div className="flex-1 h-7 bg-white/[0.04] rounded-full overflow-hidden relative">
                <div
                  className="h-full rounded-full transition-all duration-1000 ease-out"
                  style={{
                    width: `${step.pct}%`,
                    background: `linear-gradient(90deg, ${step.color}cc, ${step.color}66)`,
                    transitionDelay: `${i * 150}ms`,
                  }}
                />
              </div>
              <span className="text-sm font-bold font-mono flex-shrink-0 w-12 text-right" style={{ color: step.color }}>{step.pct}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
