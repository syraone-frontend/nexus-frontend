/**
 * DimensionCard.jsx
 * Renders a single assessment dimension result with full output-state awareness.
 *
 * Visual contract:
 *   VISIBLE              → normal card, green score band
 *   VISIBLE_WITH_CAUTION → yellow left-border accent, amber score band
 *   DOWNGRADED           → muted gray palette, smaller score text
 *   HIDDEN / BLOCKED / NOT_GENERATED → OmissionChip, no score
 */

import { ConfidenceBadge, OutputStateBadge } from '@/components/common/GovernanceChips';
import OmissionChip from '@/components/common/OmissionChip';

// ── Score band colour tokens ─────────────────────────────────────────────────
const BAND_STYLES = {
  VISIBLE: {
    High:     'text-emerald-600',
    Moderate: 'text-sky-600',
    Low:      'text-rose-500',
    default:  'text-slate-700',
  },
  VISIBLE_WITH_CAUTION: {
    High:     'text-amber-600',
    Moderate: 'text-amber-500',
    Low:      'text-amber-500',
    default:  'text-amber-500',
  },
  DOWNGRADED: {
    default: 'text-slate-400',
  },
};

function resolveScoreColor(outputState, band) {
  const map = BAND_STYLES[outputState] ?? BAND_STYLES.VISIBLE;
  return map[band] ?? map.default ?? 'text-slate-700';
}

// ── Non-visible output states that suppress score ────────────────────────────
const SCORE_SUPPRESSED_STATES = new Set(['HIDDEN', 'BLOCKED', 'NOT_GENERATED']);

// ── Card wrapper styles by output_state ──────────────────────────────────────
function cardClass(outputState, caution) {
  const base =
    'relative flex flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground transition-shadow ring-1';

  if (SCORE_SUPPRESSED_STATES.has(outputState)) {
    return `${base} ring-slate-100 border-slate-100 opacity-60`;
  }
  if (outputState === 'VISIBLE_WITH_CAUTION' || caution) {
    return `${base} ring-amber-200 border-amber-200 border-l-4 border-l-amber-400`;
  }
  if (outputState === 'DOWNGRADED') {
    return `${base} ring-slate-100 border-slate-150 bg-slate-50/60`;
  }
  // VISIBLE (default)
  return `${base} ring-foreground/10 border-transparent hover:ring-foreground/20`;
}

// ── Main component ────────────────────────────────────────────────────────────
/**
 * Props:
 *   dimension {object} — a single entry from layer_b.dimensions:
 *     { dimension_id, name, domain_label, description,
 *       output_state, score_band, raw_score,
 *       confidence_band, caution, downgraded,
 *       omission_code, omission_text }
 *   showRawScore {boolean} — if true, prefer raw_score over score_band label
 */
export default function DimensionCard({ dimension, showRawScore = false }) {
  const {
    dimension_id,
    name,
    domain_label,
    description,
    output_state = 'VISIBLE',
    score_band,
    raw_score,
    confidence_band,
    caution = false,
    downgraded = false,
    omission_code,
    omission_text,
  } = dimension;

  const effectiveState = downgraded && output_state === 'VISIBLE'
    ? 'DOWNGRADED'
    : output_state;

  const scoreIsHidden = SCORE_SUPPRESSED_STATES.has(effectiveState);

  // Score display: raw_score (if showRawScore and available) else score_band label
  const scoreDisplay =
    showRawScore && raw_score != null
      ? raw_score.toFixed(2)
      : (score_band ?? null);

  const scoreSize =
    effectiveState === 'DOWNGRADED'
      ? 'text-2xl font-semibold'
      : 'text-3xl font-bold';

  const scoreColor = resolveScoreColor(effectiveState, score_band);

  return (
    <article
      className={cardClass(effectiveState, caution)}
      aria-label={`Dimension: ${name}`}
    >
      {/* ── Header ── */}
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {/* Dimension ID pill */}
          <span className="mb-1 inline-block font-mono text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
            {dimension_id}
          </span>
          {/* Dimension name */}
          <h3
            className={`text-sm font-semibold leading-snug ${
              effectiveState === 'DOWNGRADED'
                ? 'text-slate-400'
                : 'text-foreground'
            }`}
          >
            {name}
          </h3>
          {/* Domain label */}
          {domain_label && (
            <p
              className={`mt-0.5 text-[11px] ${
                effectiveState === 'DOWNGRADED'
                  ? 'text-slate-300'
                  : 'text-muted-foreground'
              }`}
            >
              {domain_label}
            </p>
          )}
        </div>

        {/* Output state badge — only show when not plain VISIBLE */}
        {effectiveState !== 'VISIBLE' && (
          <OutputStateBadge state={effectiveState} />
        )}
      </header>

      {/* ── Score area ── */}
      {scoreIsHidden ? (
        <OmissionChip code={omission_code} text={omission_text} />
      ) : (
        <div className="flex items-end gap-3">
          {scoreDisplay != null && (
            <span className={`leading-none tabular-nums ${scoreSize} ${scoreColor}`}>
              {scoreDisplay}
            </span>
          )}
          {/* Confidence badge */}
          {confidence_band && (
            <div className="mb-0.5">
              <ConfidenceBadge band={confidence_band} />
            </div>
          )}
        </div>
      )}

      {/* ── Caution stripe ── */}
      {caution && !scoreIsHidden && (
        <div className="flex items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1.5">
          <svg
            className="size-3 shrink-0 text-amber-500"
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575L6.457 1.047ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Zm-.25-5.25a.75.75 0 0 0-1.5 0v2.5a.75.75 0 0 0 1.5 0v-2.5Z"
            />
          </svg>
          <span className="text-[11px] font-medium text-amber-700">
            Interpret this result with caution
          </span>
        </div>
      )}

      {/* ── Description ── */}
      {description && (
        <p
          className={`text-xs leading-relaxed ${
            effectiveState === 'DOWNGRADED'
              ? 'text-slate-300'
              : 'text-muted-foreground'
          }`}
        >
          {description}
        </p>
      )}
    </article>
  );
}
