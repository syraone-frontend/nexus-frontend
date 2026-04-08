import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import api from '@/services/api';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar,
} from 'recharts';
import LoadingSpinner from '@/components/common/LoadingSpinner';

/* ── Pipeline Stages (static configuration) ── */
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

/* ── Stat card accent colors ── */
const STAT_ACCENTS = [
  { color1: '#22d3ee', color2: '#06b6d4' },   // cyan
  { color1: '#34d399', color2: '#10b981' },   // emerald
  { color1: '#fbbf24', color2: '#f59e0b' },   // amber
  { color1: '#a78bfa', color2: '#8b5cf6' },   // violet
];

const CONFIDENCE_COLORS = {
  HIGH: '#34d399',
  MODERATE: '#fbbf24',
  LOW: '#fb923c',
  UNACCEPTABLE: '#fb7185',
};

const QC_TYPE_COLORS = {
  straightlining: '#fbbf24',
  latency: '#fb7185',
  missingness: '#34d399',
  fatigue: '#fb923c',
  inconsistency: '#22d3ee',
};

const DOMAIN_COLORS = { D1: '#22d3ee', D2: '#34d399', D4: '#a78bfa' };
const DOMAIN_LABELS = { D1: 'D1 — Character', D2: 'D2 — Thinking', D4: 'D4 — Emotional' };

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

/* ── Helper: group sessions by day ── */
function groupSessionsByDay(sessions) {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const now = new Date();
  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dayLabel = days[d.getDay()];
    const dateStr = d.toISOString().split('T')[0];
    const count = sessions.filter(s => (s.created_at || '').startsWith(dateStr)).length;
    result.push({ day: dayLabel, sessions: count });
  }
  return result;
}

/* ── Helper: format time ago ── */
function timeAgo(dateStr) {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [itemBank, setItemBank] = useState(null);
  const [allSessions, setAllSessions] = useState(null);
  const [dimDistributions, setDimDistributions] = useState(null);
  const [itemStats, setItemStats] = useState(null);
  const [blueprints, setBlueprints] = useState(null);
  const [systemHealth, setSystemHealth] = useState(null);
  const [loading, setLoading] = useState(true);

  const isAdmin = user?.role === 'admin' || user?.role === 'analytics';

  useEffect(() => {
    if (!isAdmin) { setLoading(false); return; }

    async function loadData() {
      // Try new comprehensive endpoint first
      try {
        const { data } = await api.get('/analytics/dashboard-summary');
        if (data.overview) setOverview(data.overview);
        if (data.item_banks) setItemBank(data.item_banks);
        if (data.sessions) setAllSessions(data.sessions);
        if (data.dimension_distributions) setDimDistributions(data.dimension_distributions);
        if (data.item_stats) setItemStats(data.item_stats);
        if (data.blueprints) setBlueprints(data.blueprints);
        setSystemHealth(data.system_health || 'ok');
        setLoading(false);
        return;
      } catch {
        // Fallback to individual API calls
      }

      const promises = [
        api.get('/analytics/overview').then(r => setOverview(r.data)).catch(() => {}),
        api.get('/item-banks').then(r => setItemBank(r.data)).catch(() => {}),
        api.get('/sessions/admin/all').then(r => setAllSessions(r.data)).catch(() => {}),
        api.get('/analytics/dimensions/distributions').then(r => setDimDistributions(r.data)).catch(() => {}),
        api.get('/analytics/items/stats').then(r => setItemStats(r.data)).catch(() => {}),
        api.get('/blueprints').then(r => setBlueprints(r.data)).catch(() => {}),
        // Health endpoint is at root, not under /api/v1
        fetch('http://localhost:8000/health').then(r => {
          setSystemHealth(r.ok ? 'ok' : 'error');
        }).catch(() => setSystemHealth('error')),
      ];

      Promise.allSettled(promises).finally(() => setLoading(false));
    }

    loadData();
  }, [isAdmin]);

  const sessions = overview?.sessions;
  const qc = overview?.qc;
  const confidence = overview?.confidence_distribution || {};

  // Derived data: item bank count
  const bankItems = Array.isArray(itemBank) && itemBank.length > 0
    ? itemBank[0]?.item_count ?? itemBank.reduce((sum, b) => sum + (b.item_count || 0), 0)
    : 0;

  // Stat cards
  const stats = [
    {
      label: 'Total Sessions',
      value: sessions?.total_sessions ?? 0,
      subtitle: sessions ? `${Object.keys(sessions.by_status || {}).length} statuses` : 'Loading...',
      icon: StatIcons[0],
    },
    {
      label: 'Item Bank',
      value: bankItems,
      subtitle: Array.isArray(itemBank) && itemBank.length > 0 ? `${itemBank[0]?.name || 'Bank'} active` : 'No banks yet',
      icon: StatIcons[1],
    },
    {
      label: 'QC Flags',
      value: qc?.total_flags ?? 0,
      subtitle: qc ? `${Object.keys(qc.by_type || {}).length} types tracked` : 'Loading...',
      icon: StatIcons[2],
    },
    {
      label: 'Completion Rate',
      value: sessions ? `${((sessions.avg_completion_ratio ?? 0) * 100).toFixed(1)}%` : '0%',
      subtitle: 'Across all sessions',
      isPercent: true,
      icon: StatIcons[3],
    },
  ];

  // Session activity chart data
  const sessionChartData = allSessions && Array.isArray(allSessions) && allSessions.length > 0
    ? groupSessionsByDay(allSessions)
    : null;

  // Domain performance from dimension distributions
  const domainPerformance = (() => {
    if (!dimDistributions || !Array.isArray(dimDistributions) || dimDistributions.length === 0) return null;
    const domainMap = {};
    dimDistributions.forEach(dim => {
      const domain = dim.domain_id;
      if (!domain) return;
      if (!domainMap[domain]) domainMap[domain] = { scores: [], domain };
      if (dim.mean != null) domainMap[domain].scores.push(dim.mean);
    });
    return Object.entries(domainMap).map(([domain, data]) => {
      const avg = data.scores.length > 0 ? data.scores.reduce((a, b) => a + b, 0) / data.scores.length : 0;
      // Normalize to 0-100 scale (assuming scores are on 1-5 scale)
      const normalized = Math.min(100, Math.round((avg / 5) * 100));
      return {
        domain: DOMAIN_LABELS[domain] || domain,
        score: normalized,
        color: DOMAIN_COLORS[domain] || '#22d3ee',
      };
    });
  })();

  // Confidence distribution donut
  const confidenceData = (() => {
    const entries = Object.entries(confidence);
    if (entries.length === 0) return null;
    const total = entries.reduce((s, [, v]) => s + v, 0);
    if (total === 0) return null;
    return entries.map(([name, value]) => ({
      name,
      value: Math.round((value / total) * 100),
      color: CONFIDENCE_COLORS[name] || '#a78bfa',
    }));
  })();

  // QC Health from overview
  const qcHealthData = (() => {
    if (!qc?.by_type || Object.keys(qc.by_type).length === 0) return null;
    return Object.entries(qc.by_type).map(([type, count]) => ({
      type,
      count,
      color: QC_TYPE_COLORS[type.toLowerCase()] || '#a78bfa',
    }));
  })();

  // Item Method Distribution from item stats
  const itemMethodData = (() => {
    if (!itemStats || !Array.isArray(itemStats) || itemStats.length === 0) return null;
    const methodMap = {};
    itemStats.forEach(item => {
      const method = item.method_family || 'Unknown';
      methodMap[method] = (methodMap[method] || 0) + 1;
    });
    return Object.entries(methodMap)
      .map(([method, count]) => ({ method, count }))
      .sort((a, b) => b.count - a.count);
  })();

  // Bank Governance State from item stats
  const governanceStateData = (() => {
    if (!itemStats || !Array.isArray(itemStats) || itemStats.length === 0) return null;
    const stateMap = {};
    itemStats.forEach(item => {
      const state = item.bank_state || 'Unknown';
      stateMap[state] = (stateMap[state] || 0) + 1;
    });
    return Object.entries(stateMap)
      .map(([state, count]) => ({ state, count }))
      .sort((a, b) => b.count - a.count);
  })();

  // Blueprints summary
  const blueprintSummary = (() => {
    if (!blueprints || !Array.isArray(blueprints) || blueprints.length === 0) return null;
    const statusMap = {};
    const statusColors = { approved: '#34d399', validated: '#22d3ee', under_review: '#fbbf24', draft: '#fb923c' };
    blueprints.forEach(bp => {
      const status = bp.status || 'unknown';
      statusMap[status] = (statusMap[status] || 0) + 1;
    });
    return Object.entries(statusMap).map(([status, count]) => ({
      status: status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      count,
      color: statusColors[status.toLowerCase()] || '#a78bfa',
    }));
  })();

  // Dimension heatmap from distributions
  const dimensionHeatmap = (() => {
    if (!dimDistributions || !Array.isArray(dimDistributions) || dimDistributions.length === 0) return null;
    return dimDistributions.map(dim => ({
      id: dim.dimension_id,
      label: dim.dimension_id,
      score: dim.mean != null ? Number(dim.mean.toFixed(1)) : 0,
      domain: DOMAIN_LABELS[dim.domain_id] || dim.domain_id,
    }));
  })();

  // Completion funnel from sessions
  const funnelData = (() => {
    if (!allSessions || !Array.isArray(allSessions) || allSessions.length === 0) return null;
    const total = allSessions.length;
    const statusCounts = { created: 0, started: 0, completed: 0, scored: 0 };
    allSessions.forEach(s => {
      const st = (s.status || '').toLowerCase();
      if (st === 'created' || st === 'started' || st === 'completed' || st === 'scored') statusCounts[st]++;
      // Cumulative: started includes completed & scored, etc.
      if (st === 'started' || st === 'completed' || st === 'scored') statusCounts.started = (statusCounts.started || 0);
      if (st === 'completed' || st === 'scored') statusCounts.completed = (statusCounts.completed || 0);
    });
    // Count cumulatively
    const created = total;
    const started = allSessions.filter(s => ['started', 'completed', 'scored'].includes((s.status || '').toLowerCase())).length;
    const completed = allSessions.filter(s => ['completed', 'scored'].includes((s.status || '').toLowerCase())).length;
    const scored = allSessions.filter(s => (s.status || '').toLowerCase() === 'scored').length;

    const colors = ['#22d3ee', '#34d399', '#a78bfa', '#fbbf24'];
    return [
      { stage: 'Created', pct: 100, color: colors[0] },
      { stage: 'Started', pct: total > 0 ? Math.round((started / total) * 100) : 0, color: colors[1] },
      { stage: 'Completed', pct: total > 0 ? Math.round((completed / total) * 100) : 0, color: colors[2] },
      { stage: 'Scored', pct: total > 0 ? Math.round((scored / total) * 100) : 0, color: colors[3] },
    ];
  })();

  // Recent activity from sessions
  const recentActivity = (() => {
    if (!allSessions || !Array.isArray(allSessions) || allSessions.length === 0) return null;
    const statusColors = { completed: '#34d399', started: '#22d3ee', scored: '#a78bfa', created: '#fbbf24' };
    return [...allSessions]
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
      .slice(0, 5)
      .map(s => ({
        text: `Session ${s.session_id ? '#' + String(s.session_id).slice(0, 8) : ''} — ${s.status || 'unknown'}`,
        detail: s.use_case || s.candidate_id || '',
        time: timeAgo(s.created_at),
        color: statusColors[(s.status || '').toLowerCase()] || '#a78bfa',
      }));
  })();

  // System health
  const systemHealthItems = [
    { name: 'API Server', status: systemHealth === 'ok' ? 'Connected' : systemHealth === 'error' ? 'Error' : 'Checking...', color: systemHealth === 'ok' ? '#34d399' : systemHealth === 'error' ? '#fb7185' : '#fbbf24' },
    { name: 'Audit System', status: 'Active', color: '#34d399', note: 'SEV-1 Protected' },
    { name: 'Governance', status: 'V1 Active', color: '#22d3ee' },
    { name: 'API Version', status: '0.1.0', color: '#a78bfa' },
  ];

  return (
    <div className="space-y-6">
      {/* ── Hero Header with Ambient Glow ── */}
      <div className="relative mb-8 animate-fade-in" style={{ animationDelay: '0ms' }}>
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
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border ${systemHealth === 'ok' ? 'bg-emerald-400/10 border-emerald-400/20' : systemHealth === 'error' ? 'bg-rose-400/10 border-rose-400/20' : 'bg-amber-400/10 border-amber-400/20'}`}>
              <span className={`w-2 h-2 rounded-full animate-glow-pulse ${systemHealth === 'ok' ? 'bg-emerald-400' : systemHealth === 'error' ? 'bg-rose-400' : 'bg-amber-400'}`} style={{color: systemHealth === 'ok' ? '#34d399' : systemHealth === 'error' ? '#fb7185' : '#fbbf24'}} />
              <span className={`text-sm font-medium ${systemHealth === 'ok' ? 'text-emerald-400' : systemHealth === 'error' ? 'text-rose-400' : 'text-amber-400'}`}>
                {systemHealth === 'ok' ? 'All Systems Operational' : systemHealth === 'error' ? 'System Issue Detected' : 'Checking...'}
              </span>
            </div>
            <span className="text-xs text-white/20 font-mono">v0.1.0</span>
          </div>
        </div>
      </div>

      {loading && <LoadingSpinner text="Loading dashboard data..." />}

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
        {sessionChartData ? (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={sessionChartData}>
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
        ) : (
          <p className="text-sm text-white/30 py-8 text-center">No session data available</p>
        )}
      </div>

      {/* ── Domain Scores + Confidence Distribution ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Domain Scores */}
        <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '500ms' }}>
          <SectionHeader color="emerald-400">Domain Performance</SectionHeader>
          {domainPerformance && domainPerformance.length > 0 ? (
            <div className="space-y-5">
              {domainPerformance.map((d) => (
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
          ) : (
            <p className="text-sm text-white/30 py-8 text-center">No scored sessions yet</p>
          )}
        </div>

        {/* Confidence Distribution Donut */}
        <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '600ms' }}>
          <SectionHeader color="violet-400">Confidence Distribution</SectionHeader>
          {confidenceData ? (
            <div className="flex items-center gap-6">
              <div className="w-40 h-40 flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={confidenceData}
                      cx="50%" cy="50%"
                      innerRadius={42} outerRadius={65}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                    >
                      {confidenceData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<DarkTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 flex-1">
                {confidenceData.map((d) => (
                  <div key={d.name} className="flex items-center gap-3">
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0 animate-glow-pulse" style={{ backgroundColor: d.color, color: d.color }} />
                    <span className="text-xs text-white/50 flex-1">{d.name}</span>
                    <span className="text-sm font-bold text-white/80 font-mono">{d.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-white/30 py-8 text-center">No confidence data available</p>
          )}
        </div>
      </div>

      {/* ── QC Health + Quick Actions ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* QC Health */}
        <div className="glass-card p-6 animate-fade-in" style={{ animationDelay: '700ms' }}>
          <SectionHeader color="amber-400">QC Health</SectionHeader>
          {qcHealthData ? (
            <div className="space-y-3">
              {qcHealthData.map((item) => (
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
          ) : (
            <p className="text-sm text-white/30 py-4 text-center">No QC flags recorded</p>
          )}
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
        {recentActivity ? (
          <div className="space-y-0">
            {recentActivity.map((item, i) => (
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
        ) : (
          <p className="text-sm text-white/30 py-4 text-center">No recent activity</p>
        )}
      </div>

      {/* ── Scoring Pipeline with Track (static config) ── */}
      <div className="glass-card p-6 animate-fade-in" style={{ animationDelay: '1000ms' }}>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-1 h-5 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-400/0" />
          <h2 className="text-sm text-white/40 uppercase tracking-[0.2em]">Scoring Pipeline</h2>
          <div className="flex-1 h-px bg-gradient-to-r from-white/[0.06] to-transparent" />
          <span className="text-xs text-emerald-400 font-mono">9/9 ACTIVE</span>
        </div>

        <div className="flex items-center justify-between relative">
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
        {itemMethodData && itemMethodData.length > 0 && (
          <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '1100ms' }}>
            <SectionHeader color="cyan-400">Item Method Distribution</SectionHeader>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={itemMethodData} layout="vertical" margin={{ left: 20 }}>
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
        )}

        {governanceStateData && governanceStateData.length > 0 && (
          <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '1200ms' }}>
            <SectionHeader color="violet-400">Bank Governance State</SectionHeader>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={governanceStateData} layout="vertical" margin={{ left: 20 }}>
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
        )}
      </div>

      {/* ── Role-Fit Summary ── */}
      {blueprintSummary && blueprintSummary.length > 0 && (
        <div className="glass-card p-6 animate-fade-in hover-float" style={{ animationDelay: '1300ms' }}>
          <SectionHeader color="emerald-400">Active Blueprints</SectionHeader>
          <div className="space-y-3">
            {blueprintSummary.map((bp) => (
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
                  {blueprintSummary.reduce((a, b) => a + b.count, 0)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── System Health Grid ── */}
      <div className="animate-fade-in" style={{ animationDelay: '1500ms' }}>
        <SectionHeader color="emerald-400">System Health</SectionHeader>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {systemHealthItems.map((sys) => (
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
      {dimensionHeatmap && dimensionHeatmap.length > 0 && (
        <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '1600ms' }}>
          <SectionHeader color="cyan-400">Dimension Heatmap</SectionHeader>
          {[...new Set(dimensionHeatmap.map(d => d.domain))].map((domain) => (
            <div key={domain} className="mb-5 last:mb-0">
              <p className="text-xs text-white/50 mb-2">{domain}</p>
              <div className="grid grid-cols-6 gap-2">
                {dimensionHeatmap.filter(d => d.domain === domain).map((dim) => (
                  <div
                    key={dim.id}
                    className="group relative rounded-lg p-3 border border-white/[0.04] hover:border-white/[0.15] transition-all duration-300 cursor-default"
                    style={{background: `rgba(34, 211, 238, ${dim.score > 0 ? ((dim.score - 1) / 4 * 0.3) : 0})`}}
                  >
                    <p className="text-xs text-white/40 group-hover:text-white/60 transition-colors">{dim.label}</p>
                    <p className="text-lg font-mono font-bold text-white/80 group-hover:text-white transition-colors mt-0.5">{dim.score}</p>
                    <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
                         style={{boxShadow: `inset 0 0 20px rgba(34, 211, 238, ${dim.score > 0 ? ((dim.score - 1) / 4 * 0.15) : 0})`}} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Assessment Completion Funnel ── */}
      {funnelData && (
        <div className="glass-card p-6 animate-fade-in" style={{ animationDelay: '1700ms' }}>
          <SectionHeader color="violet-400">Assessment Completion Funnel</SectionHeader>
          <div className="space-y-3">
            {funnelData.map((step, i) => (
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
      )}
    </div>
  );
}
