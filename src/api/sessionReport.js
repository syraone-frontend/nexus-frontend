import api from '@/lib/http';

/**
 * Fetch the most useful report for a session for the staff insight views
 * (Compare, Cohort, Interview Guide, Dev Plan). Those views need full dimension
 * scores, which only the admin/assessor audiences carry — the candidate
 * audience hides raw scores.
 *
 * Looks up the session's generated reports, picks the first audience available
 * in `prefer` order, then fetches that audience's full payload via the correct
 * `/reports/session/{id}/audience/{type}` route.
 *
 * @param {string} sessionId
 * @param {string[]} [prefer] audience preference order
 * @returns {Promise<object>} the full report payload
 * @throws {Error} with `code === 'NO_FULL_REPORT'` (and `.available` audiences)
 *   when none of the preferred audiences have been generated yet.
 */
export async function getBestSessionReport(sessionId, prefer = ['admin', 'assessor']) {
  const { data } = await api.get(`/reports/session/${sessionId}`);
  const list = Array.isArray(data) ? data : [];
  const picked = prefer.find((a) => list.some((r) => r.audience_type === a));
  if (!picked) {
    const err = new Error('NO_FULL_REPORT');
    err.code = 'NO_FULL_REPORT';
    err.available = list.map((r) => r.audience_type);
    throw err;
  }
  const full = await api.get(`/reports/session/${sessionId}/audience/${picked}`);
  return full.data;
}
