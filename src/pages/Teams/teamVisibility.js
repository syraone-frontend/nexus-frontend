/**
 * What each role may see of a team aggregate.
 *
 * Analytics sees aggregates only, and managers only hiring-manager material
 * (the aggregate is built from admin reports). For both, the profile is
 * suppressed below MIN_AGGREGATE_GROUP reports, dimensions measured in fewer
 * reports are dropped, and per-member extremes (range, complementary
 * coverage) are hidden. The backend counts reports (one per session), not
 * people, so this limits exposure but cannot guarantee distinct people.
 */

export const MIN_AGGREGATE_GROUP = 5;

export const AGGREGATE_ONLY_ROLES = ['analytics', 'manager'];

/** Smallest team a role may aggregate. */
export const minTeamSize = (role) => (AGGREGATE_ONLY_ROLES.includes(role) ? MIN_AGGREGATE_GROUP : 1);

/**
 * What a role may see of an aggregate. Returns `{ suppressed: true }` when the
 * whole profile must be hidden.
 */
export function visibleAggregate(data, role) {
  if (!data) return null;
  const aggregatesOnly = AGGREGATE_ONLY_ROLES.includes(role);
  const min = minTeamSize(role);
  const reports = Number(data.reports_found) || 0;
  if (aggregatesOnly && reports > 0 && reports < min) return { suppressed: true, reports_found: reports };
  const keep = (d) => !aggregatesOnly || (Number(d?.n) || 0) >= min;
  const list = (v) => (Array.isArray(v) ? v.filter(keep) : []);
  return {
    suppressed: false,
    reports_found: reports,
    dimensions: list(data.dimensions),
    strengths: list(data.strengths),
    gaps: list(data.gaps),
    complementary: aggregatesOnly ? [] : list(data.complementary),
    showRange: !aggregatesOnly,
    showComplementary: !aggregatesOnly,
  };
}
