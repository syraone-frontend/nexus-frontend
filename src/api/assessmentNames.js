import { useEffect, useState } from 'react';
import api from '@/lib/http';

/**
 * Assessment names for the Insights pickers (Dev Plan, Interview Guide,
 * Compare, Cohort).
 *
 * `/reports` rows carry the candidate (subject_name) but not the assessment
 * they took, so one person with several assessments shows up as identical
 * rows. The assessment name lives on the session's form (`form_name` on
 * `/sessions/admin/all`, the same field the Sessions page shows), so it is
 * joined in by session_id. Both endpoints are open to the same roles
 * (admin + assessor) as the Insights pages.
 *
 * Failure is non-fatal: the pickers still work, rows just show the
 * "assessment name unavailable" fallback.
 */
export async function fetchAssessmentNames() {
  const res = await api.get('/sessions/admin/all?include_voided=true');
  const rows = Array.isArray(res.data) ? res.data : (res.data?.sessions || []);
  const names = {};
  for (const s of rows) {
    const name = typeof s?.form_name === 'string' ? s.form_name.trim() : '';
    if (s?.id && name) names[s.id] = name;
  }
  return names;
}

/**
 * session_id -> assessment name; `{}` while loading, if the lookup fails, or
 * while `enabled` is false (e.g. a detail view that shows no picker).
 */
export function useAssessmentNames(enabled = true) {
  const [names, setNames] = useState({});
  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    fetchAssessmentNames()
      .then((n) => { if (!cancelled) setNames(n); })
      .catch(() => { /* graceful: labels fall back to "unavailable" */ });
    return () => { cancelled = true; };
  }, [enabled]);
  return names;
}

/**
 * The assessment name for one report row: a name the row already carries
 * (if the backend starts sending one) wins over the session lookup. Never
 * falls back to the candidate name or ID. Returns null when unknown.
 */
export function assessmentNameFor(row, names) {
  const own = row?.assessment_name || row?.form_name;
  if (typeof own === 'string' && own.trim()) return own.trim();
  return (row?.session_id && names?.[row.session_id]) || null;
}

/** Report rows with `assessment_name` filled in from the session lookup. */
export function withAssessmentNames(rows, names) {
  if (!Array.isArray(rows)) return rows;
  return rows.map((r) => {
    const assessment_name = assessmentNameFor(r, names);
    return assessment_name === (r.assessment_name ?? null) ? r : { ...r, assessment_name };
  });
}
