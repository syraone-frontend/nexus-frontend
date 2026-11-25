import api from '@/lib/http';

/**
 * Feed entry types never shown in the UI.
 *
 * `projection` ("Future Self") is built from the average of every visible
 * dimension score, which is an overall/composite score. The PRD forbids a
 * composite score anywhere, so the entry is dropped on the client until the
 * backend stops emitting it.
 */
export const HIDDEN_INSIGHT_TYPES = new Set(['projection']);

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
