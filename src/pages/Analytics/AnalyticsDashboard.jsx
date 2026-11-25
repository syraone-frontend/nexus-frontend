import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { useAuth } from '@/hooks/useAuth';
import { glossaryLabel } from '@/i18n/enumLabel';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import AnimatedCounter from '@/components/common/AnimatedCounter';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import PlatformSummary from './PlatformSummary';
import { buildItemsSchema, ITEMS_DEFAULTS, filterItems, distinctValues } from './itemStatsFilters';
import { buildDimensionsSchema, DIMENSIONS_DEFAULTS, filterDimensions } from './dimensionsFilters';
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

const CONFIDENCE_COLORS = {
  HIGH: COLORS.emerald,
  MODERATE: COLORS.amber,
  LOW: '#fb923c',
  UNACCEPTABLE: COLORS.rose,
};

const PIE_COLORS = [COLORS.cyan, COLORS.emerald, COLORS.violet, COLORS.amber, COLORS.rose, COLORS.sky];

/* ── Animated Counter ── */
/* ── Dark Tooltip ── */
function DarkTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[var(--surface-base)]/95 border border-[var(--divider)] rounded-xl px-4 py-3 shadow-2xl backdrop-blur-xl">
      <p className="text-xs text-[var(--text-faint)] mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-sm font-bold" style={{ color: p.color || '#22d3ee', fontFamily: 'var(--font-mono)' }}>
          {p.name ? `${p.name}: ` : ''}{p.value}
        </p>
      ))}
    </div>
  );
}

/* ── Section Header with Accent Line ── */
function SectionHeader({ children, color = 'cyan-400' }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <div className={`w-1 h-5 rounded-full bg-gradient-to-b from-${color} to-${color}/0`} />
      <h3 className="text-sm text-[var(--text-faint)] uppercase tracking-[0.2em] font-medium">{children}</h3>
      <div className="flex-1 h-px bg-gradient-to-r from-white/[0.06] to-transparent" />
    </div>
  );
}

/* ── Stat Mini Card (Premium) ── */
function StatMini({ label, value, suffix = '', gradient = 'from-cyan-400 to-emerald-400', delay = 0, accentColor = '#22d3ee' }) {
  return (
    <div
      className="glass-card stat-card-accent p-5 group cursor-default hover-float animate-fade-in"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full"
           style={{background: `linear-gradient(180deg, ${accentColor}, transparent)`}} />
      <div className="relative z-10">
        <p className="text-xs text-[var(--text-faint)] uppercase tracking-[0.2em] font-medium">{label}</p>
        <p className={`text-3xl font-bold mt-2 text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>
          {typeof value === 'number' ? <AnimatedCounter target={value} suffix={suffix} /> : <span style={{ fontFamily: 'var(--font-mono)' }}>{value}{suffix}</span>}
        </p>
      </div>
    </div>
  );
}

/* ── Helper: group sessions by day ── */
function groupSessionsByDay(sessions, days) {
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

/* ══════════════════════════════════════════ */
/* ── Main Component ── */
/* ══════════════════════════════════════════ */
export default function AnalyticsDashboard() {
  const { t } = useTranslation(['common', 'glossary']);
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [itemStats, setItemStats] = useState(null);
  const [dimensions, setDimensions] = useState(null);
  const [allSessions, setAllSessions] = useState(null);
  const [, setSessionMetrics] = useState(null);
  const [error, setError] = useState('');
  const [itemSort, setItemSort] = useState({ key: 'item_code', dir: 'asc' });

  const itemFilters = useFilters({ defaults: ITEMS_DEFAULTS, prefix: 'items' });
  const dimFilters = useFilters({ defaults: DIMENSIONS_DEFAULTS, prefix: 'dims' });

  useEffect(() => {
    api.get('/analytics/overview').then(r => setOverview(r.data)).catch(err => {
      setError(translateError(err) || t('analytics.errors.loadFailed'));
    });
    // The Overview tab shows item and dimension counts too; loading them only
    // when their tab was opened left it at "ITEMS 0" / "No dimension data".
    loadItemStats();
    loadDimensions();
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);

  function loadItemStats() {
    if (itemStats) return;
    api.get('/analytics/items/stats').then(r => setItemStats(Array.isArray(r.data) ? r.data : [])).catch(err => {
      setError(translateError(err) || t('analytics.errors.loadItemStatsFailed'));
    });
  }

  function loadDimensions() {
    if (dimensions) return;
    api.get('/analytics/dimensions/distributions').then(r => setDimensions(Array.isArray(r.data) ? r.data : [])).catch(err => {
      setError(translateError(err) || t('analytics.errors.loadDimensionsFailed'));
    });
  }

  function loadSessions() {
    if (allSessions) return;
    // The raw session list is admin/assessor-only; the analytics role gets the aggregates
    if (user?.role === 'admin') {
      api.get('/sessions/admin/all').then(r => setAllSessions(r.data)).catch(() => {});
    }
    api.get('/analytics/sessions/metrics').then(r => setSessionMetrics(r.data)).catch(() => {});
  }

  const sessions = overview?.sessions;
  const qc = overview?.qc;
  const confidence = overview?.confidence_distribution || {};

  /* item filtering / sorting */
  const itemDomains = useMemo(() => distinctValues(itemStats, 'domain_id'), [itemStats]);
  const itemMethods = useMemo(() => distinctValues(itemStats, 'method_family'), [itemStats]);
  const itemsSchema = useMemo(() => buildItemsSchema(itemDomains, itemMethods), [itemDomains, itemMethods]);
  const filteredItems = useMemo(() => {
    const out = filterItems(itemStats || [], itemFilters.values);
    return [...out].sort((a, b) => {
      const va = a[itemSort.key] ?? ''; const vb = b[itemSort.key] ?? '';
      const cmp = typeof va === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return itemSort.dir === 'asc' ? cmp : -cmp;
    });
  }, [itemStats, itemFilters.values, itemSort]);

  /* dimension filtering / sorting */
  const dimDomains = useMemo(() => distinctValues(dimensions, 'domain_id'), [dimensions]);
  const dimensionsSchema = useMemo(() => buildDimensionsSchema(dimDomains), [dimDomains]);
  const filteredDimensions = useMemo(() => filterDimensions(dimensions || [], dimFilters.values), [dimensions, dimFilters.values]);

  function toggleSort(key) {
    setItemSort(prev => ({ key, dir: prev.key === key && prev.dir === 'asc' ? 'desc' : 'asc' }));
  }

  /* QC health score */
  const totalFlags = qc?.total_flags ?? 0;
  const qcHealthScore = Math.max(0, Math.min(100, 100 - totalFlags * 2));

  /* Confidence data from overview */
  const confidenceData = (() => {
    const entries = Object.entries(confidence);
    if (entries.length === 0) return null;
    const total = entries.reduce((s, [, v]) => s + v, 0);
    if (total === 0) return null;
    return entries.map(([name, value]) => ({
      name,
      value: Math.round((value / total) * 100),
      color: CONFIDENCE_COLORS[name] || COLORS.violet,
    }));
  })();

  /* Radar data from dimensions */
  const radarData = (() => {
    if (!dimensions || !Array.isArray(dimensions) || dimensions.length === 0) return null;
    return dimensions.slice(0, 8).map(dim => ({
      dimension: dim.dimension_id || t('analytics.labels.unknown'),
      score: dim.mean != null ? Math.round((dim.mean / 5) * 100) : 0,
      fullMark: 100,
    }));
  })();

  /* Session trend from allSessions */
  const dayLabels = [
    t('analytics.days.sun'),
    t('analytics.days.mon'),
    t('analytics.days.tue'),
    t('analytics.days.wed'),
    t('analytics.days.thu'),
    t('analytics.days.fri'),
    t('analytics.days.sat'),
  ];
  const sessionTrendData = allSessions && Array.isArray(allSessions) && allSessions.length > 0
    ? groupSessionsByDay(allSessions, dayLabels)
    : null;

  /* Item method distribution from itemStats */
  const methodDistData = (() => {
    if (!itemStats || !Array.isArray(itemStats) || itemStats.length === 0) return null;
    const methodMap = {};
    itemStats.forEach(item => {
      const method = item.method_family || t('analytics.labels.unknown');
      methodMap[method] = (methodMap[method] || 0) + 1;
    });
    return Object.entries(methodMap).map(([name, value], i) => ({
      name,
      value,
      color: PIE_COLORS[i % PIE_COLORS.length],
    }));
  })();

  /* Bank state from itemStats */
  const bankStateData = (() => {
    if (!itemStats || !Array.isArray(itemStats) || itemStats.length === 0) return null;
    const stateMap = {};
    itemStats.forEach(item => {
      const state = item.bank_state || t('analytics.labels.unknown');
      stateMap[state] = (stateMap[state] || 0) + 1;
    });
    return Object.entries(stateMap).map(([name, value], i) => ({
      name,
      value,
      color: PIE_COLORS[i % PIE_COLORS.length],
    }));
  })();

  /* Dimension score data */
  const dimensionScoreData = (() => {
    if (!dimensions || !Array.isArray(dimensions) || dimensions.length === 0) return null;
    return dimensions.map(dim => ({
      name: dim.dimension_id || t('analytics.labels.unknown'),
      domain: dim.domain_id,
      score: dim.mean != null ? Math.round((dim.mean / 5) * 100) : 0,
      n: dim.n || 0,
      color: DOMAIN_COLORS[dim.domain_id] || COLORS.cyan,
    }));
  })();

  return (
    <div className="space-y-6">
      {/* ── Hero Header with Ambient Glow ── */}
      <PageHeader title={t('analytics.title')} subtitle={t('analytics.subtitle')} glowColor="cyan" />

      {error && (
        <div className="rounded-xl bg-rose-400/10 border border-rose-400/20 p-3 text-sm text-rose-400">
          {error}
        </div>
      )}

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="bg-transparent border border-[var(--divider)] p-1 rounded-xl">
          <TabsTrigger value="overview">{t('analytics.tabs.overview')}</TabsTrigger>
          <TabsTrigger value="items" onClick={loadItemStats}>{t('analytics.tabs.items')}</TabsTrigger>
          <TabsTrigger value="dimensions" onClick={loadDimensions}>{t('analytics.tabs.dimensions')}</TabsTrigger>
          <TabsTrigger value="sessions" onClick={loadSessions}>{t('analytics.tabs.sessions')}</TabsTrigger>
          <TabsTrigger value="qc">{t('analytics.tabs.qc')}</TabsTrigger>
        </TabsList>

        {/* ═══════════════ OVERVIEW TAB ═══════════════ */}
        <TabsContent value="overview" className="space-y-6">
          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <StatMini label={t('analytics.stats.sessions')} value={sessions?.total_sessions ?? 0} gradient="from-cyan-400 to-cyan-300" delay={100} accentColor={COLORS.cyan} />
            <StatMini label={t('analytics.stats.items')} value={itemStats ? itemStats.length : 0} gradient="from-emerald-400 to-emerald-300" delay={200} accentColor={COLORS.emerald} />
            <StatMini label={t('analytics.stats.qcFlags')} value={qc?.total_flags ?? 0} gradient="from-amber-400 to-amber-300" delay={300} accentColor={COLORS.amber} />
            <StatMini label={t('analytics.stats.completion')} value={sessions ? ((sessions.avg_completion_ratio ?? 0) * 100).toFixed(1) : '0'} suffix="%" gradient="from-violet-400 to-violet-300" delay={400} accentColor={COLORS.violet} />
            <StatMini label={t('analytics.stats.dimensions')} value={dimensions ? dimensions.length : 18} gradient="from-sky-400 to-sky-300" delay={500} accentColor={COLORS.sky} />
          </div>

          {/* Platform totals (dashboard-summary) */}
          <PlatformSummary />

          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Session Trend */}
            <div className="glass-card chart-container p-6 lg:col-span-2 animate-fade-in hover-float" style={{ animationDelay: '600ms' }}>
              <SectionHeader color="cyan-400">{t('analytics.sections.sessionTrend')}</SectionHeader>
              {sessionTrendData ? (
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={sessionTrendData}>
                    <defs>
                      <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={COLORS.cyan} stopOpacity={0.3} />
                        <stop offset="100%" stopColor={COLORS.cyan} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="day" tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<DarkTooltip />} />
                    <Area type="monotone" dataKey="sessions" stroke={COLORS.cyan} strokeWidth={2} fill="url(#areaGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-[var(--text-faint)] py-16 text-center">{t('analytics.empty.noSession')}</p>
              )}
            </div>

            {/* Confidence Donut */}
            <div className="glass-card chart-container p-6 animate-fade-in hover-float" style={{ animationDelay: '700ms' }}>
              <SectionHeader color="emerald-400">{t('analytics.sections.confidenceDistribution')}</SectionHeader>
              {confidenceData ? (
                <div className="flex flex-col items-center">
                  <div className="relative w-44 h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={confidenceData}
                          cx="50%" cy="50%"
                          innerRadius={48} outerRadius={70}
                          paddingAngle={3} dataKey="value" stroke="none"
                        >
                          {confidenceData.map((e, i) => <Cell key={i} fill={e.color} />)}
                        </Pie>
                        <Tooltip content={<DarkTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex items-center justify-center flex-col">
                      <span className="text-2xl font-bold text-[var(--text-primary)] font-mono">
                        {confidenceData.find(d => d.name === 'HIGH')?.value || 0}%
                      </span>
                      <span className="text-xs text-[var(--text-faint)] uppercase tracking-widest">{t('analytics.labels.high')}</span>
                    </div>
                  </div>
                  <div className="flex gap-4 mt-4">
                    {confidenceData.map(d => (
                      <div key={d.name} className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full animate-glow-pulse" style={{ backgroundColor: d.color, color: d.color }} />
                        <span className="text-xs text-[var(--text-faint)]">{glossaryLabel(t, 'confidence', d.name)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[var(--text-faint)] py-16 text-center">{t('analytics.empty.noConfidence')}</p>
              )}
            </div>
          </div>

          {/* Domain Health Radar */}
          <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '800ms' }}>
            <SectionHeader color="violet-400">{t('analytics.sections.domainHealthRadar')}</SectionHeader>
            {radarData ? (
              <div className="flex justify-center">
                <ResponsiveContainer width="100%" height={320}>
                  <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="75%">
                    <PolarGrid stroke="rgba(255,255,255,0.06)" />
                    <PolarAngleAxis dataKey="dimension" tick={{ fill: 'var(--text-faint)', fontSize: 11 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: 'rgba(255,255,255,0.2)', fontSize: 10 }} axisLine={false} />
                    <Radar name="Score" dataKey="score" stroke={COLORS.cyan} fill={COLORS.cyan} fillOpacity={0.15} strokeWidth={2} />
                    <Tooltip content={<DarkTooltip />} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-[var(--text-faint)] py-16 text-center">{t('analytics.empty.noDimension')}</p>
            )}
          </div>
        </TabsContent>

        {/* ═══════════════ ITEMS TAB ═══════════════ */}
        <TabsContent value="items" className="space-y-6">
          {/* Method & Bank State Pies */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="glass-card chart-container p-6 animate-fade-in hover-float" style={{ animationDelay: '100ms' }}>
              <SectionHeader color="cyan-400">{t('analytics.sections.methodDistribution')}</SectionHeader>
              {methodDistData ? (
                <div className="flex items-center gap-6">
                  <div className="w-44 h-44 flex-shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={methodDistData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="value" stroke="none">
                          {methodDistData.map((e, i) => <Cell key={i} fill={e.color} />)}
                        </Pie>
                        <Tooltip content={<DarkTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2">
                    {methodDistData.map(d => (
                      <div key={d.name} className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full animate-glow-pulse" style={{ backgroundColor: d.color, color: d.color }} />
                        <span className="text-xs text-[var(--text-muted)]">{glossaryLabel(t, 'method', d.name)}</span>
                        <span className="text-xs font-bold text-[var(--text-secondary)] font-mono">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[var(--text-faint)] py-16 text-center">{t('analytics.empty.noItem')}</p>
              )}
            </div>

            <div className="glass-card chart-container p-6 animate-fade-in hover-float" style={{ animationDelay: '200ms' }}>
              <SectionHeader color="emerald-400">{t('analytics.sections.bankState')}</SectionHeader>
              {bankStateData ? (
                <div className="flex items-center gap-6">
                  <div className="w-44 h-44 flex-shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={bankStateData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={3} dataKey="value" stroke="none">
                          {bankStateData.map((e, i) => <Cell key={i} fill={e.color} />)}
                        </Pie>
                        <Tooltip content={<DarkTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2">
                    {bankStateData.map(d => (
                      <div key={d.name} className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full animate-glow-pulse" style={{ backgroundColor: d.color, color: d.color }} />
                        <span className="text-xs text-[var(--text-muted)]">{glossaryLabel(t, 'governance', d.name)}</span>
                        <span className="text-xs font-bold text-[var(--text-secondary)] font-mono">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[var(--text-faint)] py-16 text-center">{t('analytics.empty.noItem')}</p>
              )}
            </div>
          </div>

          {/* Item Health Table */}
          <div className="glass-card p-6 animate-fade-in" style={{ animationDelay: '300ms' }}>
            <div className="mb-4">
              <SectionHeader color="amber-400">{t('analytics.sections.itemHealth')}</SectionHeader>
              <FilterBar schema={itemsSchema} filters={itemFilters} t={t} shown={filteredItems.length} total={itemStats?.length || 0} />
            </div>
            {itemStats === null ? (
              <button onClick={loadItemStats} className="text-sm text-cyan-400/60 hover:text-cyan-400 transition-colors">
                {t('analytics.actions.loadItemStats')}
              </button>
            ) : filteredItems.length === 0 ? (
              <p className="text-sm text-[var(--text-faint)]">{t('analytics.empty.noItems')}</p>
            ) : (
              <div className="overflow-auto max-h-[500px] rounded-xl border border-[var(--divider)]">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-transparent border-b border-[var(--divider)]">
                      {[
                        { key: 'item_code', label: t('analytics.table.code') },
                        { key: 'domain_id', label: t('analytics.table.domain') },
                        { key: 'dimension_id', label: t('analytics.table.dimension') },
                        { key: 'method_family', label: t('analytics.table.method') },
                        { key: 'response_count', label: t('analytics.table.responses') },
                        { key: 'mean_score', label: t('analytics.table.mean') },
                        { key: 'score_sd', label: t('analytics.table.sd') },
                      ].map(col => (
                        <th
                          key={col.key}
                          onClick={() => toggleSort(col.key)}
                          className="px-4 py-3 text-left text-xs text-[var(--text-faint)] uppercase tracking-wider cursor-pointer hover:text-[var(--text-muted)] transition-colors"
                        >
                          {col.label} {itemSort.key === col.key ? (itemSort.dir === 'asc' ? '\u2191' : '\u2193') : ''}
                        </th>
                      ))}
                      <th className="px-4 py-3 text-left text-xs text-[var(--text-faint)] uppercase tracking-wider">{t('analytics.table.status')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map(item => (
                      <tr key={item.item_code} className={`border-b border-[var(--divider)] transition-colors ${item.dif_flagged ? 'bg-amber-400/5' : 'hover:bg-transparent'}`}>
                        <td className="px-4 py-2.5 text-[var(--text-secondary)] font-mono">{item.item_code}</td>
                        <td className="px-4 py-2.5 text-[var(--text-muted)]">{item.domain_id}</td>
                        <td className="px-4 py-2.5 text-[var(--text-muted)]">{item.dimension_id}</td>
                        <td className="px-4 py-2.5 text-[var(--text-muted)]">{item.method_family ? glossaryLabel(t, 'method', item.method_family) : '—'}</td>
                        <td className="px-4 py-2.5 text-[var(--text-muted)] text-right font-mono">{item.response_count}</td>
                        <td className="px-4 py-2.5 text-[var(--text-muted)] text-right font-mono">{item.mean_score ?? '-'}</td>
                        <td className="px-4 py-2.5 text-[var(--text-muted)] text-right font-mono">{item.score_sd ?? '-'}</td>
                        <td className="px-4 py-2.5">
                          {item.dif_flagged ? (
                            <Badge variant="destructive">DIF</Badge>
                          ) : (
                            <span className="text-xs text-[var(--text-primary)]/25">{item.review_status}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ═══════════════ DIMENSIONS TAB ═══════════════ */}
        <TabsContent value="dimensions" className="space-y-6">
          {/* Score Distribution Bar Chart */}
          <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '100ms' }}>
            <SectionHeader color="violet-400">{t('analytics.sections.scoreDistribution')}</SectionHeader>
            {dimensionScoreData ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={dimensionScoreData} layout="vertical" margin={{ left: 20 }}>
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={120} />
                  <Tooltip content={<DarkTooltip />} />
                  <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={20}>
                    {dimensionScoreData.map((e, i) => <Cell key={i} fill={e.color} fillOpacity={0.8} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-[var(--text-faint)] py-16 text-center">{t('analytics.empty.noDimensionData')}</p>
            )}
          </div>

          {/* Dimension Table */}
          <div className="glass-card p-6 animate-fade-in" style={{ animationDelay: '200ms' }}>
            <div className="mb-4">
              <SectionHeader color="cyan-400">{t('analytics.sections.dimensionDetail')}</SectionHeader>
              {dimensions !== null && dimensions.length > 0 && (
                <FilterBar schema={dimensionsSchema} filters={dimFilters} t={t} shown={filteredDimensions.length} total={dimensions.length} />
              )}
            </div>
            {dimensions === null ? (
              <button onClick={loadDimensions} className="text-sm text-cyan-400/60 hover:text-cyan-400 transition-colors">
                {t('analytics.actions.loadDimensions')}
              </button>
            ) : filteredDimensions.length === 0 ? (
              <p className="text-sm text-[var(--text-faint)]">{t('analytics.empty.noDimensionDataDetail')}</p>
            ) : (
              <div className="overflow-auto rounded-xl border border-[var(--divider)]">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-transparent border-b border-[var(--divider)]">
                      <th className="px-4 py-3 text-left text-xs text-[var(--text-faint)] uppercase tracking-wider">{t('analytics.table.dimension')}</th>
                      <th className="px-4 py-3 text-left text-xs text-[var(--text-faint)] uppercase tracking-wider">{t('analytics.table.domain')}</th>
                      <th className="px-4 py-3 text-right text-xs text-[var(--text-faint)] uppercase tracking-wider">{t('analytics.table.n')}</th>
                      <th className="px-4 py-3 text-right text-xs text-[var(--text-faint)] uppercase tracking-wider">{t('analytics.table.mean')}</th>
                      <th className="px-4 py-3 text-right text-xs text-[var(--text-faint)] uppercase tracking-wider">{t('analytics.table.sd')}</th>
                      <th className="px-4 py-3 text-right text-xs text-[var(--text-faint)] uppercase tracking-wider">{t('analytics.table.min')}</th>
                      <th className="px-4 py-3 text-right text-xs text-[var(--text-faint)] uppercase tracking-wider">{t('analytics.table.max')}</th>
                      <th className="px-4 py-3 text-left text-xs text-[var(--text-faint)] uppercase tracking-wider w-32">{t('analytics.table.visual')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDimensions.map(dim => {
                      const meanPct = dim.mean != null && dim.max != null && dim.max > 0 ? (dim.mean / dim.max) * 100 : 50;
                      const domColor = DOMAIN_COLORS[dim.domain_id] || COLORS.cyan;
                      return (
                        <tr key={`${dim.dimension_id}-${dim.domain_id}`} className="border-b border-[var(--divider)] hover:bg-transparent transition-colors">
                          <td className="px-4 py-2.5 text-[var(--text-secondary)] font-mono">{dim.dimension_id}</td>
                          <td className="px-4 py-2.5 text-[var(--text-muted)]">{dim.domain_id}</td>
                          <td className="px-4 py-2.5 text-right text-[var(--text-muted)] font-mono">{dim.n}</td>
                          <td className="px-4 py-2.5 text-right text-[var(--text-muted)] font-mono">{dim.mean ?? '-'}</td>
                          <td className="px-4 py-2.5 text-right text-[var(--text-muted)] font-mono">{dim.sd ?? '-'}</td>
                          <td className="px-4 py-2.5 text-right text-[var(--text-muted)] font-mono">{dim.min ?? '-'}</td>
                          <td className="px-4 py-2.5 text-right text-[var(--text-muted)] font-mono">{dim.max ?? '-'}</td>
                          <td className="px-4 py-2.5">
                            <div className="h-2 bg-transparent rounded-full overflow-hidden w-24">
                              <div className="h-full rounded-full relative overflow-hidden" style={{ width: `${Math.min(meanPct, 100)}%`, backgroundColor: domColor }}>
                                <div className="absolute inset-0 animate-shimmer" />
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ═══════════════ SESSIONS TAB ═══════════════ */}
        <TabsContent value="sessions" className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatMini label={t('analytics.stats.totalSessions')} value={sessions?.total_sessions ?? 0} gradient="from-cyan-400 to-cyan-300" delay={100} accentColor={COLORS.cyan} />
            <StatMini label={t('analytics.stats.avgCompletion')} value={sessions ? ((sessions.avg_completion_ratio ?? 0) * 100).toFixed(1) : '0'} suffix="%" gradient="from-emerald-400 to-emerald-300" delay={200} accentColor={COLORS.emerald} />
            <StatMini label={t('analytics.stats.useCases')} value={sessions ? Object.keys(sessions.by_use_case || {}).length : 0} gradient="from-violet-400 to-violet-300" delay={300} accentColor={COLORS.violet} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="glass-card p-6 animate-fade-in hover-float" style={{ animationDelay: '400ms' }}>
              <SectionHeader color="cyan-400">{t('analytics.sections.byStatus')}</SectionHeader>
              {sessions && Object.keys(sessions.by_status || {}).length > 0 ? (
                <div className="space-y-3">
                  {Object.entries(sessions.by_status).map(([status, count]) => {
                    const maxVal = Math.max(...Object.values(sessions.by_status), 1);
                    return (
                      <div key={status} className="group">
                        <div className="flex justify-between mb-1">
                          <span className="text-sm text-[var(--text-muted)] group-hover:text-[var(--text-secondary)] transition-colors">{glossaryLabel(t, 'sessionStatus', status)}</span>
                          <span className="text-sm font-bold text-[var(--text-secondary)] font-mono">{count}</span>
                        </div>
                        <div className="h-2.5 bg-transparent rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 relative overflow-hidden" style={{ width: `${(count / maxVal) * 100}%` }}>
                            <div className="absolute inset-0 animate-shimmer" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[var(--text-faint)]">{t('analytics.empty.noSessions')}</p>
              )}
            </div>

            <div className="glass-card p-6 animate-fade-in hover-float" style={{ animationDelay: '500ms' }}>
              <SectionHeader color="violet-400">{t('analytics.sections.byUseCase')}</SectionHeader>
              {sessions && Object.keys(sessions.by_use_case || {}).length > 0 ? (
                <div className="space-y-3">
                  {Object.entries(sessions.by_use_case).map(([uc, count]) => {
                    const maxVal = Math.max(...Object.values(sessions.by_use_case), 1);
                    return (
                      <div key={uc} className="group">
                        <div className="flex justify-between mb-1">
                          <span className="text-sm text-[var(--text-muted)] group-hover:text-[var(--text-secondary)] transition-colors">{glossaryLabel(t, 'useCase', uc)}</span>
                          <span className="text-sm font-bold text-[var(--text-secondary)] font-mono">{count}</span>
                        </div>
                        <div className="h-2.5 bg-transparent rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-gradient-to-r from-violet-400 to-amber-400 relative overflow-hidden" style={{ width: `${(count / maxVal) * 100}%` }}>
                            <div className="absolute inset-0 animate-shimmer" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[var(--text-faint)]">{t('analytics.empty.noSessions')}</p>
              )}
            </div>
          </div>

          {/* Session Trend Chart */}
          <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '600ms' }}>
            <SectionHeader color="emerald-400">{t('analytics.sections.sessionTrend7Day')}</SectionHeader>
            {sessionTrendData ? (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={sessionTrendData}>
                  <defs>
                    <linearGradient id="sessGrad2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS.emerald} stopOpacity={0.3} />
                      <stop offset="100%" stopColor={COLORS.emerald} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<DarkTooltip />} />
                  <Area type="monotone" dataKey="sessions" stroke={COLORS.emerald} strokeWidth={2} fill="url(#sessGrad2)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-[var(--text-faint)] py-8 text-center">{t('analytics.empty.noSessionTrend')}</p>
            )}
          </div>
        </TabsContent>

        {/* ═══════════════ QC TAB ═══════════════ */}
        <TabsContent value="qc" className="space-y-6">
          <StatMini label={t('analytics.stats.totalQcFlags')} value={qc?.total_flags ?? 0} gradient="from-rose-400 to-amber-400" delay={100} accentColor={COLORS.rose} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* By Type */}
            <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '200ms' }}>
              <SectionHeader color="amber-400">{t('analytics.sections.flagTypeDistribution')}</SectionHeader>
              {qc && Object.keys(qc.by_type || {}).length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={Object.entries(qc.by_type).map(([type, count]) => ({ type, count }))} layout="vertical" margin={{ left: 10 }}>
                    <XAxis type="number" tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="type" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={110} />
                    <Tooltip content={<DarkTooltip />} />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={18} fill={COLORS.amber} fillOpacity={0.8} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-[var(--text-faint)] py-16 text-center">{t('analytics.empty.noQcFlags')}</p>
              )}
            </div>

            {/* By Severity */}
            <div className="glass-card chart-container p-6 animate-fade-in" style={{ animationDelay: '300ms' }}>
              <SectionHeader color="rose-400">{t('analytics.sections.severityDistribution')}</SectionHeader>
              {qc && Object.keys(qc.by_severity || {}).length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={Object.entries(qc.by_severity).map(([severity, count]) => ({ severity, count }))} layout="vertical" margin={{ left: 10 }}>
                    <XAxis type="number" tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="severity" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={80} />
                    <Tooltip content={<DarkTooltip />} />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={18} fill={COLORS.rose} fillOpacity={0.8} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-[var(--text-faint)] py-16 text-center">{t('analytics.empty.noQcFlags')}</p>
              )}
            </div>
          </div>

          {/* QC Health Score */}
          <div className="glass-card p-6 animate-fade-in" style={{ animationDelay: '400ms' }}>
            <SectionHeader color="emerald-400">{t('analytics.sections.qcHealthScore')}</SectionHeader>
            <div className="flex items-center gap-6">
              <span className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400 font-mono">
                <AnimatedCounter target={qcHealthScore} />
              </span>
              <span className="text-[var(--text-faint)] text-xl">/</span>
              <span className="text-xl text-[var(--text-mute2)] font-mono">100</span>
              <div className="flex-1 ml-4">
                <div className="h-4 bg-transparent rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-1000 relative overflow-hidden"
                    style={{
                      width: `${qcHealthScore}%`,
                      background: qcHealthScore >= 80 ? `linear-gradient(90deg, ${COLORS.emerald}, ${COLORS.cyan})` :
                                  qcHealthScore >= 50 ? `linear-gradient(90deg, ${COLORS.amber}, ${COLORS.emerald})` :
                                  `linear-gradient(90deg, ${COLORS.rose}, ${COLORS.amber})`,
                    }}
                  >
                    <div className="absolute inset-0 animate-shimmer" />
                  </div>
                </div>
              </div>
              <Badge className={`text-xs ${qcHealthScore >= 80 ? 'bg-emerald-400/10 text-emerald-400 border-emerald-400/20' : qcHealthScore >= 50 ? 'bg-amber-400/10 text-amber-400 border-amber-400/20' : 'bg-rose-400/10 text-rose-400 border-rose-400/20'}`}>
                {qcHealthScore >= 80 ? t('analytics.qcHealth.good') : qcHealthScore >= 50 ? t('analytics.qcHealth.moderate') : t('analytics.qcHealth.poor')}
              </Badge>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
