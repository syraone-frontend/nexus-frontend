/**
 * Which report audiences each role may open, and which one it opens by default.
 *
 * Product decision (remediation plan, Part 8a, Q1):
 *   candidate  → candidate report only (short, supportive; no scores or flags)
 *   assessor   → assessor report
 *   manager    → hiring_manager report
 *   governance → admin report
 *   analytics  → aggregate stats only, no individual reports
 *   admin      → every audience
 *
 * This is the UI side only; the backend must refuse other audiences too.
 */

const POLICY = {
  admin: { default: 'admin', allowed: ['admin', 'candidate', 'assessor', 'hiring_manager'] },
  governance: { default: 'admin', allowed: ['admin'] },
  assessor: { default: 'assessor', allowed: ['assessor'] },
  manager: { default: 'hiring_manager', allowed: ['hiring_manager'] },
  analytics: { default: null, allowed: [] },
  candidate: { default: 'candidate', allowed: ['candidate'] },
};

// A missing, legacy (`user`) or unrecognised role gets the candidate view
const policyFor = (role) => (Object.hasOwn(POLICY, role) ? POLICY[role] : POLICY.candidate);

export function defaultAudienceForRole(role) {
  return policyFor(role).default;
}

export function allowedAudiencesForRole(role) {
  return [...policyFor(role).allowed];
}
