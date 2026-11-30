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
import { Activity, Layers, Flag, Percent, Grid3x3, Briefcase } from 'lucide-react';
import { chart, TONE, CONFIDENCE } from '@/lib/chartTheme';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell,
  BarChart, Bar,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
} from 'recharts';

/* ── Colours: Syra chart theme (CSS tokens, so light and dark follow) ── */
// Categorical tones for method / bank-state donuts. No tomato: tomato means
// error, and a method family or a bank state is not one.
const CATEGORY = [
  TONE.pine,
  TONE.butter,
  TONE.ink,
  TONE.faint,
  'color-mix(in srgb, var(--sy-pine-line) 45%, transparent)',
  'color-mix(in srgb, var(--sy-butter-stroke) 45%, transparent)',
];

// Confidence is a result tier: neutral scale, never red/green.
const CONFIDENCE_COLORS = {
  HIGH: CONFIDENCE.high,
  MODERATE: CONFIDENCE.moderate,
  LOW: CONFIDENCE.low,
  UNACCEPTABLE: 'color-mix(in srgb, var(--sy-conf-low) 45%, transparent)',
};

const PIE_COLORS = CATEGORY;

/* Bars and meters: ink at .82 on a --sy-well track (DESIGN §9.8) */
const BAR_FILL = TONE.ink;
const BAR_OPACITY = 0.82;

/* QC health is a system state, not a person: pine healthy, butter needs a look, tomato failing */
const healthTone = (score) => (score >= 80 ? 'pine' : score >= 50 ? 'butter' : 'tomato');

/* Segmented control look for the shared Tabs (DESIGN §9.2 .seg) */
const SEG_LIST = 'h-auto group-data-horizontal/tabs:h-auto max-w-full overflow-x-auto rounded-full bg-sy-well p-[3px] gap-0.5 border-0';
const SEG_TAB = [
  'h-9 pointer-coarse:h-11 flex-none rounded-full px-4 text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted hover:text-sy-text dark:text-sy-muted dark:hover:text-sy-text',
  'data-active:bg-sy-glass-3 data-active:text-sy-text data-active:shadow-none',
  'dark:data-active:bg-sy-glass-3 dark:data-active:border-transparent dark:data-active:text-sy-text',
  'group-data-[variant=default]/tabs-list:data-active:shadow-none',
].join(' ');

/* Table (DESIGN §9.7) */
const TH = 'px-3 py-2.5 text-start text-xs font-semibold text-sy-muted border-b border-sy-line whitespace-nowrap';
const TH_R = 'px-3 py-2.5 text-end text-xs font-semibold text-sy-muted border-b border-sy-line whitespace-nowrap';
const TR = 'border-b border-sy-line last:border-b-0 hover:bg-sy-well';
const TD = 'px-3 py-3 text-sy-muted';
const TD_R = 'px-3 py-3 text-end tabular-nums text-sy-text';

/* Small ghost pill (DESIGN §9.1 .btn--ghost.btn--sm) */
const GHOST_SM = 'inline-flex items-center h-[34px] pointer-coarse:h-11 px-4 rounded-full border border-sy-line-2 bg-sy-glass text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-text hover:bg-sy-glass-2';

/* Card head: 15px/600 title + optional tools (DESIGN §9.3) */
function SectionHeader({ children, tools = null }) {
  return (
    <div className="flex items-center justify-between gap-3 min-h-10 mb-3">
      <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-sy-text">{children}</h3>
      {tools}
    </div>
  );
}

/* KPI stat (DESIGN §7): 46px glass circle icon + value 21px/600 + 12.5px muted label */
function StatMini({ label, value, suffix = '', delay = 0, icon = Activity }) {
  const Icon = icon;
  return (
    <div
      className="glass-card stat-tile !rounded-[22px] p-4 flex items-center gap-3.5 cursor-default animate-fade-in"
      style={{ animationDelay: `${delay}ms` }}
    >
      <span className="grid place-items-center size-[46px] shrink-0 rounded-full bg-sy-glass-2 border border-[var(--sy-rim)] text-sy-text">
        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex flex-col-reverse">
        <p className="mt-1.5 text-[12.5px] [html[lang=ar]_&]:text-[14px] leading-tight text-sy-muted truncate">{label}</p>
        <p className="text-[21px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-sy-text">
          {typeof value === 'number' ? <AnimatedCounter target={value} suffix={suffix} /> : <span>{value}{suffix}</span>}
        </p>
      </div>
    </div>
  );
}

/* Meter (DESIGN §9.8): 8px pill track, fill width (no width animation) */
function Meter({ pct, tone = BAR_FILL, opacity = BAR_OPACITY, className = 'h-2' }) {
  return (
    <div className={`${className} bg-sy-well rounded-full overflow-hidden`}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(pct, 100))}%`, background: tone, opacity }} />
    </div>
  );
}

/* Donut legend row */
function LegendDot({ color }) {
  return <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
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
      color: CONFIDENCE_COLORS[name] || TONE.faint,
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
    }));
  })();

  return (
    <div className="space-y-6">
      <PageHeader title={t('analytics.title')} subtitle={t('analytics.subtitle')} glowColor="cyan" />

      {error && (
        <div className="rounded-[14px] bg-[color-mix(in_srgb,var(--sy-bad)_10%,transparent)] border border-[color-mix(in_srgb,var(--sy-bad)_28%,transparent)] px-4 py-3 text-sm text-sy-bad">
          {error}
        </div>
      )}

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className={SEG_LIST}>
          <TabsTrigger className={SEG_TAB} value="overview">{t('analytics.tabs.overview')}</TabsTrigger>
          <TabsTrigger className={SEG_TAB} value="items" onClick={loadItemStats}>{t('analytics.tabs.items')}</TabsTrigger>
          <TabsTrigger className={SEG_TAB} value="dimensions" onClick={loadDimensions}>{t('analytics.tabs.dimensions')}</TabsTrigger>
          <TabsTrigger className={SEG_TAB} value="sessions" onClick={loadSessions}>{t('analytics.tabs.sessions')}</TabsTrigger>
          <TabsTrigger className={SEG_TAB} value="qc">{t('analytics.tabs.qc')}</TabsTrigger>
        </TabsList>

        {/* ═══════════════ OVERVIEW TAB ═══════════════ */}
        <TabsContent value="overview" className="space-y-4">
          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <StatMini label={t('analytics.stats.sessions')} value={sessions?.total_sessions ?? 0} delay={100} icon={Activity} />
            <StatMini label={t('analytics.stats.items')} value={itemStats ? itemStats.length : 0} delay={150} icon={Layers} />
            <StatMini label={t('analytics.stats.qcFlags')} value={qc?.total_flags ?? 0} delay={200} icon={Flag} />
            <StatMini label={t('analytics.stats.completion')} value={sessions ? ((sessions.avg_completion_ratio ?? 0) * 100).toFixed(1) : '0'} suffix="%" delay={250} icon={Percent} />
            <StatMini label={t('analytics.stats.dimensions')} value={dimensions ? dimensions.length : 18} delay={300} icon={Grid3x3} />
          </div>

          {/* Platform totals (dashboard-summary) */}
          <PlatformSummary />

          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Session Trend */}
            <div className="glass-card p-[18px] lg:col-span-2 animate-fade-in" style={{ animationDelay: '350ms' }}>
              <SectionHeader>{t('analytics.sections.sessionTrend')}</SectionHeader>
              {sessionTrendData ? (
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={sessionTrendData} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                    <defs>
                      <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={TONE.pine} stopOpacity={0.22} />
                        <stop offset="100%" stopColor={TONE.pine} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid {...chart.grid} />
                    <XAxis dataKey="day" {...chart.axis} />
                    <YAxis {...chart.axis} allowDecimals={false} />
                    <Tooltip {...chart.tooltip} />
                    <Area type="monotone" dataKey="sessions" {...chart.line(TONE.pine)} fill={chart.areaFill('areaGrad')} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-sy-muted py-16 text-center">{t('analytics.empty.noSession')}</p>
              )}
            </div>

            {/* Confidence Donut */}
            <div className="glass-card p-[18px] animate-fade-in" style={{ animationDelay: '400ms' }}>
              <SectionHeader>{t('analytics.sections.confidenceDistribution')}</SectionHeader>
              {confidenceData ? (
                <div className="flex flex-col items-center">
                  <div className="relative size-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[{ value: 1 }]}
                          dataKey="value"
                          innerRadius={chart.donut.innerRadius}
                          outerRadius={chart.donut.outerRadius}
                          fill="var(--sy-well)"
                          stroke="none"
                          isAnimationActive={false}
                          tooltipType="none"
                        />
                        <Pie
                          data={confidenceData}
                          cx="50%" cy="50%"
                          {...chart.donut}
                          dataKey="value"
                        >
                          {confidenceData.map((e, i) => <Cell key={i} fill={e.color} />)}
                        </Pie>
                        <Tooltip {...chart.tooltip} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex items-center justify-center flex-col pointer-events-none">
                      <span className="text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-sy-text">
                        {confidenceData.find(d => d.name === 'HIGH')?.value || 0}%
                      </span>
                      <span className="mt-1 text-[12.5px] [html[lang=ar]_&]:text-[14px] text-sy-muted">{t('analytics.labels.high')}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 mt-4">
                    {confidenceData.map(d => (
                      <div key={d.name} className="flex items-center gap-1.5">
                        <LegendDot color={d.color} />
                        <span className="text-xs text-sy-muted">{glossaryLabel(t, 'confidence', d.name)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-sy-muted py-16 text-center">{t('analytics.empty.noConfidence')}</p>
              )}
            </div>
          </div>

          {/* Domain Health Radar */}
          <div className="glass-card p-[18px] animate-fade-in" style={{ animationDelay: '450ms' }}>
            <SectionHeader>{t('analytics.sections.domainHealthRadar')}</SectionHeader>
            {radarData ? (
              <div className="flex justify-center">
                <ResponsiveContainer width="100%" height={320}>
                  <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="75%">
                    <PolarGrid stroke="var(--sy-line-2)" strokeDasharray="3 4" />
                    <PolarAngleAxis dataKey="dimension" tick={chart.axis.tick} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ ...chart.axis.tick, fill: 'var(--sy-faint)', fontSize: 10 }} axisLine={false} />
                    <Radar name="Score" dataKey="score" stroke={TONE.pine} fill={TONE.pine} fillOpacity={0.22} strokeWidth={2.5} strokeLinejoin="round" />
                    <Tooltip {...chart.tooltip} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-sy-muted py-16 text-center">{t('analytics.empty.noDimension')}</p>
            )}
          </div>
        </TabsContent>

        {/* ═══════════════ ITEMS TAB ═══════════════ */}
        <TabsContent value="items" className="space-y-4">
          {/* Method & Bank State donuts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[
              { key: 'method', title: t('analytics.sections.methodDistribution'), data: methodDistData, ns: 'method', delay: 100 },
              { key: 'bank', title: t('analytics.sections.bankState'), data: bankStateData, ns: 'governance', delay: 150 },
            ].map(({ key, title, data, ns, delay }) => (
              <div key={key} className="glass-card p-[18px] animate-fade-in" style={{ animationDelay: `${delay}ms` }}>
                <SectionHeader>{title}</SectionHeader>
                {data ? (
                  <div className="flex items-center gap-6">
                    <div className="relative size-48 flex-shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={[{ value: 1 }]} dataKey="value" innerRadius={chart.donut.innerRadius} outerRadius={chart.donut.outerRadius} fill="var(--sy-well)" stroke="none" isAnimationActive={false} tooltipType="none" />
                          <Pie data={data} cx="50%" cy="50%" {...chart.donut} dataKey="value">
                            {data.map((e, i) => <Cell key={i} fill={e.color} />)}
                          </Pie>
                          <Tooltip {...chart.tooltip} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute inset-0 grid place-items-center pointer-events-none">
                        <span className="text-[30px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-sy-text">
                          {data.reduce((n, d) => n + d.value, 0)}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-2 min-w-0">
                      {data.map(d => (
                        <div key={d.name} className="flex items-center gap-2">
                          <LegendDot color={d.color} />
                          <span className="text-xs text-sy-muted truncate">{glossaryLabel(t, ns, d.name)}</span>
                          <span className="text-xs font-semibold tabular-nums text-sy-text">{d.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-sy-muted py-16 text-center">{t('analytics.empty.noItem')}</p>
                )}
              </div>
            ))}
          </div>

          {/* Item Health Table */}
          <div className="glass-card p-[18px] animate-fade-in" style={{ animationDelay: '200ms' }}>
            <div className="mb-4">
              <SectionHeader>{t('analytics.sections.itemHealth')}</SectionHeader>
              <FilterBar schema={itemsSchema} filters={itemFilters} t={t} shown={filteredItems.length} total={itemStats?.length || 0} />
            </div>
            {itemStats === null ? (
              <button onClick={loadItemStats} className={GHOST_SM}>
                {t('analytics.actions.loadItemStats')}
              </button>
            ) : filteredItems.length === 0 ? (
              <p className="text-sm text-sy-muted">{t('analytics.empty.noItems')}</p>
            ) : (
              <div className="overflow-auto max-h-[500px]">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      {[
                        { key: 'item_code', label: t('analytics.table.code') },
                        { key: 'domain_id', label: t('analytics.table.domain') },
                        { key: 'dimension_id', label: t('analytics.table.dimension') },
                        { key: 'method_family', label: t('analytics.table.method') },
                        { key: 'response_count', label: t('analytics.table.responses'), num: true },
                        { key: 'mean_score', label: t('analytics.table.mean'), num: true },
                        { key: 'score_sd', label: t('analytics.table.sd'), num: true },
                      ].map(col => (
                        <th
                          key={col.key}
                          onClick={() => toggleSort(col.key)}
                          className={`${col.num ? TH_R : TH} cursor-pointer hover:text-sy-text ${itemSort.key === col.key ? 'text-sy-text' : ''}`}
                        >
                          {col.label} {itemSort.key === col.key ? (itemSort.dir === 'asc' ? '↑' : '↓') : ''}
                        </th>
                      ))}
                      <th className={TH}>{t('analytics.table.status')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map(item => (
                      <tr key={item.item_code} className={`${TR} ${item.dif_flagged ? 'bg-[color-mix(in_srgb,var(--sy-butter)_12%,transparent)]' : ''}`}>
                        <td className="px-3 py-3 font-semibold text-sy-text">{item.item_code}</td>
                        <td className={TD}>{item.domain_id}</td>
                        <td className={TD}>{item.dimension_id}</td>
                        <td className={TD}>{item.method_family ? glossaryLabel(t, 'method', item.method_family) : '—'}</td>
                        <td className={TD_R}>{item.response_count}</td>
                        <td className={TD_R}>{item.mean_score ?? '-'}</td>
                        <td className={TD_R}>{item.score_sd ?? '-'}</td>
                        <td className="px-3 py-3">
                          {item.dif_flagged ? (
                            <Badge variant="destructive" className="rounded-full border-transparent bg-sy-butter text-sy-on-butter dark:bg-sy-butter text-[11px] font-bold px-[9px]">DIF</Badge>
                          ) : (
                            <span className="text-xs text-sy-muted">{item.review_status}</span>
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
        <TabsContent value="dimensions" className="space-y-4">
          {/* Score Distribution Bar Chart */}
          <div className="glass-card p-[18px] animate-fade-in" style={{ animationDelay: '100ms' }}>
            <SectionHeader>{t('analytics.sections.scoreDistribution')}</SectionHeader>
            {dimensionScoreData ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={dimensionScoreData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid {...chart.grid} vertical horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} {...chart.axis} />
                  <YAxis type="category" dataKey="name" {...chart.axis} width={120} />
                  <Tooltip {...chart.tooltip} />
                  <Bar dataKey="score" {...chart.bar(BAR_FILL)} fillOpacity={BAR_OPACITY} maxBarSize={18} background={chart.barTrack} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-sy-muted py-16 text-center">{t('analytics.empty.noDimensionData')}</p>
            )}
          </div>

          {/* Dimension Table */}
          <div className="glass-card p-[18px] animate-fade-in" style={{ animationDelay: '150ms' }}>
            <div className="mb-4">
              <SectionHeader>{t('analytics.sections.dimensionDetail')}</SectionHeader>
              {dimensions !== null && dimensions.length > 0 && (
                <FilterBar schema={dimensionsSchema} filters={dimFilters} t={t} shown={filteredDimensions.length} total={dimensions.length} />
              )}
            </div>
            {dimensions === null ? (
              <button onClick={loadDimensions} className={GHOST_SM}>
                {t('analytics.actions.loadDimensions')}
              </button>
            ) : filteredDimensions.length === 0 ? (
              <p className="text-sm text-sy-muted">{t('analytics.empty.noDimensionDataDetail')}</p>
            ) : (
              <div className="overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className={TH}>{t('analytics.table.dimension')}</th>
                      <th className={TH}>{t('analytics.table.domain')}</th>
                      <th className={TH_R}>{t('analytics.table.n')}</th>
                      <th className={TH_R}>{t('analytics.table.mean')}</th>
                      <th className={TH_R}>{t('analytics.table.sd')}</th>
                      <th className={TH_R}>{t('analytics.table.min')}</th>
                      <th className={TH_R}>{t('analytics.table.max')}</th>
                      <th className={`${TH} w-32`}>{t('analytics.table.visual')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDimensions.map(dim => {
                      const meanPct = dim.mean != null && dim.max != null && dim.max > 0 ? (dim.mean / dim.max) * 100 : 50;
                      return (
                        <tr key={`${dim.dimension_id}-${dim.domain_id}`} className={TR}>
                          <td className="px-3 py-3 font-semibold text-sy-text">{dim.dimension_id}</td>
                          <td className={TD}>{dim.domain_id}</td>
                          <td className={TD_R}>{dim.n}</td>
                          <td className={TD_R}>{dim.mean ?? '-'}</td>
                          <td className={TD_R}>{dim.sd ?? '-'}</td>
                          <td className={TD_R}>{dim.min ?? '-'}</td>
                          <td className={TD_R}>{dim.max ?? '-'}</td>
                          <td className="px-3 py-3">
                            <Meter pct={meanPct} className="h-2 w-24" />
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
        <TabsContent value="sessions" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatMini label={t('analytics.stats.totalSessions')} value={sessions?.total_sessions ?? 0} delay={100} icon={Activity} />
            <StatMini label={t('analytics.stats.avgCompletion')} value={sessions ? ((sessions.avg_completion_ratio ?? 0) * 100).toFixed(1) : '0'} suffix="%" delay={150} icon={Percent} />
            <StatMini label={t('analytics.stats.useCases')} value={sessions ? Object.keys(sessions.by_use_case || {}).length : 0} delay={200} icon={Briefcase} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[
              { key: 'status', title: t('analytics.sections.byStatus'), map: sessions?.by_status, ns: 'sessionStatus', delay: 250 },
              { key: 'useCase', title: t('analytics.sections.byUseCase'), map: sessions?.by_use_case, ns: 'useCase', delay: 300 },
            ].map(({ key, title, map, ns, delay }) => (
              <div key={key} className="glass-card p-[18px] animate-fade-in" style={{ animationDelay: `${delay}ms` }}>
                <SectionHeader>{title}</SectionHeader>
                {sessions && Object.keys(map || {}).length > 0 ? (
                  <div className="space-y-3">
                    {Object.entries(map).map(([k, count]) => {
                      const maxVal = Math.max(...Object.values(map), 1);
                      return (
                        <div key={k}>
                          <div className="flex justify-between mb-1.5">
                            <span className="text-sm text-sy-muted">{glossaryLabel(t, ns, k)}</span>
                            <span className="text-sm font-semibold tabular-nums text-sy-text">{count}</span>
                          </div>
                          <Meter pct={(count / maxVal) * 100} />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-sy-muted">{t('analytics.empty.noSessions')}</p>
                )}
              </div>
            ))}
          </div>

          {/* Session Trend Chart */}
          <div className="glass-card p-[18px] animate-fade-in" style={{ animationDelay: '350ms' }}>
            <SectionHeader>{t('analytics.sections.sessionTrend7Day')}</SectionHeader>
            {sessionTrendData ? (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={sessionTrendData} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                  <defs>
                    <linearGradient id="sessGrad2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={TONE.pine} stopOpacity={0.22} />
                      <stop offset="100%" stopColor={TONE.pine} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid {...chart.grid} />
                  <XAxis dataKey="day" {...chart.axis} />
                  <YAxis {...chart.axis} allowDecimals={false} />
                  <Tooltip {...chart.tooltip} />
                  <Area type="monotone" dataKey="sessions" {...chart.line(TONE.pine)} fill={chart.areaFill('sessGrad2')} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-sy-muted py-8 text-center">{t('analytics.empty.noSessionTrend')}</p>
            )}
          </div>
        </TabsContent>

        {/* ═══════════════ QC TAB ═══════════════ */}
        <TabsContent value="qc" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatMini label={t('analytics.stats.totalQcFlags')} value={qc?.total_flags ?? 0} delay={100} icon={Flag} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[
              { key: 'type', title: t('analytics.sections.flagTypeDistribution'), map: qc?.by_type, width: 110, delay: 150 },
              { key: 'severity', title: t('analytics.sections.severityDistribution'), map: qc?.by_severity, width: 80, delay: 200 },
            ].map(({ key, title, map, width, delay }) => (
              <div key={key} className="glass-card p-[18px] animate-fade-in" style={{ animationDelay: `${delay}ms` }}>
                <SectionHeader>{title}</SectionHeader>
                {qc && Object.keys(map || {}).length > 0 ? (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={Object.entries(map).map(([k, count]) => ({ [key]: k, count }))} layout="vertical" margin={{ left: 10 }}>
                      <CartesianGrid {...chart.grid} vertical horizontal={false} />
                      <XAxis type="number" {...chart.axis} allowDecimals={false} />
                      <YAxis type="category" dataKey={key} {...chart.axis} width={width} />
                      <Tooltip {...chart.tooltip} />
                      <Bar dataKey="count" {...chart.bar(BAR_FILL)} fillOpacity={BAR_OPACITY} maxBarSize={18} background={chart.barTrack} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-sy-muted py-16 text-center">{t('analytics.empty.noQcFlags')}</p>
                )}
              </div>
            ))}
          </div>

          {/* QC Health Score */}
          <div className="glass-card p-[18px] animate-fade-in" style={{ animationDelay: '250ms' }}>
            <SectionHeader>{t('analytics.sections.qcHealthScore')}</SectionHeader>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <span className="text-4xl font-semibold tracking-[-0.03em] tabular-nums text-sy-text">
                <AnimatedCounter target={qcHealthScore} />
              </span>
              <span className="text-sy-faint text-xl">/</span>
              <span className="text-xl text-sy-muted tabular-nums">100</span>
              <div className="flex-1 min-w-40 ms-4">
                <Meter pct={qcHealthScore} tone={`var(--sy-${healthTone(qcHealthScore)})`} opacity={1} className="h-3" />
              </div>
              <Badge className={`rounded-full border-transparent text-[11px] font-bold px-[9px] ${
                { pine: 'bg-sy-pine text-sy-on-pine', butter: 'bg-sy-butter text-sy-on-butter', tomato: 'bg-[color-mix(in_srgb,var(--sy-tomato)_86%,var(--sy-brand-square))] text-sy-on-tomato' }[healthTone(qcHealthScore)]
              }`}>
                {qcHealthScore >= 80 ? t('analytics.qcHealth.good') : qcHealthScore >= 50 ? t('analytics.qcHealth.moderate') : t('analytics.qcHealth.poor')}
              </Badge>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
