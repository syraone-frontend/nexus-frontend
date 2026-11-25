/**
 * Pure lifecycle + diff helpers for the blueprint history page.
 *
 * Mirrors the backend rules (app/services/blueprint_service.py):
 *   VALID_TRANSITIONS, GOVERNANCE_REQUIRED, owner approval for assessors,
 * and the role guards on the /transition, /version, /translate,
 * /quality-score and /recompute-outcome-weights routes.
 */

export const VALID_TRANSITIONS = {
  draft: ['under_review'],
  under_review: ['approved', 'draft'],
  approved: ['validated', 'deprecated'],
  validated: ['deprecated'],
  deprecated: ['archived'],
  archived: [],
};

/** Targets the backend refuses without a written reason. */
export const REASON_REQUIRED = new Set(['approved', 'validated']);

/** Targets that retire a blueprint; the confirm is styled destructive. */
export const DESTRUCTIVE_TARGETS = new Set(['deprecated', 'archived']);

/** Lifecycle writers: POST /transition and POST /version. */
export const LIFECYCLE_ROLES = ['admin', 'governance', 'assessor'];
/** GET /quality-score. */
export const QUALITY_ROLES = ['admin', 'governance', 'manager', 'assessor'];
/**
 * POST /translate. The backend also lets a manager call it, but the manager
 * role is read-only on blueprints (PRD §9.8), so the write is not offered there.
 */
export const TRANSLATE_ROLES = ['admin', 'governance', 'assessor'];
/** POST /recompute-outcome-weights. */
export const OUTCOME_WEIGHT_ROLES = ['admin', 'governance'];

export const hasRole = (role, roles) => Boolean(role) && roles.includes(role);

/**
 * Lifecycle targets this role may request from `status`.
 *  - governance: every valid transition.
 *  - admin: every valid transition except approve/validate (governance-only).
 *  - assessor (only ever sees their own blueprints): no validate; may
 *    owner-approve from draft or under_review.
 *  - anyone else: nothing.
 */
export function availableTransitions(status, role) {
  const base = VALID_TRANSITIONS[status] || [];
  if (role === 'governance') return [...base];
  if (role === 'admin') return base.filter((s) => s !== 'approved' && s !== 'validated');
  if (role === 'assessor') {
    const out = base.filter((s) => s !== 'validated');
    if (status === 'draft' && !out.includes('approved')) out.push('approved');
    return out;
  }
  return [];
}

const SCALAR_FIELDS = [
  'role_title',
  'role_level',
  'job_family',
  'blueprint_version',
  'approval_status',
  'change_type',
  'change_summary',
];
const LIST_FIELDS = ['critical_outcomes', 'evidence_sources'];
const DIM_FIELDS = ['weight', 'required', 'target_level', 'excluded'];

const listText = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))) : []);

/**
 * Compare two serialized blueprints (`a` = older, `b` = newer).
 * Returns { fields: [{field, before, after}], lists: [{field, added, removed}],
 *           dimensions: [{dimension_id, kind: 'added'|'removed'|'changed', changes}] }
 */
export function computeBlueprintDiff(a, b) {
  const fields = [];
  for (const f of SCALAR_FIELDS) {
    const before = a?.[f] ?? null;
    const after = b?.[f] ?? null;
    if (before !== after) fields.push({ field: f, before, after });
  }

  const lists = [];
  for (const f of LIST_FIELDS) {
    const before = listText(a?.[f]);
    const after = listText(b?.[f]);
    const added = after.filter((x) => !before.includes(x));
    const removed = before.filter((x) => !after.includes(x));
    if (added.length || removed.length) lists.push({ field: f, added, removed });
  }

  const byId = (bp) => new Map((bp?.dimensions || []).map((d) => [d.dimension_id, d]));
  const da = byId(a);
  const db = byId(b);
  const dimensions = [];
  for (const [id, dim] of db) {
    if (!da.has(id)) {
      dimensions.push({ dimension_id: id, kind: 'added', changes: [], after: dim });
      continue;
    }
    const prev = da.get(id);
    const changes = DIM_FIELDS
      .filter((f) => (prev[f] ?? null) !== (dim[f] ?? null))
      .map((f) => ({ field: f, before: prev[f] ?? null, after: dim[f] ?? null }));
    if (changes.length) dimensions.push({ dimension_id: id, kind: 'changed', changes });
  }
  for (const [id, dim] of da) {
    if (!db.has(id)) dimensions.push({ dimension_id: id, kind: 'removed', changes: [], before: dim });
  }
  dimensions.sort((x, y) => x.dimension_id.localeCompare(y.dimension_id));

  return { fields, lists, dimensions };
}

export function isEmptyDiff(diff) {
  return !diff.fields.length && !diff.lists.length && !diff.dimensions.length;
}
