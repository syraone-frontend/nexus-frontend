import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PieChart, Pie, Cell, ResponsiveContainer,
  RadialBarChart, RadialBar, PolarAngleAxis,
} from 'recharts';

// ── Zedny neon palette (matches the new-theme design system) ──
const ROLE_COLORS = {
  admin: 'hsl(250 85% 68%)',     // primary purple
  analytics: 'hsl(185 90% 52%)', // secondary cyan
  manager: 'hsl(280 85% 65%)',   // mastery violet
  governance: 'hsl(38 100% 60%)',// warning amber
  assessor: 'hsl(310 90% 64%)',  // accent magenta
  candidate: 'hsl(0 0% 55%)',    // muted
};
const STATUS_COLORS = {
  completed: 'hsl(145 75% 52%)',  // success green
  in_progress: 'hsl(50 100% 60%)',// xp yellow
  paused: 'hsl(185 90% 52%)',     // cyan
  not_started: 'hsl(0 0% 50%)',   // muted
  expired: 'hsl(0 80% 64%)',      // destructive
  voided: 'hsl(310 90% 64%)',     // magenta
};
const USECASE_PALETTE = [
  'hsl(250 85% 68%)', 'hsl(185 90% 52%)', 'hsl(310 90% 64%)', 'hsl(145 75% 52%)',
  'hsl(50 100% 60%)', 'hsl(280 85% 65%)', 'hsl(38 100% 60%)', 'hsl(200 90% 60%)',
];

function snakeToCamel(s) {
  if (!s || typeof s !== 'string') return s;
  return s.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

/**
 * Data-analysis section for the assessor dashboard.
 *
 * Consumes the aggregate payload from `GET /dashboard/stats` and renders
 * distribution donuts, a completion gauge, and a use-case breakdown. All
 * counts-only, no PII — safe for the assessor (sold-operator) audience.
 */
export default function DashboardCharts({ stats, loading }) {
  const { t } = useTranslation(['dashboard', 'glossary']);

  const roleData = useMemo(() => {
    const byRole = stats?.users?.by_role || {};
    return Object.entries(byRole)
      .map(([role, value]) => ({
        key: role,
        name: t(`glossary:role.name.${role}`, { defaultValue: role }),
        value,
        color: ROLE_COLORS[role] || '#94A3B8',
      }))
      .sort((a, b) => b.value - a.value);
  }, [stats, t]);

  const statusData = useMemo(() => {
    const byStatus = stats?.sessions?.by_status || {};
    return Object.entries(byStatus)
      .map(([status, value]) => ({
        key: status,
        name: t(`glossary:sessionStatus.${snakeToCamel(status)}`, { defaultValue: status.replace(/_/g, ' ') }),
        value,
        color: STATUS_COLORS[status] || '#94A3B8',
      }))
      .sort((a, b) => b.value - a.value);
  }, [stats, t]);

  const useCaseData = useMemo(() => {
    const byUseCase = stats?.sessions?.by_use_case || {};
    return Object.entries(byUseCase)
      .map(([uc, value], i) => ({
        key: uc,
        name: t(`glossary:useCase.${snakeToCamel(uc)}`, { defaultValue: uc.replace(/_/g, ' ') }),
        value,
        color: USECASE_PALETTE[i % USECASE_PALETTE.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [stats, t]);

  const completionPct = Math.round((stats?.sessions?.completion_rate ?? 0) * 100);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          style={{ width: 6, height: 6, borderRadius: 999, background: '#2DB4A5', boxShadow: '0 0 8px rgba(45,180,165,0.7)', flexShrink: 0 }}
        />
        <h3 className="text-[10px] text-[var(--text-secondary)] uppercase tracking-[0.26em] font-mono whitespace-nowrap">
          {t('assessor.charts.heading')}
        </h3>
        <span aria-hidden className="flex-1 h-px" style={{ background: 'linear-gradient(90deg, rgba(148,163,184,0.28), transparent)' }} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <DonutCard
          title={t('assessor.charts.usersByRole')}
          data={roleData}
          loading={loading}
          emptyLabel={t('assessor.charts.noData')}
          centerSubLabel={t('assessor.charts.total')}
        />
        <DonutCard
          title={t('assessor.charts.sessionsByStatus')}
          data={statusData}
          loading={loading}
          emptyLabel={t('assessor.charts.noData')}
          centerSubLabel={t('assessor.charts.total')}
        />
        <GaugeCard
          title={t('assessor.charts.completionGauge')}
          pct={completionPct}
          loading={loading}
        />
      </div>

      <UseCaseBars
        title={t('assessor.charts.sessionsByUseCase')}
        data={useCaseData}
        loading={loading}
        emptyLabel={t('assessor.charts.noData')}
      />
    </div>
  );
}

// ── Donut with center total + legend ──
function DonutCard({ title, data, loading, emptyLabel, centerSubLabel }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  return (
    <div className="glass-card p-6">
      <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.18em] font-mono mb-3">{title}</p>
      {(!loading && total === 0) ? (
        <EmptyState label={emptyLabel} />
      ) : (
        <div className="flex items-center gap-4">
          <div className="relative shrink-0" style={{ width: 132, height: 132 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={total === 0 ? [{ value: 1, color: 'var(--text-faint)' }] : data}
                  dataKey="value"
                  innerRadius={44}
                  outerRadius={62}
                  paddingAngle={data.length > 1 ? 2 : 0}
                  stroke="none"
                  startAngle={90}
                  endAngle={-270}
                >
                  {(total === 0 ? [{ color: 'rgba(148,163,184,0.18)' }] : data).map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-mono text-[var(--text-primary)] tabular-nums leading-none">{total}</span>
              <span className="text-[9px] text-[var(--text-faint)] uppercase tracking-widest font-mono mt-1">{centerSubLabel}</span>
            </div>
          </div>
          <div className="flex-1 space-y-1.5 min-w-0">
            {data.map((e) => (
              <div key={e.key} className="flex items-center gap-2 text-xs">
                <span style={{ width: 9, height: 9, borderRadius: 2, background: e.color, flexShrink: 0 }} />
                <span className="flex-1 text-[var(--text-secondary)] truncate">{e.name}</span>
                <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">{e.value}</span>
                <span className="text-[var(--text-faint)] text-[10px] font-mono w-9 text-right">
                  {total ? Math.round((e.value / total) * 100) : 0}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Radial completion gauge ──
function GaugeCard({ title, pct, loading }) {
  const { t } = useTranslation('dashboard');
  const data = [{ name: 'completion', value: pct, fill: 'hsl(145 75% 52%)' }];
  return (
    <div className="glass-card p-6">
      <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.18em] font-mono mb-3">{title}</p>
      <div className="relative" style={{ width: '100%', height: 132 }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            innerRadius="72%"
            outerRadius="100%"
            data={data}
            startAngle={90}
            endAngle={-270}
          >
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
            <RadialBar background={{ fill: 'rgba(148,163,184,0.15)' }} dataKey="value" cornerRadius={999} />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-3xl font-mono tabular-nums leading-none" style={{ color: 'hsl(145 75% 55%)', textShadow: '0 0 24px hsl(145 75% 52% / 0.45)' }}>{loading ? '—' : `${pct}%`}</span>
          <span className="text-[9px] text-[var(--text-faint)] uppercase tracking-widest font-mono mt-1.5">{t('assessor.charts.completed')}</span>
        </div>
      </div>
    </div>
  );
}

// ── Horizontal bar breakdown ──
function UseCaseBars({ title, data, loading, emptyLabel }) {
  const max = data.reduce((m, d) => Math.max(m, d.value), 0);
  return (
    <div className="glass-card p-6">
      <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.18em] font-mono mb-4">{title}</p>
      {(!loading && data.length === 0) ? (
        <EmptyState label={emptyLabel} />
      ) : (
        <div className="space-y-3">
          {data.map((e) => (
            <div key={e.key} className="flex items-center gap-3">
              <div className="w-40 shrink-0 text-xs text-[var(--text-secondary)] capitalize truncate">{e.name}</div>
              <div className="flex-1 h-2.5 rounded-full overflow-hidden" style={{ background: 'rgba(148,163,184,0.15)' }}>
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${max ? (e.value / max) * 100 : 0}%`, background: e.color }}
                />
              </div>
              <span className="w-8 text-right font-mono font-semibold text-[var(--text-primary)] tabular-nums text-xs">{e.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyState({ label }) {
  return (
    <div className="flex items-center justify-center py-10 text-[11px] text-[var(--text-faint)] font-mono uppercase tracking-widest">
      {label}
    </div>
  );
}
