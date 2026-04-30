/**
 * DimensionCard.jsx
 * Renders a single assessment dimension result with full output-state awareness.
 * Dark mode optimized.
 */

import { useTranslation } from 'react-i18next';
import { ConfidenceBadge, OutputStateBadge } from '@/components/common/GovernanceChips';
import OmissionChip from '@/components/common/OmissionChip';

// ── Score band colour tokens ─────────────────────────────────────────────────
const BAND_STYLES = {
  VISIBLE: {
    High:     'text-emerald-400',
    Moderate: 'text-sky-400',
    Low:      'text-rose-400',
    default:  'text-[var(--text-secondary)]',
  },
  VISIBLE_WITH_CAUTION: {
    High:     'text-amber-400',
    Moderate: 'text-amber-400',
    Low:      'text-amber-400',
    default:  'text-amber-400',
  },
  DOWNGRADED: {
    default: 'text-[var(--text-faint)]',
  },
};

function resolveScoreColor(outputState, band) {
  const map = BAND_STYLES[outputState] ?? BAND_STYLES.VISIBLE;
  return map[band] ?? map.default ?? 'text-[var(--text-secondary)]';
}

const SCORE_SUPPRESSED_STATES = new Set(['HIDDEN', 'BLOCKED', 'NOT_GENERATED']);

function cardClass(outputState, caution) {
  const base =
    'relative flex flex-col gap-3 rounded-xl border bg-transparent p-4 text-[var(--text-primary)] transition-all duration-200';

  if (SCORE_SUPPRESSED_STATES.has(outputState)) {
    return `${base} border-[var(--divider)] opacity-60`;
  }
  if (outputState === 'VISIBLE_WITH_CAUTION' || caution) {
    return `${base} border-amber-400/20 border-l-4 border-l-amber-400`;
  }
  if (outputState === 'DOWNGRADED') {
    return `${base} border-[var(--divider)] bg-transparent`;
  }
  // VISIBLE (default)
  return `${base} border-[var(--divider)] hover:border-[var(--divider)] hover:bg-transparent`;
}

export default function DimensionCard({ dimension, showRawScore = false }) {
  const { t } = useTranslation('common');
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
      aria-label={t('dimensionCard.ariaLabel', { name })}
    >
      {/* ── Header ── */}
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="mb-1 inline-block font-mono text-[10px] font-semibold tracking-widest text-[var(--text-faint)] uppercase">
            {dimension_id}
          </span>
          <h3
            className={`text-sm font-semibold leading-snug ${
              effectiveState === 'DOWNGRADED'
                ? 'text-[var(--text-faint)]'
                : 'text-[var(--text-primary)]'
            }`}
          >
            {name}
          </h3>
          {domain_label && (
            <p
              className={`mt-0.5 text-[11px] ${
                effectiveState === 'DOWNGRADED'
                  ? 'text-[var(--text-mute2)]'
                  : 'text-[var(--text-faint)]'
              }`}
            >
              {domain_label}
            </p>
          )}
        </div>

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
          {confidence_band && (
            <div className="mb-0.5">
              <ConfidenceBadge band={confidence_band} />
            </div>
          )}
        </div>
      )}

      {/* ── Caution stripe ── */}
      {caution && !scoreIsHidden && (
        <div className="flex items-center gap-1.5 rounded-md bg-amber-400/10 px-2.5 py-1.5">
          <svg
            className="size-3 shrink-0 text-amber-400"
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
          <span className="text-[11px] font-medium text-amber-400">
            {t('dimensionCard.interpretWithCaution')}
          </span>
        </div>
      )}

      {/* ── Description ── */}
      {description && (
        <p
          className={`text-xs leading-relaxed ${
            effectiveState === 'DOWNGRADED'
              ? 'text-[var(--text-mute2)]'
              : 'text-[var(--text-faint)]'
          }`}
        >
          {description}
        </p>
      )}
    </article>
  );
}
