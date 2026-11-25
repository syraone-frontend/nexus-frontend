/** Pure helpers for the User Management row actions (kept out of the component file for fast refresh). */

/** NULL is_active on legacy rows counts as active (same rule as the API). */
export const isActiveUser = (u) => u?.is_active !== false;

/**
 * The owner action only applies to a candidate with no owner yet: the API
 * refuses anything else (404 for non-candidates incl. legacy `user`, 409 when
 * already owned).
 */
export const canAssignOwner = (u) => u?.role === 'candidate' && !u?.created_by;

/** Assessors that can take a candidate, sorted by name. */
export function activeAssessors(users) {
  return (users || [])
    .filter((u) => u?.role === 'assessor' && isActiveUser(u))
    .sort((a, b) => String(a.full_name || '').localeCompare(String(b.full_name || '')));
}
