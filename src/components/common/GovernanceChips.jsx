import { useTranslation } from 'react-i18next';
import { glossaryLabel } from '@/i18n/enumLabel';
import { Badge } from '@/components/ui/badge';
/**
 * GovernanceChips.jsx
 * Reusable governance badge components for Nexus QC Dashboard.
 * Syra §9.5 status pills: well background + 7px dot. Confidence and validity
 * describe a candidate's result, so they use the neutral --sy-conf-* scale (never
 * red/green); QC/governance workflow flags use the state tones.
 */

const PILL = "inline-flex items-center gap-[7px] rounded-full bg-sy-well before:size-[7px] before:flex-none before:rounded-full before:content-['']";
const NONE = 'before:bg-transparent before:shadow-[inset_0_0_0_1.5px_var(--sy-line-2)] text-sy-muted';
const CONF_HIGH = 'before:bg-[var(--sy-conf-high)] text-sy-text';
const CONF_MID = 'before:bg-[var(--sy-conf-mid)] text-sy-text';
const CONF_LOW = 'before:bg-[var(--sy-conf-low)] text-sy-text';
const CONF_LOW_HOLLOW = 'before:bg-transparent before:shadow-[inset_0_0_0_1.5px_var(--sy-conf-low)] text-sy-text';
const GOOD = 'before:bg-sy-good text-sy-text';
const PINE = 'before:bg-[var(--sy-pine-line)] text-sy-text';
const BUTTER = 'before:bg-sy-butter text-sy-text';
const TOMATO = 'before:bg-sy-tomato text-sy-text';
const TOMATO_STRONG = 'before:bg-sy-tomato text-sy-bad';
const FAINT = 'before:bg-transparent before:shadow-[inset_0_0_0_1.5px_var(--sy-faint)] text-sy-muted';


// ── ConfidenceBadge ────────────────────────────────────────────────────────
/**
 * Props: { band } — "HIGH" | "MODERATE" | "LOW" | "UNACCEPTABLE"
 */
export function ConfidenceBadge({ band }) {
  const styles = {
    HIGH:         CONF_HIGH,
    MODERATE:     CONF_MID,
    LOW:          CONF_LOW,
    UNACCEPTABLE: CONF_LOW_HOLLOW,
  };
  const cls = styles[band] ?? NONE;
  return (
    <span className={`${PILL} px-2.5 py-1 text-xs font-semibold ${cls}`}>
      {band ?? '\u2014'}
    </span>
  );
}

// ── RQBadge ────────────────────────────────────────────────────────────────
/**
 * Props: { level } — "RQ-0" | "RQ-1" | "RQ-2" | "RQ-3" | "RQ-4"
 */
export function RQBadge({ level }) {
  const styles = {
    'RQ-0': GOOD,
    'RQ-1': PINE,
    'RQ-2': BUTTER,
    'RQ-3': TOMATO,
    'RQ-4': TOMATO_STRONG,
  };
  const cls = styles[level] ?? NONE;
  return (
    <span className={`${PILL} px-2.5 py-1 text-xs font-semibold tabular-nums ${cls}`}>
      {level ?? '\u2014'}
    </span>
  );
}

// ── MVBadge ────────────────────────────────────────────────────────────────
/**
 * Props: { flag } — "MV_CLEAN" | "MV_CAUTION" | "MV_HIGH" | "MV_UNRESOLVED"
 */
export function MVBadge({ flag }) {
  const styles = {
    MV_CLEAN:      GOOD,
    MV_CAUTION:    BUTTER,
    MV_HIGH:       TOMATO,
    MV_UNRESOLVED: TOMATO_STRONG,
  };
  const cls = styles[flag] ?? NONE;
  const label = flag ? flag.replace('MV_', '') : '\u2014';
  return (
    <span className={`${PILL} px-2.5 py-1 text-xs font-semibold ${cls}`}>
      {label}
    </span>
  );
}

// ── OutputStateBadge ───────────────────────────────────────────────────────
/**
 * Props: { state } — "VISIBLE" | "VISIBLE_WITH_CAUTION" | "DOWNGRADED" |
 *                    "HIDDEN" | "BLOCKED" | "NOT_GENERATED"
 */
export function OutputStateBadge({ state }) {
  const { t } = useTranslation('glossary');
  const styles = {
    VISIBLE:              PINE,
    VISIBLE_WITH_CAUTION: BUTTER,
    DOWNGRADED:           BUTTER,
    HIDDEN:               FAINT,
    BLOCKED:              TOMATO_STRONG,
    NOT_GENERATED:        FAINT,
  };
  const cls = styles[state] ?? NONE;
  return (
    <span className={`${PILL} px-2.5 py-1 text-xs font-semibold ${cls}`}>
      {state ? glossaryLabel(t, 'outputState', state) : '\u2014'}
    </span>
  );
}

// ── ValidityBadge ──────────────────────────────────────────────────────────
/**
 * Props: { state } — "VALID" | "PASS_WITH_LIMITS" | "VALID_BUT_UNINTERPRETABLE" |
 *                    "INCOMPLETE" | "INVALID"
 */
export function ValidityBadge({ state }) {
  const { t } = useTranslation('glossary');
  const styles = {
    VALID:                    CONF_HIGH,
    PASS_WITH_LIMITS:         CONF_MID,
    VALID_BUT_UNINTERPRETABLE:CONF_LOW,
    INCOMPLETE:               FAINT,
    INVALID:                  CONF_LOW_HOLLOW,
  };
  const cls = styles[state] ?? NONE;
  return (
    <span className={`${PILL} px-3 py-1.5 text-[13.5px] font-bold ${cls}`}>
      {state ? glossaryLabel(t, 'validityState', state) : '\u2014'}
    </span>
  );
}
