import { useState, useEffect } from 'react';
import api from '@/services/api';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
  BarChart, Bar,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
} from 'recharts';

/* ── Colors ── */
const COLORS = {
  cyan: '#22d3ee',
  emerald: '#34d399',
  violet: '#a78bfa',
  amber: '#fbbf24',
  rose: '#fb7185',
  sky: '#38bdf8',
};

const DOMAIN_COLORS = { D1: '#22d3ee', D2: '#34d399', D4: '#a78bfa' };

/* ── Mock Data ── */
const mockSessionTrend = [
  { day: 'Mon', sessions: 4 },
  { day: 'Tue', sessions: 7 },
  { day: 'Wed', sessions: 5 },
  { day: 'Thu', sessions: 12 },
  { day: 'Fri', sessions: 9 },
  { day: 'Sat', sessions: 3 },
  { day: 'Sun', sessions: 6 },
];

const mockConfidenceData = [
  { name: 'HIGH', value: 65, color: COLORS.emerald },
  { name: 'MODERATE', value: 25, color: COLORS.amber },
  { name: 'LOW', value: 8, color: '#fb923c' },
  { name: 'UNACCEPTABLE', value: 2, color: COLORS.rose },
];

const mockRadarData = [
  { dimension: 'Integrity', score: 78, fullMark: 100 },
  { dimension: 'Resilience', score: 85, fullMark: 100 },
  { dimension: 'Critical Think', score: 62, fullMark: 100 },
  { dimension: 'Empathy', score: 91, fullMark: 100 },
  { dimension: 'Adaptability', score: 70, fullMark: 100 },
  { dimension: 'Creativity', score: 55, fullMark: 100 },
];

const mockMethodDist = [
  { name: 'Likert', value: 220, color: COLORS.cyan },
  { name: 'Forced Choice', value: 150, color: COLORS.emerald },
  { name: 'SJT', value: 95, color: COLORS.violet },
  { name: 'Open-Ended', value: 78, color: COLORS.amber },
];

const mockBankState = [
  { name: 'Active', value: 480, color: COLORS.emerald },
  { name: 'Draft', value: 40, color: COLORS.amber },
  { name: 'Retired', value: 23, color: COLORS.rose },
];

const mockDimensionScores = [
  { name: 'Integrity', domain: 'D1', score: 78, n: 24, color: COLORS.cyan },
  { name: 'Resilience', domain: 'D1', score: 85, n: 22, color: COLORS.cyan },
  { name: 'Critical Thinking', domain: 'D2', score: 62, n: 20, color: COLORS.emerald },
  { name: 'Problem Solving', domain: 'D2', score: 70, n: 18, color: COLORS.emerald },
  { name: 'Empathy', domain: 'D4', score: 91, n: 24, color: COLORS.violet },
  { name: 'Self-Regulation', domain: 'D4', score: 68, n: 21, color: COLORS.violet },
];

const mockQCByType = [
  { type: 'Straightlining', count: 3, color: COLORS.amber },
  { type: 'Latency', count: 5, color: COLORS.rose },
  { type: 'Missingness', count: 1, color: COLORS.emerald },
  { type: 'Fatigue', count: 4, color: '#fb923c' },
  { type: 'Inconsistency', count: 2, color: COLORS.cyan },
];

const mockQCBySeverity = [
  { severity: 'Critical', count: 2, color: COLORS.rose },
  { severity: 'Warning', count: 6, color: COLORS.amber },
  { severity: 'Info', count: 7, color: COLORS.cyan },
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
          {p.name ? `${p.name}: ` : ''}{p.value}
        </p>
      ))}
    </div>
  );
}

/* ── Glass Card ── */
function GlassCard({ children, className = '', delay = 0 }) {
  return (
    <div
      className={`animate-fade-in bg-white/[0.03] border border-white/[0.06] rounded-2xl p-6 hover:bg-purple-500/10 hover:border-purple-400/20 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:scale-[1.01] hover:-translate-y-0.5 transition-all duration-300 ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function SectionTitle({ children }) {
  return <h3 className="text-xs text-white/40 uppercase tracking-[0.2em] font-medium mb-4">{children}</h3>;
}

/* ── Stat Mini Card ── */
function StatMini({ label, value, suffix = '', gradient = 'from-cyan-400 to-emerald-400', delay = 0 }) {
  return (
    <div
      className="animate-fade-in group relative overflow-hidden bg-white/[0.03] border border-white/[0.06] rounded-2xl p-5 hover:bg-purple-500/10 hover:border-purple-400/20 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:scale-[1.01] hover:-translate-y-0.5 transition-all duration-300"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-purple-400/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      <div className="relative z-10">
        <p className="text-[10px] text-white/40 uppercase tracking-[0.2em] font-medium">{label}</p>
        <p className={`text-3xl font-bold mt-2 text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
          {typeof value === 'number' ? <AnimatedCounter target={value} suffix={suffix} /> : <span style={{ fontFamily: 'var(--font-mono)' }}>{value}{suffix}</span>}
        </p>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════ */
/* ── Main Component ── */
/* ══════════════════════════════════════════ */
export default function AnalyticsDashboard() {
  const [overview, setOverview] = useState(null);
  const [itemStats, setItemStats] = useState(null);
  const [dimensions, setDimensions] = useState(null);
  const [error, setError] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [itemSort, setItemSort] = useState({ key: 'item_code', dir: 'asc' });

  useEffect(() => {
    api.get('/analytics/overview').then(r => setOverview(r.data)).catch(err => {
      setError(err.response?.data?.detail || err.message || 'Failed to load analytics');
    });
  }, []);

  function loadItemStats() {
    if (itemStats) return;
    api.get('/analytics/items/stats').then(r => setItemStats(r.data)).catch(err => {
      setError(err.response?.data?.detail || err.message || 'Failed to load item stats');
    });
  }

  function loadDimensions() {
    if (dimensions) return;
    api.get('/analytics/dimensions/distributions').then(r => setDimensions(r.data)).catch(err => {
      setError(err.response?.data?.detail || err.message || 'Failed to load dimension data');
    });
  }

  const sessions = overview?.sessions;
  const qc = overview?.qc;
  const confidence = overview?.confidence_distribution || {};

  /* item filtering / sorting */
  const filteredItems = (itemStats || [])
    .filter(item => {
      if (!itemSearch) return true;
      const q = itemSearch.toLowerCase();
      return item.item_code?.toLowerCase().includes(q) ||
        item.domain_id?.toLowerCase().includes(q) ||
        item.dimension_id?.toLowerCase().includes(q) ||
        item.method_family?.toLowerCase().includes(q);
    })
    .sort((a, b) => {
      const va = a[itemSort.key] ?? '';
      const vb = b[itemSort.key] ?? '';
      const cmp = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return itemSort.dir === 'asc' ? cmp : -cmp;
    });

  function toggleSort(key) {
    setItemSort(prev => ({ key, dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc' }));
  }

  /* QC health score */
  const totalFlags = qc?.total_flags ?? 15;
  const qcHealthScore = Math.max(0, Math.min(100, 100 - totalFlags * 2));

  return (
    <div className="space-y-6 max-w-7xl">
      {/* ── Header ── */}
      <div className="animate-fade-in" style={{ animationDelay: '0ms' }}>
        <h1 className="text-2xl font-bold text-white">
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-emerald-400">ANALYTICS</span>
          <span className="text-white/30 mx-2">—</span>
          <span className="text-white/60 font-normal text-lg">Neural Assessment Intelligence</span>
        </h1>
        <p className="text-sm text-white/30 mt-1">Platform-wide psychometric monitoring</p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-400/10 border border-rose-400/20 p-3 text-sm text-rose-400">
          {error}
        </div>
      )}

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="bg-white/[0.03] border border-white/[0.06] p-1 rounded-xl">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="items" onClick={loadItemStats}>Items</TabsTrigger>
          <TabsTrigger value="dimensions" onClick={loadDimensions}>Dimensions</TabsTrigger>
          <TabsTrigger value="sessions">Sessions</TabsTrigger>
          <TabsTrigger value="qc">QC</TabsTrigger>
        </TabsList>

        {/* ═══════════════ OVERVIEW TAB ═══════════════ */}
        <TabsContent value="overview" className="space-y-6">
          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <StatMini label="Sessions" value={sessions?.total_sessions ?? 24} gradient="from-cyan-400 to-cyan-300" delay={100} />
            <StatMini label="Items" value={543} gradient="from-emerald-400 to-emerald-300" delay={200} />
            <StatMini label="QC Flags" value={qc?.total_flags ?? 3} gradient="from-amber-400 to-amber-300" delay={300} />
            <StatMini label="Completion" value={sessions ? ((sessions.avg_completion_ratio ?? 0) * 100).toFixed(1) : '87.5'} suffix="%" gradient="from-violet-400 to-violet-300" delay={400} />
            <StatMini label="Dimensions" value={18} gradient="from-sky-400 to-sky-300" delay={500} />
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Session Trend */}
            <GlassCard className="lg:col-span-2" delay={600}>
              <SectionTitle>Session Trend</SectionTitle>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={mockSessionTrend}>
                  <defs>
                    <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS.cyan} stopOpacity={0.3} />
                      <stop offset="100%" stopColor={COLORS.cyan} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<DarkTooltip />} />
                  <Area type="monotone" dataKey="sessions" stroke={COLORS.cyan} strokeWidth={2} fill="url(#areaGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </GlassCard>

            {/* Confidence Donut */}
            <GlassCard delay={700}>
              <SectionTitle>Confidence Distribution</SectionTitle>
              <div className="flex flex-col items-center">
                <div className="relative w-44 h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={mockConfidenceData}
                        cx="50%" cy="50%"
                        innerRadius={48} outerRadius={70}
                        paddingAngle={3} dataKey="value" stroke="none"
                      >
                        {mockConfidenceData.map((e, i) => <Cell key={i} fill={e.color} />)}
                      </Pie>
                      <Tooltip content={<DarkTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex items-center justify-center flex-col">
                    <span className="text-2xl font-bold text-white" style={{ fontFamily: 'var(--font-mono)' }}>65%</span>
                    <span className="text-[10px] text-white/30 uppercase tracking-widest">High</span>
                  </div>
                </div>
                <div className="flex gap-4 mt-4">
                  {mockConfidenceData.map(d => (
                    <div key={d.name} className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
                      <span className="text-[10px] text-white/40">{d.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </GlassCard>
          </div>

          {/* Domain Health Radar */}
          <GlassCard delay={800}>
            <SectionTitle>Domain Health Radar</SectionTitle>
            <div className="flex justify-center">
              <ResponsiveContainer width="100%" height={320}>
                <RadarChart data={mockRadarData} cx="50%" cy="50%" outerRadius="75%">
                  <PolarGrid stroke="rgba(255,255,255,0.06)" />
                  <PolarAngleAxis dataKey="dimension" tick={{ fill: 'rgba(255,255,255,0.4)', fontSize: 11 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: 'rgba(255,255,255,0.2)', fontSize: 10 }} axisLine={false} />
                  <Radar name="Score" dataKey="score" stroke={COLORS.cyan} fill={COLORS.cyan} fillOpacity={0.15} strokeWidth={2} />
                  <Tooltip content={<DarkTooltip />} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        </TabsContent>

        {/* ═══════════════ ITEMS TAB ═══════════════ */}
        <TabsContent value="items" className="space-y-6">
          {/* Method & Bank State Pies */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <GlassCard delay={100}>
              <SectionTitle>Method Distribution</SectionTitle>
              <div className="flex items-center gap-6">
                <div className="w-44 h-44 flex-shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={mockMethodDist} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="value" stroke="none">
                        {mockMethodDist.map((e, i) => <Cell key={i} fill={e.color} />)}
                      </Pie>
                      <Tooltip content={<DarkTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2">
                  {mockMethodDist.map(d => (
                    <div key={d.name} className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                      <span className="text-xs text-white/50">{d.name}</span>
                      <span className="text-xs font-bold text-white/70" style={{ fontFamily: 'var(--font-mono)' }}>{d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </GlassCard>

            <GlassCard delay={200}>
              <SectionTitle>Bank State</SectionTitle>
              <div className="flex items-center gap-6">
                <div className="w-44 h-44 flex-shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={mockBankState} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="value" stroke="none">
                        {mockBankState.map((e, i) => <Cell key={i} fill={e.color} />)}
                      </Pie>
                      <Tooltip content={<DarkTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2">
                  {mockBankState.map(d => (
                    <div key={d.name} className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                      <span className="text-xs text-white/50">{d.name}</span>
                      <span className="text-xs font-bold text-white/70" style={{ fontFamily: 'var(--font-mono)' }}>{d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </GlassCard>
          </div>

          {/* Item Health Table */}
          <GlassCard delay={300}>
            <div className="flex items-center justify-between mb-4">
              <SectionTitle>Item Health</SectionTitle>
              <input
                type="text"
                placeholder="Search items..."
                value={itemSearch}
                onChange={e => setItemSearch(e.target.value)}
                className="bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-1.5 text-sm text-white/70 placeholder:text-white/20 focus:outline-none focus:border-cyan-400/30 w-56"
              />
            </div>
            {itemStats === null ? (
              <button onClick={loadItemStats} className="text-sm text-cyan-400/60 hover:text-cyan-400 transition-colors">
                Click to load item stats...
              </button>
            ) : filteredItems.length === 0 ? (
              <p className="text-sm text-white/30">No items found.</p>
            ) : (
              <div className="overflow-auto max-h-[500px] rounded-xl border border-white/[0.04]">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-white/[0.02] border-b border-white/[0.06]">
                      {[
                        { key: 'item_code', label: 'Code' },
                        { key: 'domain_id', label: 'Domain' },
                        { key: 'dimension_id', label: 'Dimension' },
                        { key: 'method_family', label: 'Method' },
                        { key: 'response_count', label: 'Responses' },
                        { key: 'mean_score', label: 'Mean' },
                        { key: 'score_sd', label: 'SD' },
                      ].map(col => (
                        <th
                          key={col.key}
                          onClick={() => toggleSort(col.key)}
                          className="px-4 py-3 text-left text-[10px] text-white/40 uppercase tracking-wider cursor-pointer hover:text-white/60 transition-colors"
                        >
                          {col.label} {itemSort.key === col.key ? (itemSort.dir === 'asc' ? '↑' : '↓') : ''}
                        </th>
                      ))}
                      <th className="px-4 py-3 text-left text-[10px] text-white/40 uppercase tracking-wider">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map(item => (
                      <tr key={item.item_code} className={`border-b border-white/[0.04] transition-colors ${item.dif_flagged ? 'bg-amber-400/5' : 'hover:bg-purple-500/10'}`}>
                        <td className="px-4 py-2.5 text-white/70" style={{ fontFamily: 'var(--font-mono)' }}>{item.item_code}</td>
                        <td className="px-4 py-2.5 text-white/50">{item.domain_id}</td>
                        <td className="px-4 py-2.5 text-white/50">{item.dimension_id}</td>
                        <td className="px-4 py-2.5 text-white/50">{item.method_family}</td>
                        <td className="px-4 py-2.5 text-white/50 text-right" style={{ fontFamily: 'var(--font-mono)' }}>{item.response_count}</td>
                        <td className="px-4 py-2.5 text-white/50 text-right" style={{ fontFamily: 'var(--font-mono)' }}>{item.mean_score ?? '-'}</td>
                        <td className="px-4 py-2.5 text-white/50 text-right" style={{ fontFamily: 'var(--font-mono)' }}>{item.score_sd ?? '-'}</td>
                        <td className="px-4 py-2.5">
                          {item.dif_flagged ? (
                            <Badge variant="destructive">DIF</Badge>
                          ) : (
                            <span className="text-xs text-white/25">{item.review_status}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>
        </TabsContent>

        {/* ═══════════════ DIMENSIONS TAB ═══════════════ */}
        <TabsContent value="dimensions" className="space-y-6">
          {/* Score Distribution Bar Chart */}
          <GlassCard delay={100}>
            <SectionTitle>Score Distribution by Dimension</SectionTitle>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={mockDimensionScores} layout="vertical" margin={{ left: 20 }}>
                <XAxis type="number" domain={[0, 100]} tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }} axisLine={false} tickLine={false} width={120} />
                <Tooltip content={<DarkTooltip />} />
                <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={20}>
                  {mockDimensionScores.map((e, i) => <Cell key={i} fill={e.color} fillOpacity={0.8} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </GlassCard>

          {/* Dimension Table */}
          <GlassCard delay={200}>
            <SectionTitle>Dimension Detail</SectionTitle>
            {dimensions === null ? (
              <button onClick={loadDimensions} className="text-sm text-cyan-400/60 hover:text-cyan-400 transition-colors">
                Click to load real dimension data...
              </button>
            ) : dimensions.length === 0 ? (
              <p className="text-sm text-white/30">No dimension data available.</p>
            ) : (
              <div className="overflow-auto rounded-xl border border-white/[0.04]">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-white/[0.02] border-b border-white/[0.06]">
                      <th className="px-4 py-3 text-left text-[10px] text-white/40 uppercase tracking-wider">Dimension</th>
                      <th className="px-4 py-3 text-left text-[10px] text-white/40 uppercase tracking-wider">Domain</th>
                      <th className="px-4 py-3 text-right text-[10px] text-white/40 uppercase tracking-wider">N</th>
                      <th className="px-4 py-3 text-right text-[10px] text-white/40 uppercase tracking-wider">Mean</th>
                      <th className="px-4 py-3 text-right text-[10px] text-white/40 uppercase tracking-wider">SD</th>
                      <th className="px-4 py-3 text-right text-[10px] text-white/40 uppercase tracking-wider">Min</th>
                      <th className="px-4 py-3 text-right text-[10px] text-white/40 uppercase tracking-wider">Max</th>
                      <th className="px-4 py-3 text-left text-[10px] text-white/40 uppercase tracking-wider w-32">Visual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dimensions.map(dim => {
                      const meanPct = dim.mean != null && dim.max != null && dim.max > 0 ? (dim.mean / dim.max) * 100 : 50;
                      const domColor = DOMAIN_COLORS[dim.domain_id] || COLORS.cyan;
                      return (
                        <tr key={`${dim.dimension_id}-${dim.domain_id}`} className="border-b border-white/[0.04] hover:bg-purple-500/10 transition-colors">
                          <td className="px-4 py-2.5 text-white/70" style={{ fontFamily: 'var(--font-mono)' }}>{dim.dimension_id}</td>
                          <td className="px-4 py-2.5 text-white/50">{dim.domain_id}</td>
                          <td className="px-4 py-2.5 text-right text-white/50" style={{ fontFamily: 'var(--font-mono)' }}>{dim.n}</td>
                          <td className="px-4 py-2.5 text-right text-white/50" style={{ fontFamily: 'var(--font-mono)' }}>{dim.mean ?? '-'}</td>
                          <td className="px-4 py-2.5 text-right text-white/50" style={{ fontFamily: 'var(--font-mono)' }}>{dim.sd ?? '-'}</td>
                          <td className="px-4 py-2.5 text-right text-white/50" style={{ fontFamily: 'var(--font-mono)' }}>{dim.min ?? '-'}</td>
                          <td className="px-4 py-2.5 text-right text-white/50" style={{ fontFamily: 'var(--font-mono)' }}>{dim.max ?? '-'}</td>
                          <td className="px-4 py-2.5">
                            <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden w-24">
                              <div className="h-full rounded-full" style={{ width: `${Math.min(meanPct, 100)}%`, backgroundColor: domColor }} />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>
        </TabsContent>

        {/* ═══════════════ SESSIONS TAB ═══════════════ */}
        <TabsContent value="sessions" className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatMini label="Total Sessions" value={sessions?.total_sessions ?? 24} gradient="from-cyan-400 to-cyan-300" delay={100} />
            <StatMini label="Avg Completion" value={sessions ? ((sessions.avg_completion_ratio ?? 0) * 100).toFixed(1) : '87.5'} suffix="%" gradient="from-emerald-400 to-emerald-300" delay={200} />
            <StatMini label="Use Cases" value={sessions ? Object.keys(sessions.by_use_case || {}).length : 3} gradient="from-violet-400 to-violet-300" delay={300} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <GlassCard delay={400}>
              <SectionTitle>By Status</SectionTitle>
              {sessions && Object.keys(sessions.by_status || {}).length > 0 ? (
                <div className="space-y-3">
                  {Object.entries(sessions.by_status).map(([status, count]) => {
                    const maxVal = Math.max(...Object.values(sessions.by_status), 1);
                    return (
                      <div key={status}>
                        <div className="flex justify-between mb-1">
                          <span className="text-sm text-white/60">{status}</span>
                          <span className="text-sm font-bold text-white/80" style={{ fontFamily: 'var(--font-mono)' }}>{count}</span>
                        </div>
                        <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400" style={{ width: `${(count / maxVal) * 100}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-white/30">No sessions yet.</p>
              )}
            </GlassCard>

            <GlassCard delay={500}>
              <SectionTitle>By Use Case</SectionTitle>
              {sessions && Object.keys(sessions.by_use_case || {}).length > 0 ? (
                <div className="space-y-3">
                  {Object.entries(sessions.by_use_case).map(([uc, count]) => {
                    const maxVal = Math.max(...Object.values(sessions.by_use_case), 1);
                    return (
                      <div key={uc}>
                        <div className="flex justify-between mb-1">
                          <span className="text-sm text-white/60">{uc}</span>
                          <span className="text-sm font-bold text-white/80" style={{ fontFamily: 'var(--font-mono)' }}>{count}</span>
                        </div>
                        <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-gradient-to-r from-violet-400 to-amber-400" style={{ width: `${(count / maxVal) * 100}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-white/30">No sessions yet.</p>
              )}
            </GlassCard>
          </div>

          {/* Session Trend Chart */}
          <GlassCard delay={600}>
            <SectionTitle>Session Trend (7-Day)</SectionTitle>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={mockSessionTrend}>
                <defs>
                  <linearGradient id="sessGrad2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLORS.emerald} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={COLORS.emerald} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<DarkTooltip />} />
                <Area type="monotone" dataKey="sessions" stroke={COLORS.emerald} strokeWidth={2} fill="url(#sessGrad2)" />
              </AreaChart>
            </ResponsiveContainer>
          </GlassCard>
        </TabsContent>

        {/* ═══════════════ QC TAB ═══════════════ */}
        <TabsContent value="qc" className="space-y-6">
          <StatMini label="Total QC Flags" value={qc?.total_flags ?? 15} gradient="from-rose-400 to-amber-400" delay={100} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* By Type */}
            <GlassCard delay={200}>
              <SectionTitle>Flag Type Distribution</SectionTitle>
              {qc && Object.keys(qc.by_type || {}).length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={Object.entries(qc.by_type).map(([type, count]) => ({ type, count }))} layout="vertical" margin={{ left: 10 }}>
                    <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="type" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }} axisLine={false} tickLine={false} width={110} />
                    <Tooltip content={<DarkTooltip />} />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={18} fill={COLORS.amber} fillOpacity={0.8} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={mockQCByType} layout="vertical" margin={{ left: 10 }}>
                    <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="type" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }} axisLine={false} tickLine={false} width={110} />
                    <Tooltip content={<DarkTooltip />} />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={18}>
                      {mockQCByType.map((e, i) => <Cell key={i} fill={e.color} fillOpacity={0.8} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </GlassCard>

            {/* By Severity */}
            <GlassCard delay={300}>
              <SectionTitle>Severity Distribution</SectionTitle>
              {qc && Object.keys(qc.by_severity || {}).length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={Object.entries(qc.by_severity).map(([severity, count]) => ({ severity, count }))} layout="vertical" margin={{ left: 10 }}>
                    <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="severity" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }} axisLine={false} tickLine={false} width={80} />
                    <Tooltip content={<DarkTooltip />} />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={18} fill={COLORS.rose} fillOpacity={0.8} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={mockQCBySeverity} layout="vertical" margin={{ left: 10 }}>
                    <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="severity" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }} axisLine={false} tickLine={false} width={80} />
                    <Tooltip content={<DarkTooltip />} />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={18}>
                      {mockQCBySeverity.map((e, i) => <Cell key={i} fill={e.color} fillOpacity={0.8} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </GlassCard>
          </div>

          {/* QC Health Score */}
          <GlassCard delay={400}>
            <SectionTitle>QC Health Score</SectionTitle>
            <div className="flex items-center gap-6">
              <span className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400" style={{ fontFamily: 'var(--font-mono)' }}>
                <AnimatedCounter target={qcHealthScore} />
              </span>
              <span className="text-white/30 text-xl">/</span>
              <span className="text-xl text-white/20" style={{ fontFamily: 'var(--font-mono)' }}>100</span>
              <div className="flex-1 ml-4">
                <div className="h-4 bg-white/[0.06] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-1000"
                    style={{
                      width: `${qcHealthScore}%`,
                      background: qcHealthScore >= 80 ? `linear-gradient(90deg, ${COLORS.emerald}, ${COLORS.cyan})` :
                                  qcHealthScore >= 50 ? `linear-gradient(90deg, ${COLORS.amber}, ${COLORS.emerald})` :
                                  `linear-gradient(90deg, ${COLORS.rose}, ${COLORS.amber})`,
                    }}
                  />
                </div>
              </div>
              <Badge className={`text-xs ${qcHealthScore >= 80 ? 'bg-emerald-400/10 text-emerald-400 border-emerald-400/20' : qcHealthScore >= 50 ? 'bg-amber-400/10 text-amber-400 border-amber-400/20' : 'bg-rose-400/10 text-rose-400 border-rose-400/20'}`}>
                {qcHealthScore >= 80 ? 'GOOD' : qcHealthScore >= 50 ? 'MODERATE' : 'POOR'}
              </Badge>
            </div>
          </GlassCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}
