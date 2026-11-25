import api from '@/lib/http';

/**
 * Admin / analytics endpoints that had no client yet.
 *
 * Role guards (backend):
 *   GET   /analytics/dashboard-summary   admin, analytics (aggregates only)
 *   PATCH /admin/users/{id}/owner        admin
 *   PATCH /admin/users/{id}/status       admin
 *   POST  /admin/retention/purge         admin (no dry-run)
 *   GET   /admin/v1-config               any signed-in user
 */

/** Platform-wide counts + blueprint status breakdown (plus the /overview blocks). */
export async function getDashboardSummary() {
  const res = await api.get('/analytics/dashboard-summary');
  return res.data || {};
}

/** Give an unowned candidate to an assessor. 409 if already owned. */
export async function assignCandidateOwner(userId, assessorId) {
  const res = await api.patch(`/admin/users/${userId}/owner`, { assessor_id: assessorId });
  return res.data;
}

/** Activate or deactivate an account. 409 when an admin deactivates themselves. */
export async function setUserActive(userId, isActive) {
  const res = await api.patch(`/admin/users/${userId}/status`, { is_active: Boolean(isActive) });
  return res.data;
}

/** Run the PRD 9.6 retention purge now. Returns `{ status, deleted: { table: count } }`. */
export async function purgeExpiredData() {
  const res = await api.post('/admin/retention/purge');
  return res.data || {};
}

/** Retention windows the purge enforces (`retention.data_months`, `audit_months`, ...). */
export async function getV1Config() {
  const res = await api.get('/admin/v1-config');
  return res.data || {};
}

/** `deleted` map as [table, count] rows, largest first; tolerates a missing map. */
export function purgeRows(result) {
  const deleted = result?.deleted;
  if (!deleted || typeof deleted !== 'object') return [];
  return Object.entries(deleted)
    .map(([table, n]) => [table, Number(n) || 0])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
