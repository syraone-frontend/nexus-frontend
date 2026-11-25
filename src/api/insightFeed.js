import api from '@/lib/http';

/**
 * Feed entry types never shown in the UI.
 *
 * - `projection` ("Future Self") is built from the average of every visible
 *   dimension score, which is an overall/composite score.
 * - `readiness` ("Leadership Readiness") is a verdict band ("Ready Now",
 *   "Developing", ...) cut from a weighted composite across nine dimensions
 *   from four domains, with missing dimensions filled in as 50.
 *
 * The PRD forbids a composite score or overall verdict anywhere, so both are
 * dropped on the client until the backend stops emitting them.
 */
export const HIDDEN_INSIGHT_TYPES = new Set(['projection', 'readiness']);

/** Feed entries safe to show, in feed order. Tolerates a missing/odd payload. */
export function visibleInsights(payload) {
  const feed = Array.isArray(payload?.feed) ? payload.feed : [];
  return feed.filter((item) => item && !HIDDEN_INSIGHT_TYPES.has(item.type));
}

/**
 * Staff insight feed for one session's latest report.
 * GET /insight-feed/admin/{session_id} (admin, governance, assessor; an
 * assessor only for their own candidates, others get a 404).
 */
export async function getSessionInsightFeed(sessionId) {
  const { data } = await api.get(`/insight-feed/admin/${sessionId}`);
  return data;
}
