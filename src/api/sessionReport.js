import api from '@/lib/http';
import { normalizeLanguage } from '@/api/userPreferences';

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
/**
 * Collapse a flat report list (the `/reports` endpoint returns one row per
 * session+audience) to one entry per session, keeping the first occurrence.
 * The list is ordered newest-first, so the newest report per session wins.
 * Used by the cross-session pickers (Compare, Cohort, Interview Guide, Dev Plan)
 * so a candidate with both an admin and a candidate report isn't listed twice.
 *
 * @param {Array<{session_id: string}>} reports
 * @returns {Array} one row per session_id
 */
export function dedupeReportsBySession(reports) {
  const seen = new Set();
  const out = [];
  for (const r of Array.isArray(reports) ? reports : []) {
    if (!r || seen.has(r.session_id)) continue;
    seen.add(r.session_id);
    out.push(r);
  }
  return out;
}

export async function getBestSessionReport(sessionId, prefer = ['admin', 'assessor'], language = 'en') {
  const reportLanguage = normalizeLanguage(language);
  const { data } = await api.get(`/reports/session/${sessionId}?language=${reportLanguage}`);
  const list = Array.isArray(data) ? data : [];
  const picked = prefer.find((a) => list.some((r) => r.audience_type === a));
  if (!picked) {
    const err = new Error('NO_FULL_REPORT');
    err.code = 'NO_FULL_REPORT';
    err.available = list.map((r) => r.audience_type);
    throw err;
  }
  const full = await api.get(`/reports/session/${sessionId}/audience/${picked}?language=${reportLanguage}`);
  return full.data;
}
