import api from '@/lib/http';

/** Every active (not archived) development plan on a session, from all authors. */
export async function listDevPlansForSession(sessionId) {
  const res = await api.get(`/dev-plans/session/${sessionId}`);
  return Array.isArray(res.data) ? res.data : [];
}

/** Archive a plan. The backend only lets a plan's author archive it. */
export async function archiveDevPlan(planId) {
  const res = await api.delete(`/dev-plans/${planId}`);
  return res.data;
}
