/**
 * Release state of a report, from the fields every report payload carries
 * (list rows and full reports alike).
 *
 * Approving a held report (POST /reports/{id}/review) only rewrites the row's
 * top-level `release_decision` to "auto_release"; the stored layer_a/layer_e
 * blobs keep `interpretation_restricted: true` and `human_review_required:
 * true`, and the API reads those first. So a released decision wins over the
 * flags here, or an approved report would keep rendering as restricted.
 */

const RELEASED = new Set(['auto_release', 'auto_release_with_caution']);
const HELD = new Set(['blocked', 'restricted_pending_review', 'hold']);

const decisionOf = (report) => String(report?.release_decision || '').toLowerCase();

/** True once the release gate (or a reviewer) has let the report out. */
export function isReleased(report) {
  return RELEASED.has(decisionOf(report));
}

/**
 * The release decision to display. A reviewer's approval is stored as
 * "auto_release" plus `released_after_review` on the layers, so show it as
 * "approved_after_review" rather than as an automatic release.
 */
export function displayReleaseDecision(report) {
  if (!report) return '';
  if (isReleased(report) && (report.layer_e?.released_after_review || report.layer_a?.released_after_review)) {
    return 'approved_after_review';
  }
  return report.release_decision || report.layer_e?.release_decision || report.layer_a?.release_decision || '';
}

/** True while a report waits for a human release decision. */
export function isHeldForReview(report) {
  if (!report || isReleased(report)) return false;
  return Boolean(
    HELD.has(decisionOf(report))
      || report.human_review_required
      || report.interpretation_restricted
      || report.layer_a?.interpretation_restricted
      || report.layer_e?.interpretation_restricted,
  );
}

const UNINTERPRETABLE = new Set(['INVALID', 'VALID_BUT_UNINTERPRETABLE']);

/**
 * What a candidate can do with their report, from a list row or a full report:
 * 'unavailable' (no interpretable result, final), 'review' (held for a human
 * release decision) or null (released, open it). Same order as the backend's
 * candidate gate (RESULTS_UNAVAILABLE before RESULTS_NOT_READY).
 */
export function candidateReportState(report) {
  if (!report) return null;
  if (UNINTERPRETABLE.has(String(report.validity_state || '').toUpperCase())) return 'unavailable';
  if (isHeldForReview(report)) return 'review';
  return null;
}

/** Interpretation restricted pending review, and not released since. */
export function isInterpretationRestricted(report) {
  if (!report || isReleased(report)) return false;
  return Boolean(
    report.interpretation_restricted
      ?? report.layer_a?.interpretation_restricted
      ?? report.layer_e?.interpretation_restricted,
  );
}

/** Roles that may approve or reject a held report. */
export const REPORT_REVIEW_ROLES = ['admin', 'governance', 'assessor'];

/**
 * Whether `role` may decide this held report. Admin and governance decide
 * every report; an assessor only developmental ones (PRD 9.11) of their own
 * candidates (they only ever see their own; the backend enforces ownership
 * too). Without a report, whether the role may review at all.
 */
export function canReviewReports(role, report) {
  if (!REPORT_REVIEW_ROLES.includes(role)) return false;
  if (role !== 'assessor' || report === undefined) return true;
  return report?.use_case === 'developmental';
}
