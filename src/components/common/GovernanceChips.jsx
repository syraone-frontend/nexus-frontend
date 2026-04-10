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
    HIGH:         'bg-emerald-400/10 text-emerald-400 border-[var(--divider)]',
    MODERATE:     'bg-amber-400/10 text-amber-400 border-[var(--divider)]',
    LOW:          'bg-orange-400/10 text-orange-400 border-[var(--divider)]',
    UNACCEPTABLE: 'bg-rose-400/10 text-rose-400 border-[var(--divider)]',
  };
  const cls = styles[band] ?? 'bg-transparent text-[var(--text-muted)] border-[var(--divider)]';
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
    'RQ-0': 'bg-emerald-400/10 text-emerald-400 border-[var(--divider)]',
    'RQ-1': 'bg-[#2DB4A5]/10 text-[#2DB4A5] border-[var(--divider)]',
    'RQ-2': 'bg-amber-400/10 text-amber-400 border-[var(--divider)]',
    'RQ-3': 'bg-orange-400/10 text-orange-400 border-[var(--divider)]',
    'RQ-4': 'bg-rose-400/10 text-rose-400 border-[var(--divider)]',
  };
  const cls = styles[level] ?? 'bg-transparent text-[var(--text-muted)] border-[var(--divider)]';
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
    MV_CLEAN:      'bg-emerald-400/10 text-emerald-400 border-[var(--divider)]',
    MV_CAUTION:    'bg-amber-400/10 text-amber-400 border-[var(--divider)]',
    MV_HIGH:       'bg-orange-400/10 text-orange-400 border-[var(--divider)]',
    MV_UNRESOLVED: 'bg-rose-400/10 text-rose-400 border-[var(--divider)]',
  };
  const cls = styles[flag] ?? 'bg-transparent text-[var(--text-muted)] border-[var(--divider)]';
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
    VISIBLE:              'bg-emerald-400/10 text-emerald-400 border-[var(--divider)]',
    VISIBLE_WITH_CAUTION: 'bg-amber-400/10 text-amber-400 border-[var(--divider)]',
    DOWNGRADED:           'bg-orange-400/10 text-orange-400 border-[var(--divider)]',
    HIDDEN:               'bg-transparent text-[var(--text-faint)] border-[var(--divider)]',
    BLOCKED:              'bg-rose-400/10 text-rose-400 border-[var(--divider)]',
    NOT_GENERATED:        'bg-transparent text-[var(--text-faint)] border-[var(--divider)]',
  };
  const labels = {
    VISIBLE:              'Visible',
    VISIBLE_WITH_CAUTION: 'Visible w/ Caution',
    DOWNGRADED:           'Downgraded',
    HIDDEN:               'Hidden',
    BLOCKED:              'Blocked',
    NOT_GENERATED:        'Not Generated',
  };
  const cls = styles[state] ?? 'bg-transparent text-[var(--text-muted)] border-[var(--divider)]';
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
    VALID:                    'bg-emerald-400/10 text-emerald-400 border-[var(--divider)]',
    PASS_WITH_LIMITS:         'bg-amber-400/10 text-amber-400 border-[var(--divider)]',
    VALID_BUT_UNINTERPRETABLE:'bg-orange-400/10 text-orange-400 border-[var(--divider)]',
    INCOMPLETE:               'bg-transparent text-[var(--text-faint)] border-[var(--divider)]',
    INVALID:                  'bg-rose-400/10 text-rose-400 border-[var(--divider)]',
  };
  const labels = {
    VALID:                    'Valid',
    PASS_WITH_LIMITS:         'Pass with Limits',
    VALID_BUT_UNINTERPRETABLE:'Valid but Uninterpretable',
    INCOMPLETE:               'Incomplete',
    INVALID:                  'Invalid',
  };
  const cls = styles[state] ?? 'bg-transparent text-[var(--text-muted)] border-[var(--divider)]';
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-bold ${cls}`}>
      {labels[state] ?? state ?? '\u2014'}
    </span>
  );
}
