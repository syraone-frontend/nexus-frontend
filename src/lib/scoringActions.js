/**
 * Shared helpers for the staff "score" and "generate reports" actions.
 *
 * Since the backend scores a session as soon as it is completed, a manual
 * `POST /scoring/trigger/{id}` on a completed session usually answers
 * 409 CONFLICT ("already scored", or "already being scored"). That is not a
 * failure for the UI: the session has (or is getting) a scoring run, so the
 * caller can go on to generate reports.
 *
 * `POST /reports/generate/{id}` answers 200 `{ reports: [...] }` where each
 * item is `{ audience, ok: true, ... }` or `{ audience, ok: false, error_code,
 * detail }`, and 502 REPORT_GENERATION_FAILED when every audience failed.
 */
import api from '@/lib/http';

/**
 * Trigger scoring, treating 409 as "already scored".
 * Resolves `{ alreadyScored: false, run }` on a fresh run and
 * `{ alreadyScored: true, run: null }` on 409. Any other error is rethrown.
 */
export async function triggerScoringAllowingConflict(sessionId) {
  try {
    const res = await api.post(`/scoring/trigger/${sessionId}`);
    return { alreadyScored: false, run: res.data };
  } catch (err) {
    if (err?.response?.status === 409) return { alreadyScored: true, run: null };
    throw err;
  }
}

/** The `ok: false` items of a `/reports/generate` response body. */
export function failedReportItems(data) {
  const reports = Array.isArray(data?.reports) ? data.reports : [];
  return reports.filter((r) => r && r.ok === false);
}

/**
 * Generate candidate + admin reports for a session.
 * Resolves `{ failed }` (the `ok: false` items); rejects on HTTP errors
 * such as 502 REPORT_GENERATION_FAILED.
 */
export async function generateSessionReports(sessionId, language) {
  const res = await api.post(
    `/reports/generate/${sessionId}?audiences=candidate&audiences=admin&language=${language}`,
  );
  return { failed: failedReportItems(res.data) };
}
