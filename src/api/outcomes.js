import api from '@/lib/http';

/**
 * Outcome linkage: an observed on-the-job result (a 0..1 performance value
 * under a named metric) recorded against a blueprint + candidate session.
 *
 * Backend: POST /outcomes is admin/governance only; GET /outcomes is open to
 * any signed-in user but assessor-scoped to their own blueprints.
 */

/** Outcome records, newest observed first; `blueprintId` narrows to one blueprint. */
export async function listOutcomes(blueprintId) {
  const params = blueprintId ? { blueprint_id: blueprintId } : undefined;
  const res = await api.get('/outcomes', params ? { params } : undefined);
  return Array.isArray(res.data) ? res.data : [];
}

/**
 * Record an outcome. Blank optional fields are dropped so the backend applies
 * its own defaults (observed_at → now).
 * @param {{ blueprint_id: string, candidate_session_id: string,
 *           performance_metric: string, performance_value: number,
 *           observed_at?: string, notes?: string }} payload
 */
export async function createOutcome(payload) {
  const body = {
    blueprint_id: payload.blueprint_id,
    candidate_session_id: payload.candidate_session_id,
    performance_metric: String(payload.performance_metric || '').trim(),
    performance_value: Number(payload.performance_value),
  };
  if (payload.observed_at) body.observed_at = payload.observed_at;
  const notes = String(payload.notes || '').trim();
  if (notes) body.notes = notes;
  const res = await api.post('/outcomes', body);
  return res.data;
}
