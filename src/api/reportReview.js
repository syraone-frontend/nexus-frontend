import api from '@/lib/http';
import { isHeldForReview } from '@/lib/reportRelease';

/**
 * Human review of held reports.
 *
 *   GET  /reports/review-queue          pending reviews {id, report_id, trigger_codes, created_at}
 *   POST /reports/{report_id}/review    {status: approved|rejected|revised, notes}
 *
 * A review belongs to one report row, but a session has a row per audience
 * (and language), so a decision is applied to every held row of the session:
 * approving only the admin row would leave the candidate's copy held.
 */

/** Pending reviews; [] when the caller can't read the queue (old backends 403 governance). */
export async function getReviewQueue() {
  try {
    const { data } = await api.get('/reports/review-queue');
    return { items: Array.isArray(data) ? data : [], forbidden: false };
  } catch (err) {
    if (err?.response?.status === 403) return { items: [], forbidden: true };
    throw err;
  }
}

export async function submitReportReview(reportId, status, notes) {
  const body = { status };
  if (notes && notes.trim()) body.notes = notes.trim();
  const { data } = await api.post(`/reports/${reportId}/review`, body);
  return data;
}

/**
 * Apply one decision to the given held report rows. Resolves to
 * `{ ok: [ids], failed: [{ id, error }] }`; never throws, so a caller can say
 * how many rows were released.
 */
export async function reviewReports(reportIds, status, notes) {
  const ok = [];
  const failed = [];
  for (const id of [...new Set(reportIds)]) {
    try {
      await submitReportReview(id, status, notes);
      ok.push(id);
    } catch (error) {
      failed.push({ id, error });
    }
  }
  return { ok, failed };
}

/** Every held report row of one session (all audiences and languages). */
export async function heldReportsForSession(sessionId) {
  const { data } = await api.get(`/reports/session/${sessionId}`);
  return (Array.isArray(data) ? data : []).filter(isHeldForReview);
}

/** Group held rows by session, newest first, merging the queue's trigger codes. */
export function groupHeldBySession(reports, queue = []) {
  const triggersByReport = new Map(
    (queue || []).map((q) => [String(q.report_id), q.trigger_codes || []]),
  );
  const queued = new Set(triggersByReport.keys());
  const bySession = new Map();
  for (const r of reports || []) {
    if (!r?.session_id) continue;
    if (!isHeldForReview(r) && !queued.has(String(r.id))) continue;
    let group = bySession.get(r.session_id);
    if (!group) {
      group = {
        session_id: r.session_id,
        subject_name: r.subject_name,
        subject_email: r.subject_email,
        use_case: r.use_case,
        validity_state: r.validity_state,
        generated_at: r.generated_at,
        report_ids: [],
        audiences: [],
        codes: [],
      };
      bySession.set(r.session_id, group);
    }
    group.report_ids.push(r.id);
    if (r.audience_type && !group.audiences.includes(r.audience_type)) group.audiences.push(r.audience_type);
    const codes = [
      ...(r.review_reason_codes || []),
      ...(r.triggers_fired || []),
      ...(triggersByReport.get(String(r.id)) || []),
    ];
    for (const c of codes) if (c && !group.codes.includes(c)) group.codes.push(c);
    if (r.generated_at && (!group.generated_at || r.generated_at > group.generated_at)) {
      group.generated_at = r.generated_at;
    }
  }
  return [...bySession.values()].sort((a, b) => String(b.generated_at || '').localeCompare(String(a.generated_at || '')));
}
