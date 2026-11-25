import { describe, it, expect } from 'vitest';
import { isReleased, isHeldForReview, isInterpretationRestricted, canReviewReports, displayReleaseDecision } from '@/lib/reportRelease';
import { groupHeldBySession } from '@/api/reportReview';

const held = {
  id: 'r1', session_id: 's1', audience_type: 'admin', release_decision: 'restricted_pending_review',
  human_review_required: true, interpretation_restricted: true, review_reason_codes: ['QUALITY_COVERAGE_BELOW_THRESHOLD'],
};

describe('reportRelease', () => {
  it('treats a held report as held and restricted', () => {
    expect(isHeldForReview(held)).toBe(true);
    expect(isInterpretationRestricted(held)).toBe(true);
    expect(isReleased(held)).toBe(false);
  });

  it('an approved report is released although its stored flags still say restricted', () => {
    const approved = { ...held, release_decision: 'auto_release' };
    expect(isReleased(approved)).toBe(true);
    expect(isHeldForReview(approved)).toBe(false);
    expect(isInterpretationRestricted(approved)).toBe(false);
  });

  it('a normally released report is not held', () => {
    expect(isHeldForReview({ release_decision: 'auto_release_with_caution' })).toBe(false);
    expect(isHeldForReview(null)).toBe(false);
  });

  it('admin and governance review every report; an assessor only developmental ones (BUG-53)', () => {
    expect(canReviewReports('admin')).toBe(true);
    expect(canReviewReports('governance')).toBe(true);
    expect(canReviewReports('assessor')).toBe(true);
    expect(canReviewReports('manager')).toBe(false);
    expect(canReviewReports('candidate')).toBe(false);
    expect(canReviewReports('assessor', { use_case: 'developmental' })).toBe(true);
    expect(canReviewReports('assessor', { use_case: 'hiring_support_validated_blueprint' })).toBe(false);
    expect(canReviewReports('assessor', null)).toBe(false);
    expect(canReviewReports('governance', { use_case: 'hiring_support_validated_blueprint' })).toBe(true);
  });
});

describe('groupHeldBySession', () => {
  it('groups every held row of a session and merges queue trigger codes', () => {
    const rows = [
      held,
      { ...held, id: 'r2', audience_type: 'candidate' },
      { id: 'r3', session_id: 's2', release_decision: 'auto_release' },
    ];
    const groups = groupHeldBySession(rows, [{ report_id: 'r2', trigger_codes: ['PILOT_MODEL'] }]);
    expect(groups).toHaveLength(1);
    expect(groups[0].report_ids).toEqual(['r1', 'r2']);
    expect(groups[0].audiences).toEqual(['admin', 'candidate']);
    expect(groups[0].codes).toEqual(['QUALITY_COVERAGE_BELOW_THRESHOLD', 'PILOT_MODEL']);
  });
});

describe('groupHeldBySession with the queue as source of truth', () => {
  const rows = [
    held,
    { ...held, id: 'r2', audience_type: 'candidate' },
    { ...held, id: 'r9', session_id: 's9' }, // rejected earlier: still held, no pending review
  ];

  it('lists only queued reports once the queue could be read', () => {
    const groups = groupHeldBySession(rows, [{ report_id: 'r1', trigger_codes: [] }, { report_id: 'r2' }], { queueAuthoritative: true });
    expect(groups.map((g) => g.session_id)).toEqual(['s1']);
    expect(groups[0].report_ids).toEqual(['r1', 'r2']);
  });

  it('uses run-level queue entries as is and decides each run by its lead report', () => {
    const queue = [{
      report_id: 'r1', report_ids: ['r1', 'r2'], session_id: 's1', audiences: ['admin', 'candidate'],
      trigger_codes: ['PILOT_MODEL'], subject_name: 'Dana', generated_at: '2026-11-24T10:00:00Z',
    }];
    const groups = groupHeldBySession(rows, queue);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ session_id: 's1', subject_name: 'Dana', report_ids: ['r1'], audiences: ['admin', 'candidate'], codes: ['PILOT_MODEL'] });
  });
});

describe('displayReleaseDecision', () => {
  it('shows a reviewer approval as approved_after_review', () => {
    expect(displayReleaseDecision({
      release_decision: 'auto_release',
      layer_e: { release_decision: 'auto_release', released_after_review: true },
    })).toBe('approved_after_review');
  });

  it('keeps a genuine automatic release as is', () => {
    expect(displayReleaseDecision({ release_decision: 'auto_release', layer_e: {} })).toBe('auto_release');
  });

  it('keeps a held decision even if a layer carries the flag', () => {
    expect(displayReleaseDecision({
      release_decision: 'restricted_pending_review',
      layer_a: { released_after_review: true },
    })).toBe('restricted_pending_review');
  });
});

describe('candidateReportState', () => {
  it('is review for a held report, unavailable for an uninterpretable one, null once released', async () => {
    const { candidateReportState } = await import('@/lib/reportRelease');
    expect(candidateReportState({ release_decision: 'restricted_pending_review', validity_state: 'PASS_WITH_LIMITS' })).toBe('review');
    expect(candidateReportState({ release_decision: 'blocked' })).toBe('review');
    expect(candidateReportState({ validity_state: 'INVALID', release_decision: 'auto_release' })).toBe('unavailable');
    expect(candidateReportState({ validity_state: 'VALID_BUT_UNINTERPRETABLE', release_decision: 'restricted_pending_review' })).toBe('unavailable');
    expect(candidateReportState({ validity_state: 'PASS_WITH_LIMITS', release_decision: 'auto_release', human_review_required: true })).toBeNull();
    expect(candidateReportState(null)).toBeNull();
  });
});
