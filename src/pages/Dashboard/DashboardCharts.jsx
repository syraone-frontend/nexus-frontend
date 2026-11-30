import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PieChart, Pie, Cell, ResponsiveContainer,
  RadialBarChart, RadialBar, PolarAngleAxis,
} from 'recharts';
import { TONE } from '@/lib/chartTheme';

// Categorical palettes from the Syra chart theme. Session states follow the
// state → tone mapping: in progress = pine, paused = butter, final = ink.
const ROLE_COLORS = {
  admin: TONE.ink,
  analytics: TONE.pine,
  manager: TONE.butter,
  governance: TONE.muted,
  assessor: 'color-mix(in srgb, var(--sy-pine-line) 50%, transparent)',
  candidate: TONE.faint,
};
const STATUS_COLORS = {
  completed: TONE.ink,
  in_progress: TONE.pine,
  paused: TONE.butter,
  not_started: TONE.faint,
  expired: TONE.tomato,
  voided: TONE.muted,
};
const USECASE_PALETTE = [
  TONE.pine, TONE.butter, TONE.ink, TONE.faint, TONE.muted,
  'color-mix(in srgb, var(--sy-pine-line) 55%, transparent)',
  'color-mix(in srgb, var(--sy-butter-stroke) 55%, transparent)',
  'color-mix(in srgb, var(--sy-ink) 45%, transparent)',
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
        color: ROLE_COLORS[role] || TONE.faint,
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
        color: STATUS_COLORS[status] || TONE.faint,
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
    <div className="space-y-4">
      <h3 className="section-label">
        {t('assessor.charts.heading')}
      </h3>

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
    <div className="glass-card p-5">
      <p className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)] mb-3">{title}</p>
      {(!loading && total === 0) ? (
        <EmptyState label={emptyLabel} />
      ) : (
        <div className="flex items-center gap-4">
          <div className="relative shrink-0" style={{ width: 132, height: 132 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={total === 0 ? [{ value: 1, color: 'var(--sy-well)' }] : data}
                  dataKey="value"
                  innerRadius={46}
                  outerRadius={62}
                  paddingAngle={data.length > 1 ? 2 : 0}
                  cornerRadius={data.length > 1 ? 6 : 0}
                  stroke="none"
                  startAngle={90}
                  endAngle={-270}
                >
                  {(total === 0 ? [{ color: 'var(--sy-well)' }] : data).map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[21px] font-semibold tracking-[-0.02em] text-[var(--sy-text)] tabular-nums leading-none">{total}</span>
              <span className="text-[11px] font-semibold text-[var(--sy-muted)] mt-1">{centerSubLabel}</span>
            </div>
          </div>
          <div className="flex-1 space-y-1.5 min-w-0">
            {data.map((e) => (
              <div key={e.key} className="flex items-center gap-2 text-xs">
                <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 999, background: e.color, flexShrink: 0 }} />
                <span className="flex-1 text-[var(--sy-text)] truncate">{e.name}</span>
                <span className="font-semibold text-[var(--sy-text)] tabular-nums">{e.value}</span>
                <span className="text-[var(--sy-muted)] text-[11px] tabular-nums w-9 text-end">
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
  const data = [{ name: 'completion', value: pct, fill: TONE.pine }];
  return (
    <div className="glass-card p-5">
      <p className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)] mb-3">{title}</p>
      {/* 160px ring: the hole (72%) fits "100%" plus its label in Arabic too */}
      <div className="relative" style={{ width: '100%', height: 160 }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            innerRadius="72%"
            outerRadius="100%"
            data={data}
            startAngle={90}
            endAngle={-270}
          >
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
            <RadialBar background={{ fill: 'var(--sy-well)' }} dataKey="value" cornerRadius={999} />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[26px] font-semibold tracking-[-0.03em] text-[var(--sy-text)] tabular-nums leading-none">{loading ? '—' : `${pct}%`}</span>
          <span className="text-[11px] font-semibold text-[var(--sy-muted)] mt-1.5">{t('assessor.charts.completed')}</span>
        </div>
      </div>
    </div>
  );
}

// ── Horizontal bar breakdown ──
function UseCaseBars({ title, data, loading, emptyLabel }) {
  const max = data.reduce((m, d) => Math.max(m, d.value), 0);
  return (
    <div className="glass-card p-5">
      <p className="text-[15px] font-semibold tracking-[-0.005em] text-[var(--sy-text)] mb-4">{title}</p>
      {(!loading && data.length === 0) ? (
        <EmptyState label={emptyLabel} />
      ) : (
        <div className="space-y-3">
          {data.map((e) => (
            <div key={e.key} className="flex items-center gap-3">
              <div className="w-40 shrink-0 text-xs font-semibold text-[var(--sy-text)] capitalize truncate">{e.name}</div>
              <div className="flex-1 h-2 rounded-full overflow-hidden bg-[var(--sy-well)]">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${max ? (e.value / max) * 100 : 0}%`, background: e.color }}
                />
              </div>
              <span className="w-8 text-end font-semibold text-[var(--sy-text)] tabular-nums text-xs">{e.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyState({ label }) {
  return (
    <div className="flex items-center justify-center py-10 text-[13px] text-[var(--sy-muted)]">
      {label}
    </div>
  );
}
