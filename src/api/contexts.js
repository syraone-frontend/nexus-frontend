import api from '@/lib/http';

/** Role-context forms of a session, newest first (admin, assessor, manager). */
export async function listContextsForSession(sessionId) {
  const res = await api.get(`/contexts/session/${sessionId}`);
  return Array.isArray(res.data) ? res.data : [];
}

/** One context form by id. */
export async function getContext(contextId) {
  const res = await api.get(`/contexts/${contextId}`);
  return res.data;
}

/** The 1..5 demand ratings of a context, in the order the context form asks them. */
export const CONTEXT_SCALE_FIELDS = [
  'ambiguity_level', 'decision_stakes', 'time_pressure', 'regulatory_constraint',
  'autonomy_level', 'stakeholder_complexity', 'interdependence_level',
  'innovation_demand', 'execution_precision_demand', 'customer_exposure',
  'conflict_load', 'change_velocity', 'failure_cost',
];

/** Completeness arrives as a 0..1 fraction; show a clamped whole percent. */
export function completenessPct(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.min(1, Math.max(0, n)) * 100);
}
