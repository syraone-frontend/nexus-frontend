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

/**
 * The report ids to POST a decision on for one session. A backend whose queue
 * has run-level entries (`report_ids`) decides a whole run per call, so only
 * each entry's `report_id` is sent (a per-row loop there would write a second
 * rejected review for every sibling). Otherwise every held row of the session.
 */
export async function reviewTargetsForSession(sessionId) {
  const { items } = await getReviewQueue().catch(() => ({ items: [] }));
  const runEntries = items.filter((q) => Array.isArray(q?.report_ids) && String(q.session_id) === String(sessionId));
  if (runEntries.length) return runEntries.map((q) => q.report_id);
  return (await heldReportsForSession(sessionId)).map((r) => r.id);
}

/** Every held report row of one session (all audiences and languages). */
export async function heldReportsForSession(sessionId) {
  const { data } = await api.get(`/reports/session/${sessionId}`);
  return (Array.isArray(data) ? data : []).filter(isHeldForReview);
}

/**
 * Backends whose queue is built from the held reports themselves (one entry
 * per session + scoring run, with `report_ids`) are the source of truth: a
 * rejected submission leaves that queue but its reports stay held, so building
 * from the list rows would show it again forever. One POST on the entry's
 * `report_id` decides the whole run there, so only that id is sent.
 */
function groupFromRunQueue(reports, queue) {
  const rowsById = new Map((reports || []).filter((r) => r?.id).map((r) => [String(r.id), r]));
  const bySession = new Map();
  for (const q of queue) {
    const sessionId = q.session_id || rowsById.get(String(q.report_id))?.session_id;
    if (!sessionId || !q.report_id) continue;
    const row = rowsById.get(String(q.report_id)) || {};
    let group = bySession.get(sessionId);
    if (!group) {
      group = {
        session_id: sessionId,
        subject_name: q.subject_name ?? row.subject_name,
        subject_email: q.subject_email ?? row.subject_email,
        use_case: q.use_case ?? row.use_case,
        validity_state: q.validity_state ?? row.validity_state,
        generated_at: q.generated_at ?? row.generated_at,
        report_ids: [],
        audiences: [],
        codes: [],
      };
      bySession.set(sessionId, group);
    }
    // can_decide (BUG-55): whether the caller may approve/reject this entry.
    if (typeof q.can_decide === 'boolean') group.can_decide = (group.can_decide ?? true) && q.can_decide;
    if (!group.report_ids.includes(q.report_id)) group.report_ids.push(q.report_id);
    for (const a of q.audiences || [q.audience_type]) if (a && !group.audiences.includes(a)) group.audiences.push(a);
    for (const c of q.trigger_codes || []) if (c && !group.codes.includes(c)) group.codes.push(c);
    if (q.generated_at && (!group.generated_at || q.generated_at > group.generated_at)) group.generated_at = q.generated_at;
  }
  return [...bySession.values()].sort((a, b) => String(b.generated_at || '').localeCompare(String(a.generated_at || '')));
}

/**
 * Group held rows by session, newest first, merging the queue's trigger codes.
 *
 * `queueAuthoritative` (the queue was read, not 403): only queued reports are
 * listed, since a report without a pending review can't be decided and a
 * rejected one would otherwise stay listed (its release_decision stays held).
 * Without it (queue closed to this role) every held row is listed.
 */
export function groupHeldBySession(reports, queue = [], { queueAuthoritative = false } = {}) {
  if ((queue || []).some((q) => Array.isArray(q?.report_ids))) return groupFromRunQueue(reports, queue);
  const triggersByReport = new Map(
    (queue || []).map((q) => [String(q.report_id), q.trigger_codes || []]),
  );
  const queued = new Set(triggersByReport.keys());
  const bySession = new Map();
  for (const r of reports || []) {
    if (!r?.session_id) continue;
    if (queueAuthoritative ? !queued.has(String(r.id)) : (!isHeldForReview(r) && !queued.has(String(r.id)))) continue;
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
