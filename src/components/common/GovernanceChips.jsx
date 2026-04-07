/**
 * GovernanceChips.jsx
 * Reusable governance badge components for Nexus QC Dashboard.
 */

import { Badge } from '@/components/ui/badge';

// ─── ConfidenceBadge ────────────────────────────────────────────────────────
/**
 * Props: { band } — "HIGH" | "MODERATE" | "LOW" | "UNACCEPTABLE"
 */
export function ConfidenceBadge({ band }) {
  const styles = {
    HIGH:         'bg-green-100  text-green-800  border-green-200',
    MODERATE:     'bg-yellow-100 text-yellow-800 border-yellow-200',
    LOW:          'bg-orange-100 text-orange-800 border-orange-200',
    UNACCEPTABLE: 'bg-red-100    text-red-800    border-red-200',
  };
  const cls = styles[band] ?? 'bg-gray-100 text-gray-700 border-gray-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {band ?? '—'}
    </span>
  );
}

// ─── RQBadge ────────────────────────────────────────────────────────────────
/**
 * Props: { level } — "RQ-0" | "RQ-1" | "RQ-2" | "RQ-3" | "RQ-4"
 */
export function RQBadge({ level }) {
  const styles = {
    'RQ-0': 'bg-green-100  text-green-800  border-green-200',
    'RQ-1': 'bg-blue-100   text-blue-800   border-blue-200',
    'RQ-2': 'bg-yellow-100 text-yellow-800 border-yellow-200',
    'RQ-3': 'bg-orange-100 text-orange-800 border-orange-200',
    'RQ-4': 'bg-red-100    text-red-800    border-red-200',
  };
  const cls = styles[level] ?? 'bg-gray-100 text-gray-700 border-gray-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold font-mono ${cls}`}>
      {level ?? '—'}
    </span>
  );
}

// ─── MVBadge ────────────────────────────────────────────────────────────────
/**
 * Props: { flag } — "MV_CLEAN" | "MV_CAUTION" | "MV_HIGH" | "MV_UNRESOLVED"
 */
export function MVBadge({ flag }) {
  const styles = {
    MV_CLEAN:      'bg-green-100  text-green-800  border-green-200',
    MV_CAUTION:    'bg-yellow-100 text-yellow-800 border-yellow-200',
    MV_HIGH:       'bg-orange-100 text-orange-800 border-orange-200',
    MV_UNRESOLVED: 'bg-red-100    text-red-800    border-red-200',
  };
  const cls = styles[flag] ?? 'bg-gray-100 text-gray-700 border-gray-200';
  const label = flag ? flag.replace('MV_', '') : '—';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {label}
    </span>
  );
}

// ─── OutputStateBadge ───────────────────────────────────────────────────────
/**
 * Props: { state } — "VISIBLE" | "VISIBLE_WITH_CAUTION" | "DOWNGRADED" |
 *                    "HIDDEN" | "BLOCKED" | "NOT_GENERATED"
 */
export function OutputStateBadge({ state }) {
  const styles = {
    VISIBLE:              'bg-green-100  text-green-800  border-green-200',
    VISIBLE_WITH_CAUTION: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    DOWNGRADED:           'bg-orange-100 text-orange-800 border-orange-200',
    HIDDEN:               'bg-gray-100   text-gray-600   border-gray-200',
    BLOCKED:              'bg-red-100    text-red-800    border-red-200',
    NOT_GENERATED:        'bg-gray-100   text-gray-500   border-gray-200',
  };
  const labels = {
    VISIBLE:              'Visible',
    VISIBLE_WITH_CAUTION: 'Visible w/ Caution',
    DOWNGRADED:           'Downgraded',
    HIDDEN:               'Hidden',
    BLOCKED:              'Blocked',
    NOT_GENERATED:        'Not Generated',
  };
  const cls = styles[state] ?? 'bg-gray-100 text-gray-700 border-gray-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {labels[state] ?? state ?? '—'}
    </span>
  );
}

// ─── ValidityBadge ──────────────────────────────────────────────────────────
/**
 * Props: { state } — "VALID" | "PASS_WITH_LIMITS" | "VALID_BUT_UNINTERPRETABLE" |
 *                    "INCOMPLETE" | "INVALID"
 */
export function ValidityBadge({ state }) {
  const styles = {
    VALID:                    'bg-green-100  text-green-800  border-green-200',
    PASS_WITH_LIMITS:         'bg-yellow-100 text-yellow-800 border-yellow-200',
    VALID_BUT_UNINTERPRETABLE:'bg-orange-100 text-orange-800 border-orange-200',
    INCOMPLETE:               'bg-gray-100   text-gray-600   border-gray-200',
    INVALID:                  'bg-red-100    text-red-800    border-red-200',
  };
  const labels = {
    VALID:                    'Valid',
    PASS_WITH_LIMITS:         'Pass with Limits',
    VALID_BUT_UNINTERPRETABLE:'Valid but Uninterpretable',
    INCOMPLETE:               'Incomplete',
    INVALID:                  'Invalid',
  };
  const cls = styles[state] ?? 'bg-gray-100 text-gray-700 border-gray-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-bold ${cls}`}>
      {labels[state] ?? state ?? '—'}
    </span>
  );
}
