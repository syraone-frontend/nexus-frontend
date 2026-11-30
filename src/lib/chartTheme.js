// Syra chart theme for recharts (rebrand/DESIGN.md §9.8).
// Colours are CSS variables, so charts follow light/dark automatically.
// Usage:
//   <CartesianGrid {...chart.grid} />  <XAxis {...chart.axis} />  <YAxis {...chart.axis} />
//   <Tooltip {...chart.tooltip} />  <Line {...chart.line(TONE.pine)} />
//   <Bar {...chart.bar(TONE.ink)} background={chart.barTrack} />
export const TONE = {
  pine: 'var(--sy-pine-line)',
  butter: 'var(--sy-butter-stroke)',
  tomato: 'var(--sy-tomato)',
  ink: 'var(--sy-ink)',
  good: 'var(--sy-good)',
  faint: 'var(--sy-faint)',
  muted: 'var(--sy-muted)',
};

/** Soft pine: a fifth calm tone for people/categories. */
TONE.pineSoft = 'color-mix(in srgb, var(--sy-pine-line) 45%, transparent)';

/** Ordered series palette for multi-series charts. No tomato: series often
 *  stand for people or categories, and tomato reads as "bad". Use
 *  TONE.tomato only for a highlighted "needs attention" value. */
export const SERIES = [TONE.pine, TONE.butter, TONE.ink, TONE.faint, TONE.pineSoft];

/** Neutral confidence scale for dimension results — never red/green on a person. */
export const CONFIDENCE = {
  high: 'var(--sy-conf-high)',
  moderate: 'var(--sy-conf-mid)',
  low: 'var(--sy-conf-low)',
};

const axisTick = { fill: 'var(--sy-muted)', fontSize: 11, fontFamily: 'var(--sy-font)' };

export const chart = {
  grid: { stroke: 'var(--sy-line)', strokeDasharray: '3 4', vertical: false },
  axis: { tick: axisTick, axisLine: false, tickLine: false },
  tooltip: {
    cursor: { stroke: 'var(--sy-line-2)', strokeWidth: 1, fill: 'var(--sy-well)' },
    contentStyle: {
      background: 'var(--sy-glass-3)',
      border: 'none',
      borderRadius: 12,
      boxShadow: 'var(--sy-shadow-pop)',
      color: 'var(--sy-text)',
      fontSize: 12,
      fontFamily: 'var(--sy-font)',
    },
    labelStyle: { color: 'var(--sy-muted)', fontWeight: 600 },
    itemStyle: { color: 'var(--sy-text)' },
  },
  legend: { wrapperStyle: { color: 'var(--sy-muted)', fontSize: 12, fontFamily: 'var(--sy-font)' } },
  line: (stroke, { dashed = false } = {}) => ({
    stroke,
    strokeWidth: dashed ? 2 : 2.5,
    strokeLinecap: 'round',
    strokeDasharray: dashed ? '5 6' : undefined,
    dot: false,
    activeDot: { r: 5, fill: stroke, stroke: 'var(--sy-bg)', strokeWidth: 2.5 },
  }),
  /** Area: pass an id and render <defs>{chart.areaGradient(id, tone)}</defs> yourself. */
  areaFill: (id) => `url(#${id})`,
  bar: (fill) => ({ fill, radius: [12, 12, 12, 12], maxBarSize: 28 }),
  barTrack: { fill: 'var(--sy-well)', radius: 12 },
  donut: { innerRadius: '72%', outerRadius: '88%', stroke: 'none', cornerRadius: 8, paddingAngle: 2 },
};
