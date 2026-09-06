import { useState, useEffect } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api, { API_ROOT_URL } from '@/lib/http';
import { toast } from '@/store/toastStore';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar,
} from 'recharts';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import { ScrollReveal, StaggerGroup, StaggerItem, ScrollProgress } from '@/components/common/ScrollReveal';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import { formatRelativeTime } from '@/utils/formatRelativeTime';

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

/* Map raw pipeline stage names from the API to dashboard-namespace i18n keys. */
const PIPELINE_STAGE_I18N_KEYS = {
  'Response': 'pipeline.stage.response',
  'Item Scoring': 'pipeline.stage.itemScoring',
  'Aggregation': 'pipeline.stage.aggregation',
  'Standardization': 'pipeline.stage.standardization',
  'QC': 'pipeline.stage.qc',
  'Governance': 'pipeline.stage.governance',
  'Domain 6': 'pipeline.stage.domain6',
  'Role-Fit': 'pipeline.stage.roleFit',
  'Reporting': 'pipeline.stage.reporting',
  'Scoring Complete': 'pipeline.stage.scoringComplete',
};

/* ── Stat card accent colors (gold palette) ── */
const STAT_ACCENTS = [
  { color1: '#2DB4A5', color2: '#4DD4C5' },   // gold primary
  { color1: '#4DD4C5', color2: '#1A968A' },   // gold secondary
  { color1: '#1A968A', color2: '#0F6B65' },   // gold tertiary
  { color1: '#2DB4A5', color2: '#1A968A' },   // gold quaternary
];

const CONFIDENCE_COLORS = {
  HIGH: '#34d399',
  MODERATE: '#fbbf24',
  LOW: '#fb923c',
  UNACCEPTABLE: '#fb7185',
};

const QC_TYPE_COLORS = {
  straightlining: '#2DB4A5',
  latency: '#fb7185',
  missingness: '#4DD4C5',
  fatigue: '#fb923c',
  inconsistency: '#1A968A',
};

const DOMAIN_COLORS = { D1: '#2DB4A5', D2: '#4DD4C5', D3: '#1A968A', D4: '#0F6B65', D5: '#4DD4C5' };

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

// snake_case API value → camelCase glossary suffix for useCase.*
const USE_CASE_I18N_KEYS = {
  developmental: 'developmental',
  hiring_support_validated_blueprint: 'hiringSupportValidatedBlueprint',
  selection_support: 'selectionSupport',
  coaching: 'coaching',
};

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
    if (target === 0) {
      const id = requestAnimationFrame(() => setCount(0));
      return () => cancelAnimationFrame(id);
    }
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
    <div
      style={{
        background: 'var(--surface-raised, var(--nr-bg))',
        border: '1px solid var(--divider)',
        borderRadius: 12,
        padding: '12px 16px',
        boxShadow: 'var(--nr-raised)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
      }}
    >
      <p className="text-xs mb-1" style={{ color: 'var(--text-faint)' }}>{label}</p>
      {payload.map((p, i) => (
        <p
          key={i}
          className="text-sm font-bold"
          style={{ color: p.color || 'var(--primary)', fontFamily: 'var(--font-mono)' }}
        >
          {p.value}
        </p>
      ))}
    </div>
  );
}

/* ── Section Header ── */
function SectionHeader({ children }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <div className="w-1 h-5 rounded-full bg-gradient-to-b from-[#2DB4A5] to-transparent" />
      <h2 className="text-sm text-[#2DB4A5] uppercase tracking-[0.2em] font-medium">{children}</h2>
      <div className="flex-1 h-px bg-gradient-to-r from-white/[0.06] to-transparent" />
    </div>
  );
}

/* ── Platform Intelligence helper components ───────────────────── */

function PlatformKpi({ label, value, trend, accent }) {
  return (
    <div
      style={{
        background: 'var(--nr-bg)',
        borderRadius: 'var(--radius)',
        boxShadow: 'var(--nr-raised)',
        padding: 18,
        borderTop: `3px solid ${accent}`,
      }}
    >
      <div
        className="text-[9.5px] font-mono uppercase tracking-widest"
        style={{ color: 'var(--text-faint)', letterSpacing: '0.16em' }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: 30,
          fontWeight: 700,
          lineHeight: 1,
          marginTop: 8,
          color: 'var(--text-primary)',
          fontFamily: 'var(--font-mono)',
        }}
      >
        {value}
      </div>
      <div className="text-[10px] text-[var(--text-mute2)] mt-2">{trend}</div>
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
      <div
        style={{
          background: 'var(--nr-bg)',
          borderRadius: 'var(--radius)',
          boxShadow: 'var(--nr-pressed)',
          padding: 18,
          minHeight: 200,
          display: 'grid',
          placeItems: 'center',
          color: 'var(--text-mute2)',
          fontSize: 12,
        }}
      >
        {emptyLabel}
      </div>
    );
  }
  return (
    <div
      style={{
        background: 'var(--nr-bg)',
        borderRadius: 'var(--radius)',
        boxShadow: 'var(--nr-pressed)',
        padding: 18,
      }}
    >
      <div
        className="text-[10px] font-mono uppercase tracking-widest mb-3"
        style={{ color: 'var(--text-muted)', letterSpacing: '0.16em' }}
      >
        {title}
      </div>
      <div className="flex items-center gap-4">
        <ResponsiveContainer width="50%" height={140}>
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              innerRadius={38}
              outerRadius={60}
              paddingAngle={2}
            >
              {chartData.map((e, i) => (
                <Cell key={i} fill={e.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="flex-1 space-y-2">
          {chartData.map((e, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 2,
                  background: e.color,
                  flexShrink: 0,
                }}
              />
              <span className="flex-1 text-[var(--text-secondary)] capitalize truncate">{e.name}</span>
              <span
                className="font-mono font-semibold text-[var(--text-primary)]"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {e.value}
              </span>
              <span className="text-[var(--text-mute2)] text-[10px] font-mono">
                {Math.round((e.value / total) * 100)}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function RoleBar({ role, label, count, percentage }) {
  const colors = {
    admin: '#2DB4A5',
    analytics: '#4DD4C5',
    manager: '#1A968A',
    governance: '#D29333',
    assessor: '#7AE1D7',
    candidate: 'var(--text-faint)',
  };
  const color = colors[role] || 'var(--text-faint)';
  return (
    <div className="flex items-center gap-3">
      <div className="w-24 text-xs text-[var(--text-secondary)] font-medium capitalize">{label || role}</div>
      <div
        style={{
          flex: 1,
          height: 10,
          background: 'var(--nr-bg)',
          boxShadow: 'var(--nr-pressed-sm)',
          borderRadius: 999,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: '1px auto 1px 1px',
            width: `${Math.max(2, percentage)}%`,
            background: `linear-gradient(90deg, ${color}aa, ${color})`,
            borderRadius: 999,
            boxShadow: `0 0 8px ${color}66`,
          }}
        />
      </div>
      <div
        className="w-12 text-right font-mono font-semibold text-xs text-[var(--text-primary)]"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {count}
      </div>
      <div className="w-10 text-right text-[10px] text-[var(--text-mute2)] font-mono">
        {percentage.toFixed(0)}%
      </div>
    </div>
  );
}

function QualityBlock({ title, data, palette, emptyLabel = 'No signal' }) {
  const entries = Object.entries(data || {}).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, e) => s + e[1], 0);
  return (
    <div
      style={{
        background: 'var(--nr-bg)',
        borderRadius: 'var(--radius)',
        boxShadow: 'var(--nr-pressed)',
        padding: 18,
      }}
    >
      <div
        className="text-[10px] font-mono uppercase tracking-widest mb-3"
        style={{ color: 'var(--text-muted)', letterSpacing: '0.16em' }}
      >
        {title}
      </div>
      {total === 0 ? (
        <div className="text-xs text-[var(--text-mute2)] py-4">{emptyLabel}</div>
      ) : (
        <div className="space-y-3">
          {entries.map(([key, value]) => {
            const pct = (value / total) * 100;
            const color = palette[key] || 'var(--text-faint)';
            return (
              <div key={key}>
                <div className="flex items-center justify-between mb-1 text-xs">
                  <span className="font-mono text-[var(--text-secondary)]">{key}</span>
                  <span
                    className="font-mono font-semibold text-[var(--text-primary)]"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {value}
                  </span>
                </div>
                <div
                  style={{
                    height: 6,
                    background: 'var(--nr-bg)',
                    boxShadow: 'var(--nr-pressed-sm)',
                    borderRadius: 999,
                    overflow: 'hidden',
                    position: 'relative',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      inset: '1px auto 1px 1px',
                      width: `${Math.max(2, pct)}%`,
                      background: `linear-gradient(90deg, ${color}aa, ${color})`,
                      borderRadius: 999,
                      boxShadow: `0 0 6px ${color}55`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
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
  const { t: td } = useTranslation('dashboard');
  const { user } = useAuth();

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
  const useCaseLabel = (raw) => {
    const i18nKey = USE_CASE_I18N_KEYS[raw];
    if (!i18nKey) return String(raw || '').replace(/_/g, ' ');
    const tr = t(`useCase.${i18nKey}`);
    return tr === `useCase.${i18nKey}` ? raw : tr;
  };
  const confidenceLabel = (raw) => {
    const tr = t(`confidence.${String(raw || '').toLowerCase()}`);
    return tr.startsWith('confidence.') ? raw : tr;
  };
  const roleLabel = (raw) => {
    const tr = t(`role.name.${String(raw || '').toLowerCase()}`);
    return tr.startsWith('role.name.') ? raw : tr;
  };
  const pipelineStageLabel = (raw) => {
    const i18nKey = PIPELINE_STAGE_I18N_KEYS[raw];
    if (!i18nKey) return raw;
    const tr = td(i18nKey);
    return tr === i18nKey ? raw : tr;
  };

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
        api.get('/item-banks').then(r => setItemBank(r.data)),
        api.get('/sessions/admin/all').then(r => setAllSessions(r.data)),
        api.get('/analytics/dimensions/distributions').then(r => setDimDistributions(r.data)),
        api.get('/analytics/items/stats').then(r => setItemStats(r.data)),
        api.get('/blueprints').then(r => setBlueprints(r.data)),
        api.get('/analytics/platform-intelligence').then(r => setPlatform(r.data)),
        api.get('/analytics/pipeline-status').then(r => setPipelineStatus(r.data)),
        // health has its own meaningful state, so it handles its own failure
        fetch(`${API_ROOT_URL}/health`)
          .then(r => setSystemHealth(r.ok ? 'ok' : 'error'))
          .catch(() => setSystemHealth('error')),
      ];

      const results = await Promise.allSettled(promises);
      const failed = results.filter(r => r.status === 'rejected').length;
      if (failed > 0) {
        toast.error(t('dashboard.partialLoadError', {
          ns: 'dashboard',
          defaultValue: `${failed} dashboard panel${failed > 1 ? 's' : ''} failed to load.`,
        }));
      }
      setLoading(false);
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
        domain: domainLabel(domain),
        score: normalized,
        color: DOMAIN_COLORS[domain] || '#2DB4A5',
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
      color: CONFIDENCE_COLORS[name] || '#2DB4A5',
    }));
  })();

  // QC Health from overview
  const qcHealthData = (() => {
    if (!qc?.by_type || Object.keys(qc.by_type).length === 0) return null;
    return Object.entries(qc.by_type).map(([type, count]) => ({
      type,
      count,
      color: QC_TYPE_COLORS[type.toLowerCase()] || '#2DB4A5',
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
    const statusColors = { approved: '#2DB4A5', validated: '#4DD4C5', under_review: '#1A968A', draft: '#0F6B65' };
    blueprints.forEach(bp => {
      const raw = bp.approval_status || bp.status || 'unknown';
      statusMap[raw] = (statusMap[raw] || 0) + 1;
    });
    return Object.entries(statusMap).map(([raw, count]) => ({
      status: blueprintStatusLabel(raw),
      count,
      color: statusColors[raw.toLowerCase()] || '#2DB4A5',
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

  // Completion funnel — cumulative counts across the real session lifecycle.
  // Real SessionStatus values: not_started, in_progress, paused, completed.
  // "Scored" is not a session status — derive it from /analytics/pipeline-status
  // (Scoring Complete stage). "Started" means the candidate began answering, so
  // in_progress + paused + completed all count toward Started.
  const funnelData = (() => {
    if (!allSessions || !Array.isArray(allSessions) || allSessions.length === 0) return null;
    const total = allSessions.length;
    const statusOf = s => (s.status || '').toLowerCase();
    const started = allSessions.filter(s =>
      ['in_progress', 'paused', 'completed'].includes(statusOf(s))
    ).length;
    const completed = allSessions.filter(s => statusOf(s) === 'completed').length;
    const scoredStage = pipelineStatus?.stages?.find(st => st.name === 'Scoring Complete');
    const scored = scoredStage ? (scoredStage.count || 0) : 0;

    const colors = ['#2DB4A5', '#4DD4C5', '#1A968A', '#0F6B65'];
    return [
      { stage: td('funnel.created'), pct: 100, color: colors[0] },
      { stage: td('funnel.started'), pct: total > 0 ? Math.round((started / total) * 100) : 0, color: colors[1] },
      { stage: td('funnel.completed'), pct: total > 0 ? Math.round((completed / total) * 100) : 0, color: colors[2] },
      { stage: td('funnel.scored'), pct: total > 0 ? Math.round((scored / total) * 100) : 0, color: colors[3] },
    ];
  })();

  // Recent activity from sessions
  const recentActivity = (() => {
    if (!allSessions || !Array.isArray(allSessions) || allSessions.length === 0) return null;
    const statusColors = { completed: '#2DB4A5', started: '#4DD4C5', scored: '#1A968A', created: '#0F6B65' };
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
        color: statusColors[(s.status || '').toLowerCase()] || '#2DB4A5',
      }));
  })();

  // System health
  const systemHealthItems = [
    {
      name: td('health.apiServer'),
      status: systemHealth === 'ok' ? td('health.connected') : systemHealth === 'error' ? td('health.error') : td('health.checking'),
      color: systemHealth === 'ok' ? '#34d399' : systemHealth === 'error' ? '#fb7185' : '#2DB4A5',
    },
    { name: td('health.auditSystem'), status: td('health.active'), color: '#34d399', note: td('health.sev1Protected') },
    { name: td('health.governance'), status: td('health.v1Active'), color: '#2DB4A5' },
    { name: td('health.apiVersion'), status: '0.1.0', color: '#4DD4C5' },
  ];

  return (
    <div className="space-y-6">
      <ScrollProgress color="#2DB4A5" height={2} />

      {/* ── Hero Header with Ambient Glow ── */}
      <div className="relative mb-8 reveal-on-scroll" style={{ animationDelay: '0ms' }}>
        <div className="absolute -top-20 -left-20 w-64 h-64 bg-[#2DB4A5]/[0.07] rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute -top-10 right-20 w-48 h-48 bg-[#1A968A]/[0.05] rounded-full blur-[80px] pointer-events-none" />

        <div className="relative flex items-end justify-between">
          <div>
            <p className="text-xs text-[var(--text-faint)] uppercase tracking-[0.3em] mb-2">{td('hero.eyebrow')}</p>
            <h1 className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">
              <Trans
                i18nKey="hero.welcome"
                ns="dashboard"
                values={{ name: user?.full_name || '' }}
                components={{ span: <span className="text-[#2DB4A5]" /> }}
              />
            </h1>
            <p className="text-sm text-[var(--text-faint)] mt-2">{td('hero.subtitle')}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border ${systemHealth === 'ok' ? 'bg-emerald-400/10 border-emerald-400/20' : systemHealth === 'error' ? 'bg-rose-400/10 border-rose-400/20' : 'bg-[#2DB4A5]/10 border-[#2DB4A5]/20'}`}>
              <span className={`w-2 h-2 rounded-full animate-glow-pulse ${systemHealth === 'ok' ? 'bg-emerald-400' : systemHealth === 'error' ? 'bg-rose-400' : 'bg-[#2DB4A5]'}`} style={{color: systemHealth === 'ok' ? '#34d399' : systemHealth === 'error' ? '#fb7185' : '#2DB4A5'}} />
              <span className={`text-sm font-medium ${systemHealth === 'ok' ? 'text-emerald-400' : systemHealth === 'error' ? 'text-rose-400' : 'text-[#2DB4A5]'}`}>
                {systemHealth === 'ok' ? td('system.operational') : systemHealth === 'error' ? td('system.issue') : td('system.checking')}
              </span>
            </div>
            <span className="text-xs text-[var(--text-mute2)] font-mono">v0.1.0</span>
          </div>
        </div>
      </div>

      {loading && <LoadingSpinner text={td('loading')} />}

      {/* ── Stat Cards with Left Accent ── */}
      <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" gap={0.09}>
        {stats.map((stat, i) => {
          const accent = STAT_ACCENTS[i];
          return (
            <StaggerItem
              key={stat.label}
              className="stat-tile bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-6 group cursor-default relative hover:border-[#2DB4A5]/30 hover:bg-[var(--surface-base)]/90"
            >
              <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r-full"
                   style={{background: `linear-gradient(180deg, ${accent.color1}, transparent)`}} />
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-[var(--text-faint)] uppercase tracking-[0.2em] font-medium">{stat.label}</p>
                  <p className="text-4xl font-bold mt-3 text-[var(--text-primary)]">
                    {stat.isPercent ? <span style={{ fontFamily: 'var(--font-mono)' }}>{stat.value}</span> : <AnimatedCounter target={typeof stat.value === 'number' ? stat.value : 0} />}
                  </p>
                  <p className="text-sm text-[var(--text-faint)] mt-2">{stat.subtitle}</p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-transparent flex items-center justify-center text-[#2DB4A5]/40 group-hover:text-[#2DB4A5]/70 transition-colors">
                  {stat.icon}
                </div>
              </div>
            </StaggerItem>
          );
        })}
      </StaggerGroup>

      {/* ══════════════════════════════════════════════════════════════════
           PLATFORM INTELLIGENCE ANALYTICS (new sections)
           ══════════════════════════════════════════════════════════════════ */}
      {platform && (
        <>
          {/* ── A. Report Intelligence ── */}
          <div className="glass-card p-6 reveal-on-scroll" style={{ animationDelay: '350ms' }}>
            <SectionHeader>{td('sections.reportIntelligence')}</SectionHeader>
            <div className="grid grid-cols-4 gap-4 mb-6">
              <PlatformKpi
                label={td('reports.totalReports')}
                value={platform.reports.total}
                trend={td('reports.trend.last7d', { count: platform.reports.last_7_days })}
                accent="#2DB4A5"
              />
              <PlatformKpi
                label={td('reports.avgComposite')}
                value={platform.reports.avg_composite ?? '—'}
                trend={td('reports.trend.acrossDimensions')}
                accent="#4DD4C5"
              />
              <PlatformKpi
                label={td('reports.autoReleaseRate')}
                value={`${platform.reports.auto_release_rate}%`}
                trend={td('reports.trend.autoReleased', { count: platform.reports.auto_release_count })}
                accent="#1A968A"
              />
              <PlatformKpi
                label={td('reports.awaitingReview')}
                value={platform.reports.by_release?.restricted_pending_review ?? 0}
                trend={td('reports.trend.heldForReview')}
                accent="#D29333"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <DistributionDonut
                title={td('reports.validityDistribution')}
                data={platform.reports.by_validity}
                palette={['#2DA87B', '#D29333', '#C94D49', 'var(--text-faint)']}
                emptyLabel={td('empty.noData')}
              />
              <DistributionDonut
                title={td('reports.releaseDecision')}
                data={platform.reports.by_release}
                palette={['#2DB4A5', '#D29333', '#C94D49', '#1A968A']}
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
          <div className="glass-card p-6 reveal-on-scroll" style={{ animationDelay: '380ms' }}>
            <SectionHeader>{td('sections.userCohort')}</SectionHeader>
            <div className="grid grid-cols-4 gap-4 mb-6">
              <PlatformKpi
                label={td('users.totalUsers')}
                value={platform.users.total}
                trend={td('users.trend.roles', { count: Object.keys(platform.users.by_role).length })}
                accent="#2DB4A5"
              />
              <PlatformKpi
                label={td('users.new7d')}
                value={platform.users.new_last_7_days}
                trend={td('users.trend.pastWeek')}
                accent="#4DD4C5"
              />
              <PlatformKpi
                label={td('users.new30d')}
                value={platform.users.new_last_30_days}
                trend={td('users.trend.pastMonth')}
                accent="#1A968A"
              />
              <PlatformKpi
                label={td('users.candidateShare')}
                value={`${Math.round(
                  ((platform.users.by_role?.candidate || 0) / (platform.users.total || 1)) * 100
                )}%`}
                trend={td('users.trend.ofTotal')}
                accent="#2DA87B"
              />
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-faint)] mb-3">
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
          <div className="glass-card p-6 reveal-on-scroll" style={{ animationDelay: '410ms' }}>
            <SectionHeader>{td('sections.qualitySignals')}</SectionHeader>

            <div className="grid grid-cols-3 gap-4">
              <QualityBlock
                title={td('quality.missingValueFlags')}
                data={platform.quality.mv_flags}
                emptyLabel={td('quality.noSignal')}
                palette={{
                  MV_CLEAN: '#2DA87B',
                  MV_CAUTION: '#D29333',
                  MV_HIGH: '#C94D49',
                  MV_UNRESOLVED: 'var(--text-faint)',
                }}
              />
              <QualityBlock
                title={td('quality.responseQualityLevel')}
                data={platform.quality.rq_levels}
                emptyLabel={td('quality.noSignal')}
                palette={{
                  'RQ-0': '#2DA87B',
                  'RQ-1': '#4DD4C5',
                  'RQ-2': '#D29333',
                  'RQ-3': '#C94D49',
                  'RQ-4': 'var(--text-faint)',
                }}
              />
              <div
                style={{
                  background: 'var(--nr-bg)',
                  borderRadius: 'var(--radius)',
                  boxShadow: 'var(--nr-pressed)',
                  padding: 20,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
              >
                <div
                  className="text-[10px] font-mono uppercase tracking-widest mb-2"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {td('quality.avgStandardError')}
                </div>
                <div
                  style={{
                    fontSize: 48,
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    fontFamily: 'var(--font-mono)',
                    lineHeight: 1,
                  }}
                >
                  {platform.quality.avg_standard_error ?? '—'}
                </div>
                <div className="text-xs text-[var(--text-faint)] mt-2 text-center">
                  {td('quality.acrossDimensionScores', { count: Object.values(platform.quality.mv_flags).reduce((a, b) => a + b, 0) })}
                </div>
                <div
                  className="mt-4 text-[9px] font-mono uppercase tracking-wider"
                  style={{
                    color:
                      (platform.quality.avg_standard_error ?? 1) < 0.3
                        ? '#2DA87B'
                        : (platform.quality.avg_standard_error ?? 1) < 0.5
                        ? '#D29333'
                        : '#C94D49',
                  }}
                >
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
      <div className="glass-card chart-container p-6 reveal-on-scroll" style={{ animationDelay: '450ms' }}>
        <SectionHeader>{td('sections.sessionActivity')}</SectionHeader>
        {sessionChartData ? (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={sessionChartData}>
              <defs>
                <linearGradient id="colorSessions" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2DB4A5" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#2DB4A5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="day" tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<DarkTooltip />} />
              <Area type="monotone" dataKey="sessions" stroke="#2DB4A5" strokeWidth={2} fill="url(#colorSessions)" />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <p className="text-sm text-[var(--text-faint)] py-8 text-center">{td('empty.noSessionData')}</p>
        )}
      </div>

      {/* ── Domain Scores + Confidence Distribution ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Domain Scores */}
        <div className="glass-card chart-container p-6 reveal-on-scroll" style={{ animationDelay: '500ms' }}>
          <SectionHeader>{td('sections.domainPerformance')}</SectionHeader>
          {domainPerformance && domainPerformance.length > 0 ? (
            <div className="space-y-5">
              {domainPerformance.map((d) => (
                <div key={d.domain} className="group">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs text-[var(--text-muted)] group-hover:text-[var(--text-secondary)] transition-colors">{d.domain}</span>
                    <span className="text-xs font-mono text-[var(--text-faint)] group-hover:text-[var(--text-muted)] transition-colors">{d.score}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-transparent overflow-hidden">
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
            <p className="text-sm text-[var(--text-faint)] py-8 text-center">{td('empty.noScoredSessions')}</p>
          )}
        </div>

        {/* Confidence Distribution Donut */}
        <div className="glass-card chart-container p-6 reveal-on-scroll" style={{ animationDelay: '600ms' }}>
          <SectionHeader>{td('sections.confidenceDistribution')}</SectionHeader>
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
                    <span className="text-xs text-[var(--text-muted)] flex-1">{d.name}</span>
                    <span className="text-sm font-bold text-[var(--text-secondary)] font-mono">{d.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-[var(--text-faint)] py-8 text-center">{td('empty.noConfidenceData')}</p>
          )}
        </div>
      </div>

      {/* ── QC Health + Quick Actions ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* QC Health */}
        <div className="glass-card p-6 reveal-on-scroll" style={{ animationDelay: '700ms' }}>
          <SectionHeader>{td('sections.qcHealth')}</SectionHeader>
          {qcHealthData ? (
            <div className="space-y-3">
              {qcHealthData.map((item) => (
                <div key={item.type} className="flex items-center justify-between py-2 border-b border-[var(--divider)] last:border-0">
                  <div className="flex items-center gap-3">
                    <span className="w-2 h-2 rounded-full animate-glow-pulse" style={{ backgroundColor: item.color, color: item.color }} />
                    <span className="text-sm text-[var(--text-muted)]">{item.type}</span>
                  </div>
                  <span className="text-sm font-bold font-mono" style={{ color: item.color }}>
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[var(--text-faint)] py-4 text-center">{td('empty.noQcFlags')}</p>
          )}
        </div>

        {/* Quick Actions */}
        <div className="glass-card p-6 reveal-on-scroll" style={{ animationDelay: '800ms' }}>
          <SectionHeader>{td('sections.quickActions')}</SectionHeader>
          <div className="space-y-2">
            {[
              { label: td('actions.uploadItemBank.label'), desc: td('actions.uploadItemBank.desc'), path: '/admin/item-banks' },
              { label: td('actions.createForm.label'), desc: td('actions.createForm.desc'), path: '/admin/forms' },
              { label: td('actions.viewReports.label'), desc: td('actions.viewReports.desc'), path: '/reports' },
              { label: td('actions.scoring.label'), desc: td('actions.scoring.desc'), path: '/admin/scoring' },
            ].map((action) => (
              <a
                key={action.label}
                href={action.path}
                className="group/action flex items-center justify-between p-3 rounded-xl border border-[var(--divider)] bg-transparent hover:bg-transparent hover:border-[#2DB4A5]/30 hover:shadow-[0_4px_20px_rgba(45,180,165,0.18)] transition-all duration-300"
              >
                <div>
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover/action:text-[#2DB4A5] transition-colors">{action.label}</p>
                  <p className="text-xs text-[var(--text-faint)] mt-0.5">{action.desc}</p>
                </div>
                <span className="text-[var(--text-mute2)] group-hover/action:text-[#2DB4A5] group-hover/action:translate-x-1 transition-all duration-300">&rarr;</span>
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* ── Recent Activity ── */}
      <div className="glass-card p-6 reveal-on-scroll" style={{ animationDelay: '900ms' }}>
        <SectionHeader>{td('sections.recentActivity')}</SectionHeader>
        {recentActivity ? (
          <div className="space-y-0">
            {recentActivity.map((item, i) => (
              <div key={i} className="flex items-center gap-4 py-3 border-b border-[var(--divider)] last:border-0">
                <span className="relative flex-shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full block animate-glow-pulse" style={{ backgroundColor: item.color, color: item.color }} />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[var(--text-secondary)] truncate">{item.text}</p>
                  <p className="text-xs text-[var(--text-faint)]">{item.detail}</p>
                </div>
                <span className="text-xs text-[var(--text-mute2)] flex-shrink-0 font-mono">{item.time}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--text-faint)] py-4 text-center">{td('empty.noRecentActivity')}</p>
        )}
      </div>

      {/* ── Scoring Pipeline with Track (static config) ── */}
      <div className="glass-card p-6 reveal-on-scroll" style={{ animationDelay: '1000ms' }}>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-1 h-5 rounded-full bg-gradient-to-b from-[#2DB4A5] to-transparent" />
          <h2 className="text-sm text-[#2DB4A5] uppercase tracking-[0.2em]">{td('sections.scoringPipeline')}</h2>
          <div className="flex-1 h-px bg-gradient-to-r from-white/[0.06] to-transparent" />
          <span className="text-xs text-[#2DB4A5] font-mono">
            {pipelineStatus
              ? td('pipeline.completeProgress', {
                  completed: pipelineStatus.totals.completed,
                  total: pipelineStatus.totals.scoring_runs,
                })
              : td('pipeline.loadingShort')}
          </span>
        </div>

        <div className="flex items-start justify-between relative">
          <div className="absolute top-[6px] left-4 right-4 h-px bg-gradient-to-r from-[#2DB4A5]/20 via-[#1A968A]/20 to-[#2DB4A5]/20" />

          {(pipelineStatus?.stages || pipelineStages).map((stage, i) => {
            const isReal = Boolean(pipelineStatus?.stages);
            const statusColor =
              stage.status === 'active'
                ? '#2DB4A5'
                : stage.status === 'partial'
                ? '#F5B544'
                : stage.status === 'error'
                ? '#C94D49'
                : '#637486';
            return (
              <div key={i} className="relative flex flex-col items-center gap-2 z-10" style={{ minWidth: 70 }}>
                <div
                  className="w-3 h-3 rounded-full"
                  style={{
                    background: statusColor,
                    boxShadow: `0 0 8px ${statusColor}80`,
                  }}
                />
                <span className="text-[10px] text-[var(--text-faint)] text-center leading-tight">{pipelineStageLabel(stage.name)}</span>
                {isReal && (
                  <span
                    className="text-[13px] font-bold font-mono"
                    style={{ color: statusColor, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {stage.count}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {pipelineStatus && (
          <div
            className="mt-4 pt-4 flex items-center justify-between text-[11px]"
            style={{ borderTop: '1px solid var(--divider)' }}
          >
            <span style={{ color: 'var(--text-faint)' }}>
              <Trans
                i18nKey="pipeline.last24h"
                ns="dashboard"
                values={{ count: pipelineStatus.totals.runs_last_24h }}
                components={{ strong: <strong style={{ color: 'var(--text-primary)' }} /> }}
              />
            </span>
            <span style={{ color: 'var(--text-faint)' }}>
              <Trans
                i18nKey="pipeline.errorRate"
                ns="dashboard"
                values={{ rate: pipelineStatus.totals.error_rate_pct }}
                components={{ strong: <strong style={{ color: pipelineStatus.totals.error_rate_pct < 5 ? '#2DA87B' : pipelineStatus.totals.error_rate_pct < 15 ? '#D29333' : '#C94D49' }} /> }}
              />
            </span>
          </div>
        )}
      </div>

      {/* ── Assessment Bank Overview ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {itemMethodData && itemMethodData.length > 0 && (
          <div className="glass-card chart-container p-6 reveal-on-scroll" style={{ animationDelay: '1100ms' }}>
            <SectionHeader>{td('sections.itemMethodDistribution')}</SectionHeader>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={itemMethodData} layout="vertical" margin={{ left: 20 }}>
                <defs>
                  <linearGradient id="barGradientCyan" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#2DB4A5" stopOpacity={0.8} />
                    <stop offset="100%" stopColor="#4DD4C5" stopOpacity={0.9} />
                  </linearGradient>
                </defs>
                <XAxis type="number" tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis dataKey="method" type="category" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={90} />
                <Tooltip content={<DarkTooltip />} />
                <Bar dataKey="count" fill="url(#barGradientCyan)" radius={[0, 6, 6, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {governanceStateData && governanceStateData.length > 0 && (
          <div className="glass-card chart-container p-6 reveal-on-scroll" style={{ animationDelay: '1200ms' }}>
            <SectionHeader>{td('sections.bankGovernanceState')}</SectionHeader>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={governanceStateData} layout="vertical" margin={{ left: 20 }}>
                <defs>
                  <linearGradient id="barGradientViolet" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#1A968A" stopOpacity={0.8} />
                    <stop offset="100%" stopColor="#2DB4A5" stopOpacity={0.9} />
                  </linearGradient>
                </defs>
                <XAxis type="number" tick={{ fill: 'var(--text-faint)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis dataKey="state" type="category" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} width={90} />
                <Tooltip content={<DarkTooltip />} />
                <Bar dataKey="count" fill="url(#barGradientViolet)" radius={[0, 6, 6, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* ── Role-Fit Summary ── */}
      {blueprintSummary && blueprintSummary.length > 0 && (
        <div className="glass-card p-6 reveal-on-scroll hover-float" style={{ animationDelay: '1300ms' }}>
          <SectionHeader>{td('sections.activeAssessments')}</SectionHeader>
          <div className="space-y-3">
            {blueprintSummary.map((bp) => (
              <div key={bp.status} className="flex items-center justify-between py-2 border-b border-[var(--divider)] last:border-0">
                <div className="flex items-center gap-3">
                  <span className="w-2 h-2 rounded-full animate-glow-pulse" style={{ backgroundColor: bp.color, color: bp.color }} />
                  <span className="text-sm text-[var(--text-muted)]">{bp.status}</span>
                </div>
                <span className="text-sm font-bold font-mono" style={{ color: bp.color }}>{bp.count}</span>
              </div>
            ))}
            <div className="pt-2 border-t border-[var(--divider)]">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[var(--text-faint)]">{td('assessments.total')}</span>
                <span className="text-lg font-bold font-mono text-[#2DB4A5]">
                  {blueprintSummary.reduce((a, b) => a + b.count, 0)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── System Health Grid (real data from /pipeline-status) ── */}
      <div className="reveal-on-scroll" style={{ animationDelay: '1500ms' }}>
        <SectionHeader>{td('sections.systemHealth')}</SectionHeader>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {(pipelineStatus?.health || systemHealthItems).map((sys) => {
            const accentColor =
              sys.accent === 'green' || sys.status === 'ok'
                ? '#2DA87B'
                : sys.accent === 'amber' || sys.status === 'warning'
                ? '#D29333'
                : sys.accent === 'red' || sys.status === 'error'
                ? '#C94D49'
                : sys.accent === 'teal'
                ? '#2DB4A5'
                : sys.color || '#637486';
            return (
              <div key={sys.name} className="glass-card p-4 flex items-center gap-3">
                <div
                  className="w-2.5 h-2.5 rounded-full animate-glow-pulse"
                  style={{ color: accentColor, backgroundColor: accentColor }}
                />
                <div className="flex-1">
                  <p className="text-sm font-medium text-[var(--text-primary)]">{sys.name}</p>
                  <p className="text-xs text-[var(--text-faint)]">{sys.label || sys.note || sys.status}</p>
                </div>
                <span
                  className="text-xs font-mono uppercase"
                  style={{ color: accentColor, letterSpacing: '0.08em', fontWeight: 600 }}
                >
                  {sys.status?.toUpperCase() || 'OK'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Dimension Heatmap ── */}
      {dimensionHeatmap && dimensionHeatmap.length > 0 && (
        <div className="glass-card chart-container p-6 reveal-on-scroll" style={{ animationDelay: '1600ms' }}>
          <SectionHeader>{td('sections.dimensionHeatmap')}</SectionHeader>
          {[...new Set(dimensionHeatmap.map(d => d.domain))].map((domain) => (
            <div key={domain} className="mb-5 last:mb-0">
              <p className="text-xs text-[var(--text-muted)] mb-2">{domain}</p>
              <div className="grid grid-cols-6 gap-2">
                {dimensionHeatmap.filter(d => d.domain === domain).map((dim) => (
                  <div
                    key={dim.id}
                    className="group relative rounded-lg p-3 border border-[var(--divider)] hover:border-[var(--divider-strong)] transition-all duration-300 cursor-default"
                    style={{background: `rgba(45, 180, 165, ${dim.score > 0 ? ((dim.score - 1) / 4 * 0.3) : 0})`}}
                  >
                    <p className="text-xs text-[var(--text-faint)] group-hover:text-[var(--text-muted)] transition-colors">{dim.label}</p>
                    <p className="text-lg font-mono font-bold text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors mt-0.5">{dim.score}</p>
                    <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
                         style={{boxShadow: `inset 0 0 20px rgba(45, 180, 165, ${dim.score > 0 ? ((dim.score - 1) / 4 * 0.15) : 0})`}} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Assessment Completion Funnel ── */}
      {funnelData && (
        <div className="glass-card p-6 reveal-on-scroll" style={{ animationDelay: '1700ms' }}>
          <SectionHeader>{td('sections.completionFunnel')}</SectionHeader>
          <div className="space-y-3">
            {funnelData.map((step, i) => (
              <div key={step.stage} className="flex items-center gap-4">
                <span className="text-xs text-[var(--text-faint)] w-20 text-right">{step.stage}</span>
                <div className="flex-1 h-3 rounded-full bg-transparent overflow-hidden">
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
                <span className="text-xs font-mono text-[var(--text-faint)] w-10">{step.pct}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
