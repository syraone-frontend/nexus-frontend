/**
 * Route → allowed roles, enforced by AppRoutes through ProtectedRoute.
 *
 * Keys are the exact `path` strings used in AppRoutes.jsx. A value of `null`
 * means any signed-in user. This is UX and defence in depth only — the
 * backend must still check roles on every endpoint.
 *
 * Role decisions come from product (remediation plan, Part 8a, 2026-10-27).
 */

export const STAFF = ['admin', 'assessor', 'manager', 'governance', 'analytics'];

const KNOWN_ROLES = [...STAFF, 'candidate'];

const ADMIN = ['admin'];
const ADMIN_ASSESSOR = ['admin', 'assessor'];
const BLUEPRINT_ROLES = ['admin', 'assessor', 'manager', 'governance'];
// Analytics users get aggregate stats only, never individual reports
const REPORT_ROLES = ['admin', 'assessor', 'manager', 'governance', 'candidate'];

export const ROUTE_ROLES = {
  '/dashboard': null,
  '/profile': null,
  '/settings': null,
  '/notifications': null,
  '/help': null,
  '/assessment/:sessionId': null,
  '/reviewer/blueprints/:id': null,

  '/reports': REPORT_ROLES,
  '/reports/:sessionId/:audience': REPORT_ROLES,

  '/assessments': ['candidate', 'admin'],
  '/coach': ['candidate', 'assessor', 'admin'],

  '/admin/agent-intake': ADMIN_ASSESSOR,
  '/admin/sessions': ADMIN_ASSESSOR,
  '/admin/sessions/:sessionId': ADMIN_ASSESSOR,
  '/admin/session-forms/:id': ADMIN_ASSESSOR,
  '/candidates': ADMIN_ASSESSOR,
  '/compare': ADMIN_ASSESSOR,
  '/interview-guide': ADMIN_ASSESSOR,
  '/interview-guide/:sessionId': ADMIN_ASSESSOR,
  '/dev-plan': ADMIN_ASSESSOR,
  '/dev-plan/:sessionId': ADMIN_ASSESSOR,
  '/cohort': ADMIN_ASSESSOR,

  // Sharing is for admins and hiring managers only
  '/share': ['admin', 'manager'],
  '/share/:sessionId': ['admin', 'manager'],

  '/admin/blueprints': BLUEPRINT_ROLES,
  '/admin/blueprints/:id': BLUEPRINT_ROLES,
  '/admin/blueprints/:id/history': BLUEPRINT_ROLES,
  '/admin/blueprints/:id/advanced': BLUEPRINT_ROLES,

  '/admin/governance': ['admin', 'governance'],
  // Release decisions on held reports (POST /reports/{id}/review)
  '/admin/report-reviews': ['admin', 'governance'],
  // Norms has no backend yet; hidden from everyone but admin and governance
  '/norms': ['admin', 'governance'],
  // GET /role-fit is admin + governance only on the backend
  '/role-fit/:sessionId/:blueprintId': ['admin', 'governance'],
  '/admin/analytics': ['admin', 'analytics'],
  // Outcome linkage: GET /outcomes (assessors see their own blueprints'),
  // POST /outcomes admin + governance only
  '/admin/outcomes': ['admin', 'governance', 'assessor'],
  // POST /teams/aggregate; analytics gets the aggregate-only view
  '/teams': ['admin', 'manager', 'analytics'],

  '/admin/item-banks': ADMIN,
  '/admin/item-explorer': ADMIN,
  '/admin/forms': ADMIN,
  // Form preview: GET /forms/{id} + /assessment-agent/preview/{id} are admin +
  // owning assessor; assessors reach it from the Assessment Agent page
  '/admin/forms/:formId': ADMIN_ASSESSOR,
  '/admin/assessments': ADMIN,
  // Legacy Assessment Agent page (not in the sidebar). Every /assessment-agent
  // endpoint is open to assessors (owner-scoped) on the backend.
  '/admin/assessment-agent': ADMIN_ASSESSOR,
  '/admin/scoring': ADMIN,
  // Assessors review QC/governance for the sessions they run (Sessions → QC)
  '/admin/qc': ADMIN_ASSESSOR,
  '/admin/context-form': ADMIN,
  '/admin/domain6': ADMIN,
  '/admin/role-fit': ADMIN,
  '/admin/users': ADMIN,
  '/admin/control-grid': ADMIN,
  // Governance is expected here too, but the audit endpoint is admin-only for now
  '/admin/audit': ADMIN,
  // Pending a product decision on who onboards
  '/onboarding': ADMIN,
};

/**
 * Whether `role` may open the route registered as `path`. A missing, legacy
 * (`user`) or unrecognised role gets candidate access; unknown paths are denied.
 */
export function canAccess(role, path) {
  if (!Object.hasOwn(ROUTE_ROLES, path)) return false;
  const allowed = ROUTE_ROLES[path];
  if (allowed === null) return true;
  return allowed.includes(KNOWN_ROLES.includes(role) ? role : 'candidate');
}
