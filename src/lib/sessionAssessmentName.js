/**
 * The assessment's own name for a candidate session row.
 *
 * Candidate cards used to fall back to the use case ("Hiring",
 * "Development"), so two assessments under the same use case looked
 * identical. The name is the session's form/assessment title; fields are
 * checked in priority order so whichever one `/sessions/my/sessions`
 * carries is used. The use case is deliberately NOT a fallback — returns
 * null when no real name is available so callers can render a placeholder.
 */
const NAME_FIELDS = ['assessment_name', 'form_name', 'form_title', 'blueprint_title', 'role_title'];

export function sessionAssessmentName(session) {
  if (!session) return null;
  for (const field of NAME_FIELDS) {
    const value = session[field];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}
