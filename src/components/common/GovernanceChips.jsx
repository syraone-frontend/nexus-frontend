/**
 * GovernanceChips.jsx
 * Reusable governance badge components for Nexus QC Dashboard.
 * Dark-mode optimized with color-400/10 backgrounds, color-400 text, color-400/20 borders.
 */

import { Badge } from '@/components/ui/badge';

// ── ConfidenceBadge ────────────────────────────────────────────────────────
/**
 * Props: { band } — "HIGH" | "MODERATE" | "LOW" | "UNACCEPTABLE"
 */
export function ConfidenceBadge({ band }) {
  const styles = {
    HIGH:         'bg-emerald-400/10 text-emerald-400 border-emerald-400/20',
    MODERATE:     'bg-amber-400/10 text-amber-400 border-amber-400/20',
    LOW:          'bg-orange-400/10 text-orange-400 border-orange-400/20',
    UNACCEPTABLE: 'bg-rose-400/10 text-rose-400 border-rose-400/20',
  };
  const cls = styles[band] ?? 'bg-white/[0.06] text-white/50 border-white/[0.08]';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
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
    'RQ-0': 'bg-emerald-400/10 text-emerald-400 border-emerald-400/20',
    'RQ-1': 'bg-sky-400/10 text-sky-400 border-sky-400/20',
    'RQ-2': 'bg-amber-400/10 text-amber-400 border-amber-400/20',
    'RQ-3': 'bg-orange-400/10 text-orange-400 border-orange-400/20',
    'RQ-4': 'bg-rose-400/10 text-rose-400 border-rose-400/20',
  };
  const cls = styles[level] ?? 'bg-white/[0.06] text-white/50 border-white/[0.08]';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold font-mono ${cls}`}>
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
    MV_CLEAN:      'bg-emerald-400/10 text-emerald-400 border-emerald-400/20',
    MV_CAUTION:    'bg-amber-400/10 text-amber-400 border-amber-400/20',
    MV_HIGH:       'bg-orange-400/10 text-orange-400 border-orange-400/20',
    MV_UNRESOLVED: 'bg-rose-400/10 text-rose-400 border-rose-400/20',
  };
  const cls = styles[flag] ?? 'bg-white/[0.06] text-white/50 border-white/[0.08]';
  const label = flag ? flag.replace('MV_', '') : '\u2014';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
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
  const styles = {
    VISIBLE:              'bg-emerald-400/10 text-emerald-400 border-emerald-400/20',
    VISIBLE_WITH_CAUTION: 'bg-amber-400/10 text-amber-400 border-amber-400/20',
    DOWNGRADED:           'bg-orange-400/10 text-orange-400 border-orange-400/20',
    HIDDEN:               'bg-white/[0.04] text-white/40 border-white/[0.08]',
    BLOCKED:              'bg-rose-400/10 text-rose-400 border-rose-400/20',
    NOT_GENERATED:        'bg-white/[0.04] text-white/30 border-white/[0.08]',
  };
  const labels = {
    VISIBLE:              'Visible',
    VISIBLE_WITH_CAUTION: 'Visible w/ Caution',
    DOWNGRADED:           'Downgraded',
    HIDDEN:               'Hidden',
    BLOCKED:              'Blocked',
    NOT_GENERATED:        'Not Generated',
  };
  const cls = styles[state] ?? 'bg-white/[0.06] text-white/50 border-white/[0.08]';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {labels[state] ?? state ?? '\u2014'}
    </span>
  );
}

// ── ValidityBadge ──────────────────────────────────────────────────────────
/**
 * Props: { state } — "VALID" | "PASS_WITH_LIMITS" | "VALID_BUT_UNINTERPRETABLE" |
 *                    "INCOMPLETE" | "INVALID"
 */
export function ValidityBadge({ state }) {
  const styles = {
    VALID:                    'bg-emerald-400/10 text-emerald-400 border-emerald-400/20',
    PASS_WITH_LIMITS:         'bg-amber-400/10 text-amber-400 border-amber-400/20',
    VALID_BUT_UNINTERPRETABLE:'bg-orange-400/10 text-orange-400 border-orange-400/20',
    INCOMPLETE:               'bg-white/[0.04] text-white/40 border-white/[0.08]',
    INVALID:                  'bg-rose-400/10 text-rose-400 border-rose-400/20',
  };
  const labels = {
    VALID:                    'Valid',
    PASS_WITH_LIMITS:         'Pass with Limits',
    VALID_BUT_UNINTERPRETABLE:'Valid but Uninterpretable',
    INCOMPLETE:               'Incomplete',
    INVALID:                  'Invalid',
  };
  const cls = styles[state] ?? 'bg-white/[0.06] text-white/50 border-white/[0.08]';
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-bold ${cls}`}>
      {labels[state] ?? state ?? '\u2014'}
    </span>
  );
}
