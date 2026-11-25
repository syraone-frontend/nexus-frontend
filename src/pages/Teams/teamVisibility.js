/**
 * What each role may see of a team aggregate. The analytics role sees
 * aggregates only: below MIN_ANALYTICS_GROUP assessed members the profile is
 * suppressed, thinly measured dimensions are dropped, and per-member extremes
 * (range, complementary coverage) are hidden.
 */

export const MIN_ANALYTICS_GROUP = 5;

/** Smallest team a role may aggregate. */
export const minTeamSize = (role) => (role === 'analytics' ? MIN_ANALYTICS_GROUP : 1);

/**
 * What a role may see of an aggregate. Returns `{ suppressed: true }` when the
 * whole profile must be hidden.
 */
export function visibleAggregate(data, role) {
  if (!data) return null;
  const aggregatesOnly = role === 'analytics';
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
