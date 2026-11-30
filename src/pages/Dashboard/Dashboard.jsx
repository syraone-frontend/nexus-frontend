import { useState, useEffect } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { domainPercent } from './domainScore';
import { pipelineStageLabel as stageLabel, healthItemName, healthItemLabel, healthItemStatus, qualitySignalLabel } from './pipelineLabels';
import { glossaryLabel } from '@/i18n/enumLabel';
import { computeFunnelCounts } from './funnelCounts';
import { useAuth } from '@/hooks/useAuth';
import api, { API_ROOT_URL } from '@/lib/http';
import { listItemBanks } from '@/api/itemBanks';
import { toast } from '@/store/toastStore';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, BarChart, Bar,
} from 'recharts';
import { chart, TONE, CONFIDENCE } from '@/lib/chartTheme';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import AnimatedCounter from '@/components/common/AnimatedCounter';
import { ScrollReveal, StaggerGroup, StaggerItem, ScrollProgress } from '@/components/common/ScrollReveal';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import { formatRelativeTime } from '@/utils/formatRelativeTime';

const PIPELINE_WINDOW = '180d';

/* ── Pipeline Stages (static configuration). `nameKey` resolves through the
   dashboard namespace so labels translate. Fallback `name` keeps the file
   self-describing if i18n is unavailable. ── */
const pipelineStages = [
  { name: 'Response', nameKey: 'pipeline.stage.response', status: 'active' },
  { name: 'Item Scoring', nameKey: 'pipeline.stage.itemScoring', status: 'active' },
  { name: 'Aggregation', nameKey: 'pipeline.stage.aggregation', status: 'active' },
  { name: 'Standardization', nameKey: 'pipeline.stage.standardization', status: 'active' },
  { name: 'QC', nameKey: 'pipeline.stage.qc', status: 'active' },
  { name: 'Governance', nameKey: 'pipeline.stage.governance', status: 'active' },
  { name: 'Domain 6', nameKey: 'pipeline.stage.domain6', status: 'partial' },
  { name: 'Role-Fit', nameKey: 'pipeline.stage.roleFit', status: 'active' },
  { name: 'Reporting', nameKey: 'pipeline.stage.reporting', status: 'active' },
];

/* ── Colour meaning (rebrand/REBRAND_PLAN.md state → tone mapping) ──
   Results and confidence use the neutral confidence scale, never red/green.
   Categorical series use chartTheme's SERIES (no verdict colours). */
// Not generated / unresolved: lighter than every scale step.
const QUALITY_UNSET = 'color-mix(in srgb, var(--sy-faint) 45%, transparent)';

const CONFIDENCE_COLORS = {
  HIGH: CONFIDENCE.high,
  MODERATE: CONFIDENCE.moderate,
  LOW: CONFIDENCE.low,
  UNACCEPTABLE: 'color-mix(in srgb, var(--sy-conf-low) 45%, transparent)',
};

const QC_TYPE_COLORS = {
  straightlining: TONE.pine,
  latency: TONE.butter,
  missingness: TONE.ink,
  fatigue: TONE.faint,
  inconsistency: TONE.muted,
};

const DOMAIN_COLORS = { D1: TONE.pine, D2: TONE.pine, D3: TONE.pine, D4: TONE.pine, D5: TONE.pine };

/* ── i18n key maps: source-of-truth API codes → glossary lookup keys.
   Labels themselves come from `useTranslation('glossary')` inside the
   component so they re-render on language change. ── */

// dimension_id (e.g. "D1-CE") → camelCase suffix used in glossary
const DIMENSION_I18N_KEYS = {
  'D1-CE': 'd1Ce',  'D1-EO': 'd1Eo',  'D1-ES': 'd1Es',  'D1-IN': 'd1In',
  'D1-IO': 'd1Io',  'D1-SA': 'd1Sa',
  'D2-AR': 'd2Ar',  'D2-DC': 'd2Dc',  'D2-LA': 'd2La',  'D2-NR': 'd2Nr',
  'D2-SST': 'd2Sst', 'D2-VR': 'd2Vr',
  'D3-AD': 'd3Ad',  'D3-AF': 'd3Af',  'D3-AUD': 'd3Aud', 'D3-ID': 'd3Id',
  'D3-LD': 'd3Ld',  'D3-PU': 'd3Pu',  'D3-RO': 'd3Ro',   'D3-SD': 'd3Sd',
  'D4-RC': 'd4Rc',  'D4-RM': 'd4Rm',  'D4-SA': 'd4Sa',   'D4-SO': 'd4So',
  'D4-SR': 'd4Sr',  'D4-TC': 'd4Tc',
  'D5-AD': 'd5Ad',  'D5-CC': 'd5Cc',  'D5-CI': 'd5Ci',   'D5-ED': 'd5Ed',
  'D5-JDQ': 'd5Jdq', 'D5-LE': 'd5Le', 'D5-TC': 'd5Tc',  'D5-WS': 'd5Ws',
};

// snake_case API value → camelCase glossary suffix for method.* keys
const METHOD_I18N_KEYS = {
  likert: 'likert',
  contextual_self_report: 'contextualSelfReport',
  cognitive_multiple_choice: 'cognitiveMultipleChoice',
  forced_choice: 'forcedChoice',
  sjt: 'sjt',
};

// snake_case API value → camelCase glossary suffix for blueprintStatus.*
const BLUEPRINT_STATUS_I18N_KEYS = {
  approved: 'approved',
  validated: 'validated',
  under_review: 'underReview',
  draft: 'draft',
  rejected: 'rejected',
};

// snake_case API value → camelCase glossary suffix for sessionStatus.*
const SESSION_STATUS_I18N_KEYS = {
  completed: 'completed',
  in_progress: 'inProgress',
  not_started: 'notStarted',
  paused: 'paused',
  expired: 'expired',
  voided: 'voided',
};

/* ── Stat icons (stroke, DESIGN §8) ── */
const ICON_PROPS = { width: 18, height: 18, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
const StatIcons = [
  <svg key="sessions" {...ICON_PROPS}><rect x="3" y="5" width="14" height="12" rx="2.5"/><path d="M7 3v4M13 3v4M3 9h14"/></svg>,
  <svg key="bank" {...ICON_PROPS}><path d="M4 17V8l6-5 6 5v9"/><rect x="8" y="11" width="4" height="6" rx="1"/></svg>,
  <svg key="flags" {...ICON_PROPS}><path d="M4 3v14M4 3l10 4-10 4"/></svg>,
  <svg key="rate" {...ICON_PROPS}><circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/></svg>,
];

/* ── Chart tooltip (DESIGN §9.8: glass-3, pop shadow, 12px radius) ── */
function DarkTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: 'var(--sy-glass-3)',
        borderRadius: 12,
        padding: '10px 12px',
        boxShadow: 'var(--sy-shadow-pop)',
      }}
    >
      <p className="text-xs font-semibold mb-1 text-[var(--sy-muted)]">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-[13px] font-semibold text-[var(--sy-text)] tabular-nums">
          <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: p.payload?.color || p.color || 'var(--sy-ink)' }} />
          {p.value}
        </p>
      ))}
    </div>
  );
}

/* ── Card head (DESIGN §9.3: 15px/600 title, 40px min height) ── */
function SectionHeader({ children }) {
  return (
    <div className="flex min-h-10 items-center gap-3 mb-3">
      <h2 className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)]">{children}</h2>
    </div>
  );
}

/* ── Platform Intelligence helper components ───────────────────── */

// Inner fact panel: flat well, 18px radius (DESIGN §5 elevation 1).
const WELL_PANEL = 'rounded-[18px] bg-[var(--sy-well)] p-4';

function PlatformKpi({ label, value, trend, accent }) {
  return (
    <div className={WELL_PANEL}>
      <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--sy-muted)]">
        <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: accent }} />
        {label}
      </div>
      <div className="mt-2 text-[clamp(24px,2.4vw,30px)] font-semibold leading-none tracking-[-0.03em] text-[var(--sy-text)] tabular-nums">
        {value}
      </div>
      <div className="text-xs text-[var(--sy-muted)] mt-2">{trend}</div>
    </div>
  );
}

function DistributionDonut({ title, data, palette, labelMap = {}, emptyLabel = 'No data' }) {
  const chartData = Object.entries(data || {}).map(([key, value], i) => ({
    name: labelMap[key] || key.replace(/_/g, ' '),
    value,
    color: palette[i % palette.length],
  }));
  const total = chartData.reduce((s, d) => s + d.value, 0);
  if (total === 0) {
    return (
      <div className={`${WELL_PANEL} grid min-h-[200px] place-items-center text-xs text-[var(--sy-muted)]`}>
        {emptyLabel}
      </div>
    );
  }
  return (
    <div className={WELL_PANEL}>
      <div className="text-[12.5px] font-semibold text-[var(--sy-muted)] mb-3">
        {title}
      </div>
      <div className="flex items-center gap-4">
        <ResponsiveContainer width="50%" height={140}>
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              {...chart.donut}
            >
              {chartData.map((e, i) => (
                <Cell key={i} fill={e.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="flex-1 min-w-0 space-y-2">
          {chartData.map((e, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: e.color }} />
              <span className="flex-1 text-[var(--sy-text)] capitalize truncate">{e.name}</span>
              <span className="font-semibold text-[var(--sy-text)] tabular-nums">
                {e.value}
              </span>
              <span className="text-[var(--sy-muted)] text-[11px] tabular-nums">
                {Math.round((e.value / total) * 100)}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 8px pill meter on a well track; the fill is static (never animate width).
function Meter({ pct, color, height = 8 }) {
  return (
    <div className="flex-1 overflow-hidden rounded-full bg-[var(--sy-well)]" style={{ height }}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(2, pct)}%`, background: color }} />
    </div>
  );
}

function RoleBar({ role, label, count, percentage }) {
  // Roles are categories, not states: one ink tone (DESIGN §9.8 bars), candidates faint.
  const color = role === 'candidate' ? 'var(--sy-faint)' : 'color-mix(in srgb, var(--sy-ink) 82%, transparent)';
  return (
    <div className="flex items-center gap-3">
      <div className="w-24 text-xs text-[var(--sy-text)] font-semibold capitalize">{label || role}</div>
      <Meter pct={percentage} color={color} />
      <div className="w-12 text-end font-semibold text-xs text-[var(--sy-text)] tabular-nums">
        {count}
      </div>
      <div className="w-10 text-end text-[11px] text-[var(--sy-muted)] tabular-nums">
        {percentage.toFixed(0)}%
      </div>
    </div>
  );
}

function QualityBlock({ title, data, palette, emptyLabel = 'No signal', labelFor }) {
  const entries = Object.entries(data || {}).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, e) => s + e[1], 0);
  return (
    <div className={WELL_PANEL}>
      <div className="text-[12.5px] font-semibold text-[var(--sy-muted)] mb-3">
        {title}
      </div>
      {total === 0 ? (
        <div className="text-xs text-[var(--sy-muted)] py-4">{emptyLabel}</div>
      ) : (
        <div className="space-y-3">
          {entries.map(([key, value]) => {
            const pct = (value / total) * 100;
            const color = palette[key] || 'var(--sy-faint)';
            return (
              <div key={key}>
                <div className="flex items-center justify-between mb-1 text-xs">
                  <span className="text-[var(--sy-text)]">{labelFor ? labelFor(key) : key}</span>
                  <span className="font-semibold text-[var(--sy-text)] tabular-nums">
                    {value}
                  </span>
                </div>
                <Meter pct={pct} color={color} height={6} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Helper: group sessions by day ── */
function groupSessionsByDay(sessions, locale = 'en') {
  const now = new Date();
  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dayLabel = d.toLocaleDateString(locale, { weekday: 'short' });
    const dateStr = d.toISOString().split('T')[0];
    const count = sessions.filter(s => {
      const sessionDate = s.started_at || s.completed_at || s.last_activity || '';
      return sessionDate.startsWith(dateStr);
    }).length;
    result.push({ day: dayLabel, sessions: count });
  }
  return result;
}

export default function Dashboard() {
  useScrollReveal(); // wire IntersectionObserver to all .reveal-on-scroll
  const { t } = useTranslation('glossary');
  const { t: td, i18n } = useTranslation('dashboard');
  const { user } = useAuth();
  const isRtl = i18n.dir() === 'rtl';

  // Resolve user-facing labels from the glossary namespace. Falls back to
  // the raw API code if the value is unknown (preserves current behavior of
  // `LABELS[raw] || raw.replace(...)`).
  const domainLabel = (code) => {
    const k = String(code || '').toLowerCase(); // "D1" → "d1"
    const tr = t(`domain.${k}`);
    return tr === `domain.${k}` ? code : tr;
  };
  const dimensionLabel = (code) => {
    const i18nKey = DIMENSION_I18N_KEYS[code];
    if (!i18nKey) return code;
    const tr = t(`dimension.name.${i18nKey}`);
    return tr === `dimension.name.${i18nKey}` ? code : tr;
  };
  const methodLabel = (raw) => {
    const i18nKey = METHOD_I18N_KEYS[raw];
    if (!i18nKey) return String(raw || '').replace(/_/g, ' ');
    const tr = t(`method.${i18nKey}`);
    return tr === `method.${i18nKey}` ? raw : tr;
  };
  const governanceLabel = (raw) => {
    const tr = t(`governance.${raw}`);
    return tr === `governance.${raw}` ? String(raw || '').replace(/_/g, ' ') : tr;
  };
  const blueprintStatusLabel = (raw) => {
    const i18nKey = BLUEPRINT_STATUS_I18N_KEYS[raw];
    if (!i18nKey) {
      return String(raw || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    }
    const tr = t(`blueprintStatus.${i18nKey}`);
    return tr === `blueprintStatus.${i18nKey}` ? raw : tr;
  };
  const sessionStatusLabel = (raw) => {
    const i18nKey = SESSION_STATUS_I18N_KEYS[raw];
    if (!i18nKey) return raw || 'unknown';
    const tr = t(`sessionStatus.${i18nKey}`);
    return tr === `sessionStatus.${i18nKey}` ? raw : tr;
  };
  const useCaseLabel = (raw) => glossaryLabel(t, 'useCase', raw);
  const confidenceLabel = (raw) => {
    const tr = t(`confidence.${String(raw || '').toLowerCase()}`);
    return tr.startsWith('confidence.') ? raw : tr;
  };
  const roleLabel = (raw) => {
    const tr = t(`role.name.${String(raw || '').toLowerCase()}`);
    return tr.startsWith('role.name.') ? raw : tr;
  };
  const pipelineStageLabel = (raw) => stageLabel(td, raw);

  const [overview, setOverview] = useState(null);
  const [itemBank, setItemBank] = useState(null);
  const [allSessions, setAllSessions] = useState(null);
  const [dimDistributions, setDimDistributions] = useState(null);
  const [itemStats, setItemStats] = useState(null);
  const [blueprints, setBlueprints] = useState(null);
  const [systemHealth, setSystemHealth] = useState(null);
  const [platform, setPlatform] = useState(null);
  const [pipelineStatus, setPipelineStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  const isAdmin = user?.role === 'admin' || user?.role === 'analytics';

  useEffect(() => {
    if (!isAdmin) {
      const id = requestAnimationFrame(() => setLoading(false));
      return () => cancelAnimationFrame(id);
    }

    async function loadData() {
      // Load every panel's data in parallel. We DON'T swallow per-call errors
      // here — a rejected promise is left rejected so Promise.allSettled can
      // count it below. Each panel still degrades independently (its state just
      // stays at the default), but the user gets one toast telling them some
      // panels failed instead of silently seeing an incomplete dashboard.
      const promises = [
        api.get('/analytics/overview').then(r => setOverview(r.data)),
        listItemBanks().then(setItemBank),
        api.get('/sessions/admin/all').then(r => setAllSessions(r.data)),
        api.get('/analytics/dimensions/distributions').then(r => setDimDistributions(r.data)),
        api.get('/analytics/items/stats').then(r => setItemStats(r.data)),
        api.get('/blueprints').then(r => setBlueprints(r.data)),
        api.get('/analytics/platform-intelligence').then(r => setPlatform(r.data)),
        // Widest window the API offers: the default 7d made Completed / Sessions
        // Reported look far below the all-time counts shown elsewhere.
        api.get('/analytics/pipeline-status', { params: { window: PIPELINE_WINDOW } }).then(r => setPipelineStatus(r.data)),
        // health has its own meaningful state, so it handles its own failure
        fetch(`${API_ROOT_URL}/health`)
          .then(r => setSystemHealth(r.ok ? 'ok' : 'error'))
          .catch(() => setSystemHealth('error')),
      ];

      const results = await Promise.allSettled(promises);
      const failed = results.filter(r => r.status === 'rejected').length;
      if (failed > 0) {
        // `td` is the dashboard-namespace t; the count drives the plural form,
        // which Arabic needs six of.
        toast.error(td('partialLoadError', { count: failed }));
      }
      setLoading(false);
    }

    loadData();
  }, [isAdmin]);

  const sessions = overview?.sessions;
  const qc = overview?.qc;
  const confidence = overview?.confidence_distribution || {};

  // Derived data: items across every bank (the newest bank alone can be empty)
  const bankItems = Array.isArray(itemBank)
    ? itemBank.reduce((sum, b) => sum + (b.item_count || 0), 0)
    : 0;

  // Stat cards
  const stats = [
    {
      label: td('stats.totalSessions'),
      value: sessions?.total_sessions ?? 0,
      subtitle: sessions
        ? td('stats.subtitle.statusesTracked', { count: Object.keys(sessions.by_status || {}).length })
        : td('stats.subtitle.loading'),
      icon: StatIcons[0],
    },
    {
      label: td('stats.itemBank'),
      value: bankItems,
      subtitle: Array.isArray(itemBank) && itemBank.length > 0
        ? td('stats.subtitle.bankActive', { name: itemBank[0]?.name || 'Bank' })
        : td('stats.subtitle.noBanks'),
      icon: StatIcons[1],
    },
    {
      label: td('stats.qcFlags'),
      value: qc?.total_flags ?? 0,
      subtitle: qc
        ? td('stats.subtitle.typesTracked', { count: Object.keys(qc.by_type || {}).length })
        : td('stats.subtitle.loading'),
      icon: StatIcons[2],
    },
    {
      label: td('stats.completionRate'),
      value: sessions ? `${((sessions.avg_completion_ratio ?? 0) * 100).toFixed(1)}%` : '0%',
      subtitle: td('stats.subtitle.acrossSessions'),
      isPercent: true,
      icon: StatIcons[3],
    },
  ];

  // Session activity chart data
  const sessionChartData = allSessions && Array.isArray(allSessions) && allSessions.length > 0
    ? groupSessionsByDay(allSessions, i18n.language)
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
      return {
        domain: domainLabel(domain),
        score: domainPercent(domain, avg),
        color: DOMAIN_COLORS[domain] || TONE.pine,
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
      name: confidenceLabel(name),
      value: Math.round((value / total) * 100),
      color: CONFIDENCE_COLORS[name] || TONE.faint,
    }));
  })();

  // QC Health from overview
  const qcHealthData = (() => {
    if (!qc?.by_type || Object.keys(qc.by_type).length === 0) return null;
    return Object.entries(qc.by_type).map(([type, count]) => ({
      type,
      count,
      color: QC_TYPE_COLORS[type.toLowerCase()] || TONE.faint,
    }));
  })();

  // Item Method Distribution from item stats
  const itemMethodData = (() => {
    if (!itemStats || !Array.isArray(itemStats) || itemStats.length === 0) return null;
    const methodMap = {};
    itemStats.forEach(item => {
      const raw = item.method_family || 'other';
      const method = methodLabel(raw);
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
      const raw = item.bank_state || 'unknown';
      const state = governanceLabel(raw);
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
    // Approved = pine; awaiting decision / draft = butter (state → tone mapping)
    const statusColors = { approved: TONE.pine, validated: TONE.pine, under_review: 'var(--sy-butter)', draft: 'var(--sy-butter)' };
    blueprints.forEach(bp => {
      const raw = bp.approval_status || bp.status || 'unknown';
      statusMap[raw] = (statusMap[raw] || 0) + 1;
    });
    return Object.entries(statusMap).map(([raw, count]) => ({
      status: blueprintStatusLabel(raw),
      count,
      color: statusColors[raw.toLowerCase()] || TONE.faint,
    }));
  })();

  // Dimension heatmap from distributions
  const dimensionHeatmap = (() => {
    if (!dimDistributions || !Array.isArray(dimDistributions) || dimDistributions.length === 0) return null;
    return dimDistributions.map(dim => ({
      id: dim.dimension_id,
      label: dimensionLabel(dim.dimension_id),
      score: dim.mean != null ? Number(dim.mean.toFixed(1)) : 0,
      domain: domainLabel(dim.domain_id),
    }));
  })();

  // Completion funnel — see funnelCounts.js for how "Scored" is derived from
  // the windowed /analytics/pipeline-status counts.
  const funnelData = (() => {
    const counts = computeFunnelCounts(allSessions, pipelineStatus);
    if (!counts) return null;
    const colors = [TONE.faint, TONE.butter, TONE.pine, TONE.ink];
    return [
      { stage: td('funnel.created'), pct: counts.pct.created, color: colors[0] },
      { stage: td('funnel.started'), pct: counts.pct.started, color: colors[1] },
      { stage: td('funnel.completed'), pct: counts.pct.completed, color: colors[2] },
      { stage: td('funnel.scored'), pct: counts.pct.scored, color: colors[3] },
    ];
  })();

  // Recent activity from sessions
  const recentActivity = (() => {
    if (!allSessions || !Array.isArray(allSessions) || allSessions.length === 0) return null;
    const statusColors = { completed: TONE.ink, started: TONE.pine, scored: TONE.ink, created: 'var(--sy-butter)' };
    return [...allSessions]
      .sort((a, b) => new Date(b.last_activity || b.started_at || b.completed_at || 0) - new Date(a.last_activity || a.started_at || a.completed_at || 0))
      .slice(0, 5)
      .map(s => ({
        text: td('session.format', {
          id: String(s.id).slice(0, 8),
          status: sessionStatusLabel(s.status),
        }),
        // eslint-disable-next-line react-hooks/rules-of-hooks -- useCaseLabel is a plain i18n helper, not a React hook
        detail: useCaseLabel(s.use_case),
        time: formatRelativeTime(s.last_activity || s.started_at || s.completed_at, td),
        color: statusColors[(s.status || '').toLowerCase()] || TONE.pine,
      }));
  })();

  // System health
  const systemHealthItems = [
    {
      name: td('health.apiServer'),
      status: systemHealth === 'ok' ? td('health.connected') : systemHealth === 'error' ? td('health.error') : td('health.checking'),
      color: systemHealth === 'ok' ? 'var(--sy-good)' : systemHealth === 'error' ? 'var(--sy-bad)' : TONE.faint,
    },
    { name: td('health.auditSystem'), status: td('health.active'), color: 'var(--sy-good)', note: td('health.sev1Protected') },
    { name: td('health.governance'), status: td('health.v1Active'), color: TONE.pine },
    { name: td('health.apiVersion'), status: '0.1.0', color: TONE.faint },
  ];

  return (
    <div className="space-y-6">
      <ScrollProgress color="var(--sy-pine-line)" height={2} />

      {/* ── Page head (DESIGN §7): title → stats → actions ── */}
      <div className="reveal-on-scroll space-y-6" style={{ animationDelay: '0ms' }}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="section-label mb-2">{td('hero.eyebrow')}</p>
            <h1 className="text-[clamp(28px,2.6vw,38px)] font-semibold leading-[1.04] tracking-[-0.025em] text-[var(--sy-text)]">
              <Trans
                i18nKey="hero.welcome"
                ns="dashboard"
                values={{ name: user?.full_name || '' }}
                components={{ span: <span className="text-[var(--sy-muted)]" /> }}
              />
            </h1>
            <p className="text-[13.5px] text-[var(--sy-muted)] mt-2">{td('hero.subtitle')}</p>
          </div>
          <div className="flex items-center gap-3 ms-auto">
            <div className="flex h-9 items-center gap-2 rounded-full border border-[var(--sy-line-2)] bg-[var(--sy-glass-2)] px-3.5">
              <span
                aria-hidden="true"
                className="h-[7px] w-[7px] rounded-full"
                style={{ background: systemHealth === 'ok' ? 'var(--sy-good)' : systemHealth === 'error' ? 'var(--sy-bad)' : 'var(--sy-faint)' }}
              />
              <span
                className="text-[12.5px] font-semibold"
                style={{ color: systemHealth === 'error' ? 'var(--sy-bad)' : 'var(--sy-text)' }}
              >
                {systemHealth === 'ok' ? td('system.operational') : systemHealth === 'error' ? td('system.issue') : td('system.checking')}
              </span>
            </div>
            <span className="text-xs font-semibold text-[var(--sy-muted)] tabular-nums">v0.1.0</span>
          </div>
        </div>

        {/* ── Head stats: 46px glass icon circle + value (21px/600) + label ── */}
        <StaggerGroup className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5" gap={0.09}>
          {stats.map((stat) => (
            <StaggerItem key={stat.label} className="flex items-center gap-3 min-w-0">
              <div className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full border border-[var(--sy-rim)] bg-[var(--sy-glass-2)] text-[var(--sy-text)] shadow-[var(--sy-shadow)] max-[480px]:hidden">
                {stat.icon}
              </div>
              <div className="min-w-0">
                <p className="text-[21px] font-semibold leading-[1.1] tracking-[-0.01em] text-[var(--sy-text)] tabular-nums">
                  {stat.isPercent ? <span>{stat.value}</span> : <AnimatedCounter target={typeof stat.value === 'number' ? stat.value : 0} />}
                </p>
                <p className="text-[12.5px] font-semibold text-[var(--sy-muted)] max-w-[180px] truncate">{stat.label}</p>
                <p className="text-xs text-[var(--sy-muted)] max-w-[180px] truncate">{stat.subtitle}</p>
              </div>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </div>

      {loading && <LoadingSpinner text={td('loading')} />}

      {/* ── Bento: 12-column grid of glass cards (DOM order unchanged) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* ══════════════════════════════════════════════════════════════════
           PLATFORM INTELLIGENCE ANALYTICS (new sections)
           ══════════════════════════════════════════════════════════════════ */}
      {platform && (
        <>
          {/* ── A. Report Intelligence ── */}
          <div className={`${CARD} lg:col-span-12`} style={{ animationDelay: '350ms' }}>
            <SectionHeader>{td('sections.reportIntelligence')}</SectionHeader>
            {/* No "average composite" tile: PRD Key Decision #4 forbids an
                omnibus score anywhere, including the platform average. */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
              <PlatformKpi
                label={td('reports.totalReports')}
                value={platform.reports.total}
                trend={td('reports.trend.last7d', { count: platform.reports.last_7_days })}
                accent={TONE.ink}
              />
              <PlatformKpi
                label={td('reports.autoReleaseRate')}
                value={`${platform.reports.auto_release_rate}%`}
                trend={td('reports.trend.autoReleased', { count: platform.reports.auto_release_count })}
                accent={TONE.pine}
              />
              <PlatformKpi
                label={td('reports.awaitingReview')}
                value={platform.reports.by_release?.restricted_pending_review ?? 0}
                trend={td('reports.trend.heldForReview')}
                accent="var(--sy-butter)"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <DistributionDonut
                title={td('reports.validityDistribution')}
                data={platform.reports.by_validity}
                palette={[CONFIDENCE.high, CONFIDENCE.moderate, CONFIDENCE.low, CONFIDENCE_COLORS.UNACCEPTABLE]}
                emptyLabel={td('empty.noData')}
                labelMap={Object.fromEntries(
                  Object.keys(platform.reports.by_validity || {}).map((k) => [k, glossaryLabel(t, 'validityState', k)]),
                )}
              />
              <DistributionDonut
                title={td('reports.releaseDecision')}
                data={platform.reports.by_release}
                palette={[TONE.pine, TONE.butter, TONE.ink, TONE.faint]}
                emptyLabel={td('empty.noData')}
                labelMap={{
                  auto_release: td('reports.release.autoRelease'),
                  auto_release_with_caution: td('reports.release.autoReleaseWithCaution'),
                  restricted_pending_review: td('reports.release.pendingReview'),
                  hold_for_review: td('reports.release.hold'),
                }}
              />
            </div>
          </div>

          {/* ── B. User Cohort & Growth ── */}
          <div className={`${CARD} lg:col-span-12`} style={{ animationDelay: '380ms' }}>
            <SectionHeader>{td('sections.userCohort')}</SectionHeader>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
              <PlatformKpi
                label={td('users.totalUsers')}
                value={platform.users.total}
                trend={td('users.trend.roles', { count: Object.keys(platform.users.by_role).length })}
                accent={TONE.ink}
              />
              <PlatformKpi
                label={td('users.new7d')}
                value={platform.users.new_last_7_days}
                trend={td('users.trend.pastWeek')}
                accent={TONE.pine}
              />
              <PlatformKpi
                label={td('users.new30d')}
                value={platform.users.new_last_30_days}
                trend={td('users.trend.pastMonth')}
                accent={TONE.pine}
              />
              <PlatformKpi
                label={td('users.candidateShare')}
                value={`${Math.round(
                  ((platform.users.by_role?.candidate || 0) / (platform.users.total || 1)) * 100
                )}%`}
                trend={td('users.trend.ofTotal')}
                accent={TONE.faint}
              />
            </div>

            <div>
              <div className="text-[12.5px] font-semibold text-[var(--sy-muted)] mb-3">
                {td('users.distributionByRole')}
              </div>
              <div className="space-y-2">
                {Object.entries(platform.users.by_role)
                  .sort((a, b) => b[1] - a[1])
                  .map(([role, count]) => {
                    const pct = (count / (platform.users.total || 1)) * 100;
                    return (
                      <RoleBar key={role} role={role} label={roleLabel(role)} count={count} percentage={pct} />
                    );
                  })}
              </div>
            </div>
          </div>

          {/* ── C. Quality Signals Grid ── */}
          <div className={`${CARD} lg:col-span-12`} style={{ animationDelay: '410ms' }}>
            <SectionHeader>{td('sections.qualitySignals')}</SectionHeader>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <QualityBlock
                title={td('quality.missingValueFlags')}
                data={platform.quality.mv_flags}
                labelFor={(code) => qualitySignalLabel(td, code)}
                emptyLabel={td('quality.noSignal')}
                // Response-quality flags describe a candidate's answers: neutral
                // confidence scale, never red/green (tomato is for system errors).
                palette={{
                  MV_CLEAN: CONFIDENCE.high,
                  MV_CAUTION: CONFIDENCE.moderate,
                  MV_HIGH: CONFIDENCE.low,
                  MV_UNRESOLVED: QUALITY_UNSET,
                }}
              />
              <QualityBlock
                title={td('quality.responseQualityLevel')}
                data={platform.quality.rq_levels}
                emptyLabel={td('quality.noSignal')}
                palette={{
                  'RQ-0': CONFIDENCE.high,
                  'RQ-1': CONFIDENCE.moderate,
                  'RQ-2': CONFIDENCE.low,
                  'RQ-3': TONE.muted,
                  'RQ-4': QUALITY_UNSET,
                }}
              />
              <div className={`${WELL_PANEL} flex flex-col items-center justify-center`}>
                <div className="text-[12.5px] font-semibold text-[var(--sy-muted)] mb-2 text-center">
                  {td('quality.avgStandardError')}
                </div>
                <div className="text-[clamp(30px,3vw,42px)] font-semibold leading-none tracking-[-0.03em] text-[var(--sy-text)] tabular-nums">
                  {platform.quality.avg_standard_error ?? '—'}
                </div>
                <div className="text-xs text-[var(--sy-muted)] mt-2 text-center">
                  {td('quality.acrossDimensionScores', { count: Object.values(platform.quality.mv_flags).reduce((a, b) => a + b, 0) })}
                </div>
                {/* Measurement precision is a confidence tier: neutral scale */}
                <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--sy-well)] px-2.5 py-1 text-xs font-semibold text-[var(--sy-text)]">
                  <span
                    aria-hidden="true"
                    className="h-[7px] w-[7px] rounded-full"
                    style={{
                      background:
                        (platform.quality.avg_standard_error ?? 1) < 0.3
                          ? CONFIDENCE.high
                          : (platform.quality.avg_standard_error ?? 1) < 0.5
                          ? CONFIDENCE.moderate
                          : CONFIDENCE.low,
                    }}
                  />
                  {(platform.quality.avg_standard_error ?? 1) < 0.3
                    ? td('quality.precision.high')
                    : (platform.quality.avg_standard_error ?? 1) < 0.5
                    ? td('quality.precision.moderate')
                    : td('quality.precision.limited')}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Session Activity Chart ── */}
      <div className={`${CARD} lg:col-span-8`} style={{ animationDelay: '450ms' }}>
        <SectionHeader>{td('sections.sessionActivity')}</SectionHeader>
        {sessionChartData ? (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={sessionChartData}>
              <defs>
                <linearGradient id="colorSessions" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={TONE.pine} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={TONE.pine} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid {...chart.grid} />
              <XAxis dataKey="day" {...chart.axis} />
              <YAxis {...chart.axis} allowDecimals={false} width={32} />
              <Tooltip content={<DarkTooltip />} cursor={chart.tooltip.cursor} />
              <Area type="monotone" dataKey="sessions" {...chart.line(TONE.pine)} fill={chart.areaFill('colorSessions')} />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-[13px] text-[var(--sy-muted)] py-8 text-center">{td('empty.noSessionData')}</p>
        )}
      </div>

      {/* ── Domain Scores + Confidence Distribution ── */}
      <div className="contents">
        {/* Domain Scores */}
        <div className={`${CARD} lg:col-span-4`} style={{ animationDelay: '500ms' }}>
          <SectionHeader>{td('sections.domainPerformance')}</SectionHeader>
          {domainPerformance && domainPerformance.length > 0 ? (
            <div className="space-y-4">
              {domainPerformance.map((d) => (
                <div key={d.domain}>
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <span className="text-xs font-semibold text-[var(--sy-text)]">{d.domain}</span>
                    <span className="text-xs font-semibold text-[var(--sy-muted)] tabular-nums">{d.score}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--sy-well)] overflow-hidden">
                    <div
                      className="h-full w-full rounded-full transition-transform duration-1000 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
                      style={{ transform: `scaleX(${Math.max(0, Math.min(100, d.score)) / 100})`, transformOrigin: isRtl ? 'right' : 'left', background: d.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-[var(--sy-muted)] py-8 text-center">{td('empty.noScoredSessions')}</p>
          )}
        </div>

        {/* Confidence Distribution Donut */}
        <div className={`${CARD} lg:col-span-5`} style={{ animationDelay: '600ms' }}>
          <SectionHeader>{td('sections.confidenceDistribution')}</SectionHeader>
          {confidenceData ? (
            <div className="flex items-center gap-6">
              <div className="w-40 h-40 flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={confidenceData}
                      cx="50%" cy="50%"
                      dataKey="value"
                      {...chart.donut}
                    >
                      {confidenceData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<DarkTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 flex-1 min-w-0">
                {confidenceData.map((d) => (
                  <div key={d.name} className="flex items-center gap-3">
                    <span aria-hidden="true" className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} />
                    <span className="text-xs text-[var(--sy-text)] flex-1 truncate">{d.name}</span>
                    <span className="text-[13px] font-semibold text-[var(--sy-text)] tabular-nums">{d.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-[13px] text-[var(--sy-muted)] py-8 text-center">{td('empty.noConfidenceData')}</p>
          )}
        </div>
      </div>

      {/* ── QC Health + Quick Actions ── */}
      <div className="contents">
        {/* QC Health */}
        <div className={`${CARD} lg:col-span-3`} style={{ animationDelay: '700ms' }}>
          <SectionHeader>{td('sections.qcHealth')}</SectionHeader>
          {qcHealthData ? (
            <div>
              {qcHealthData.map((item) => (
                <div key={item.type} className="flex items-center justify-between gap-3 py-2.5 border-b border-[var(--sy-line)] last:border-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span aria-hidden="true" className="w-2 h-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                    <span className="text-[13px] text-[var(--sy-text)] truncate">{glossaryLabel(t, 'qcFlagType', item.type)}</span>
                  </div>
                  <span className="text-[13px] font-semibold text-[var(--sy-text)] tabular-nums">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-[var(--sy-muted)] py-4 text-center">{td('empty.noQcFlags')}</p>
          )}
        </div>

        {/* Quick Actions */}
        <div className={`${CARD} lg:col-span-4`} style={{ animationDelay: '800ms' }}>
          <SectionHeader>{td('sections.quickActions')}</SectionHeader>
          <div className="space-y-1">
            {[
              { label: td('actions.uploadItemBank.label'), desc: td('actions.uploadItemBank.desc'), path: '/admin/item-banks' },
              { label: td('actions.createForm.label'), desc: td('actions.createForm.desc'), path: '/admin/forms' },
              { label: td('actions.viewReports.label'), desc: td('actions.viewReports.desc'), path: '/reports' },
              { label: td('actions.scoring.label'), desc: td('actions.scoring.desc'), path: '/admin/scoring' },
            ].map((action) => (
              <a
                key={action.label}
                href={action.path}
                className="group/action flex min-h-11 items-center justify-between gap-3 rounded-[14px] px-3 py-2.5 transition-colors hover:bg-[var(--sy-well)]"
              >
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[var(--sy-text)]">{action.label}</p>
                  <p className="text-xs text-[var(--sy-muted)] mt-0.5">{action.desc}</p>
                </div>
                <span aria-hidden="true" className="shrink-0 text-[var(--sy-muted)] transition-transform group-hover/action:translate-x-1 rtl:-scale-x-100 rtl:group-hover/action:-translate-x-1">&rarr;</span>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* ── Recent Activity ── */}
      <div className={`${CARD} lg:col-span-12 xl:col-span-4`} style={{ animationDelay: '900ms' }}>
        <SectionHeader>{td('sections.recentActivity')}</SectionHeader>
        {recentActivity ? (
          <div className="space-y-0">
            {recentActivity.map((item, i) => (
              <div key={i} className="flex items-center gap-3 py-2.5 border-b border-[var(--sy-line)] last:border-0">
                <span aria-hidden="true" className="w-2 h-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-[var(--sy-text)] truncate">{item.text}</p>
                  <p className="text-xs text-[var(--sy-muted)] truncate">{item.detail}</p>
                </div>
                <span className="text-xs text-[var(--sy-muted)] flex-shrink-0 tabular-nums">{item.time}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-[var(--sy-muted)] py-4 text-center">{td('empty.noRecentActivity')}</p>
        )}
      </div>

      {/* ── Scoring Pipeline with Track (static config) ── */}
      <div className={`${CARD} lg:col-span-12 xl:col-span-8`} style={{ animationDelay: '1000ms' }}>
        <div className="flex min-h-10 flex-wrap items-center justify-between gap-3 mb-5">
          <h2 className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)]">{td('sections.scoringPipeline')}</h2>
          <span className="rounded-full bg-[var(--sy-well)] px-2.5 py-1 text-xs font-semibold text-[var(--sy-text)] tabular-nums">
            {pipelineStatus
              ? td('pipeline.completeProgress', {
                  completed: pipelineStatus.totals.completed,
                  total: pipelineStatus.totals.scoring_runs,
                })
              : td('pipeline.loadingShort')}
          </span>
        </div>

        <div className="overflow-x-auto -mx-1 px-1 pb-1">
          <div className="flex items-start justify-between gap-1 relative min-w-[680px]">
            <div aria-hidden="true" className="absolute top-[5px] inset-x-4 h-px bg-[var(--sy-line-2)]" />

            {(pipelineStatus?.stages || pipelineStages).map((stage, i) => {
              const isReal = Boolean(pipelineStatus?.stages);
              const statusColor =
                stage.status === 'active'
                  ? TONE.pine
                  : stage.status === 'partial'
                  ? TONE.butter
                  : stage.status === 'error'
                  ? TONE.tomato
                  : TONE.faint;
              return (
                <div key={i} className="relative flex flex-col items-center gap-2 z-10" style={{ minWidth: 68, flex: '1 1 0' }}>
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ background: statusColor, boxShadow: '0 0 0 3px var(--sy-bg)' }}
                  />
                  <span className="text-[11px] font-semibold text-[var(--sy-muted)] text-center leading-tight">{pipelineStageLabel(stage.name)}</span>
                  {isReal && (
                    <span
                      className="text-[13px] font-semibold tabular-nums"
                      style={{ color: stage.status === 'error' ? 'var(--sy-bad)' : 'var(--sy-text)' }}
                    >
                      {stage.count}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {pipelineStatus && (
          <div className="mt-4 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs border-t border-[var(--sy-line)]">
            <span className="text-[var(--sy-muted)]">
              <Trans
                i18nKey="pipeline.last24h"
                ns="dashboard"
                values={{ count: pipelineStatus.totals.runs_last_24h }}
                components={{ strong: <strong className="font-semibold text-[var(--sy-text)] tabular-nums" /> }}
              />
            </span>
            <span className="text-[var(--sy-muted)]">
              {td('pipeline.windowNote', { days: parseInt(pipelineStatus.window?.key || PIPELINE_WINDOW, 10) })}
              {' · '}
              <Trans
                i18nKey="pipeline.errorRate"
                ns="dashboard"
                values={{ rate: pipelineStatus.totals.error_rate_pct }}
                components={{ strong: <strong className="font-semibold tabular-nums" style={{ color: pipelineStatus.totals.error_rate_pct < 5 ? 'var(--sy-good)' : pipelineStatus.totals.error_rate_pct < 15 ? 'var(--sy-butter-ink)' : 'var(--sy-bad)' }} /> }}
              />
            </span>
          </div>
        )}
      </div>

      {/* ── Assessment Bank Overview ── */}
      <div className="contents">
        {itemMethodData && itemMethodData.length > 0 && (
          <div className={`${CARD} lg:col-span-6`} style={{ animationDelay: '1100ms' }}>
            <SectionHeader>{td('sections.itemMethodDistribution')}</SectionHeader>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={itemMethodData} layout="vertical" margin={isRtl ? { right: 20 } : { left: 20 }}>
                <XAxis type="number" {...chart.axis} allowDecimals={false} reversed={isRtl} />
                <YAxis dataKey="method" type="category" {...chart.axis} tick={isRtl ? { ...chart.axis.tick, direction: 'ltr' } : chart.axis.tick} width={90} orientation={isRtl ? 'right' : 'left'} />
                <Tooltip content={<DarkTooltip />} cursor={{ fill: 'var(--sy-well)' }} />
                <Bar dataKey="count" {...chart.bar(TONE.ink)} fillOpacity={0.82} barSize={12} background={chart.barTrack} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {governanceStateData && governanceStateData.length > 0 && (
          <div className={`${CARD} lg:col-span-6`} style={{ animationDelay: '1200ms' }}>
            <SectionHeader>{td('sections.bankGovernanceState')}</SectionHeader>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={governanceStateData} layout="vertical" margin={isRtl ? { right: 20 } : { left: 20 }}>
                <XAxis type="number" {...chart.axis} allowDecimals={false} reversed={isRtl} />
                <YAxis dataKey="state" type="category" {...chart.axis} tick={isRtl ? { ...chart.axis.tick, direction: 'ltr' } : chart.axis.tick} width={90} orientation={isRtl ? 'right' : 'left'} />
                <Tooltip content={<DarkTooltip />} cursor={{ fill: 'var(--sy-well)' }} />
                <Bar dataKey="count" {...chart.bar(TONE.pine)} barSize={12} background={chart.barTrack} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* ── Role-Fit Summary ── */}
      {blueprintSummary && blueprintSummary.length > 0 && (
        <div className={`${CARD} lg:col-span-4`} style={{ animationDelay: '1300ms' }}>
          <SectionHeader>{td('sections.activeAssessments')}</SectionHeader>
          <div>
            {blueprintSummary.map((bp) => (
              <div key={bp.status} className="flex items-center justify-between gap-3 py-2.5 border-b border-[var(--sy-line)] last:border-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span aria-hidden="true" className="w-2 h-2 shrink-0 rounded-full" style={{ backgroundColor: bp.color }} />
                  <span className="text-[13px] text-[var(--sy-text)] truncate">{bp.status}</span>
                </div>
                <span className="text-[13px] font-semibold text-[var(--sy-text)] tabular-nums">{bp.count}</span>
              </div>
            ))}
            <div className="pt-3 mt-1 border-t border-[var(--sy-line-2)]">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[var(--sy-muted)]">{td('assessments.total')}</span>
                <span className="text-[21px] font-semibold tracking-[-0.01em] text-[var(--sy-text)] tabular-nums">
                  {blueprintSummary.reduce((a, b) => a + b.count, 0)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── System Health Grid (real data from /pipeline-status) ── */}
      <div className={`${CARD} lg:col-span-8`} style={{ animationDelay: '1500ms' }}>
        <SectionHeader>{td('sections.systemHealth')}</SectionHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(pipelineStatus?.health || systemHealthItems).map((sys) => {
            const accentColor =
              sys.accent === 'green' || sys.status === 'ok'
                ? 'var(--sy-good)'
                : sys.accent === 'amber' || sys.status === 'warning'
                ? 'var(--sy-butter)'
                : sys.accent === 'red' || sys.status === 'error'
                ? 'var(--sy-bad)'
                : sys.accent === 'teal'
                ? TONE.pine
                : sys.color || TONE.faint;
            const isError = sys.accent === 'red' || sys.status === 'error';
            return (
              <div key={sys.name} className={`${WELL_PANEL} flex items-center gap-3`}>
                <div className="flex-1 min-w-0">
                  <p className="text-[13.5px] font-semibold text-[var(--sy-text)]">{healthItemName(td, sys.name)}</p>
                  <p className="text-xs text-[var(--sy-muted)]">{healthItemLabel(td, sys, pipelineStatus?.totals)}</p>
                </div>
                <span
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--sy-well)] px-2.5 py-1 text-xs font-semibold"
                  style={{ color: isError ? 'var(--sy-bad)' : 'var(--sy-text)' }}
                >
                  <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full" style={{ background: accentColor }} />
                  {healthItemStatus(td, sys.status)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Dimension Heatmap ── */}
      {dimensionHeatmap && dimensionHeatmap.length > 0 && (
        <div className={`${CARD} lg:col-span-8`} style={{ animationDelay: '1600ms' }}>
          <SectionHeader>{td('sections.dimensionHeatmap')}</SectionHeader>
          {/* Neutral pine shades for results (never red/green on a person) */}
          {[...new Set(dimensionHeatmap.map(d => d.domain))].map((domain) => (
            <div key={domain} className="mb-5 last:mb-0">
              <p className="text-[12.5px] font-semibold text-[var(--sy-muted)] mb-2">{domain}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2">
                {dimensionHeatmap.filter(d => d.domain === domain).map((dim) => (
                  <div
                    key={dim.id}
                    className="rounded-[14px] p-3 border border-[var(--sy-line)] cursor-default"
                    style={{ background: `color-mix(in srgb, var(--sy-pine) ${dim.score > 0 ? Math.round(((dim.score - 1) / 4) * 30) : 0}%, transparent)` }}
                  >
                    <p className="text-xs text-[var(--sy-text)] truncate">{dim.label}</p>
                    <p className="text-[19px] font-semibold tracking-[-0.015em] text-[var(--sy-text)] tabular-nums mt-0.5">{dim.score}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Assessment Completion Funnel ── */}
      {funnelData && (
        <div className={`${CARD} lg:col-span-4`} style={{ animationDelay: '1700ms' }}>
          <SectionHeader>{td('sections.completionFunnel')}</SectionHeader>
          <div className="space-y-3">
            {funnelData.map((step, i) => (
              <div key={step.stage} className="flex items-center gap-3">
                <span className="text-xs font-semibold text-[var(--sy-muted)] w-20 text-end">{step.stage}</span>
                <div className="flex-1 h-2 rounded-full bg-[var(--sy-well)] overflow-hidden">
                  <div
                    className="h-full w-full rounded-full transition-transform duration-1000 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
                    style={{
                      transform: `scaleX(${Math.max(0, Math.min(100, step.pct)) / 100})`,
                      transformOrigin: isRtl ? 'right' : 'left',
                      background: step.color,
                      transitionDelay: `${i * 150}ms`,
                    }}
                  />
                </div>
                <span className="text-xs font-semibold text-[var(--sy-text)] w-10 tabular-nums">{step.pct}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

// Glass pane card (DESIGN §9.3) that also reveals on scroll.
const CARD = 'glass-card p-[18px] sm:p-5 reveal-on-scroll';
