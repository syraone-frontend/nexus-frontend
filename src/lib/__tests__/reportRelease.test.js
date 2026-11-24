import { describe, it, expect } from 'vitest';
import { isReleased, isHeldForReview, isInterpretationRestricted, canReviewReports } from '@/lib/reportRelease';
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

  it('only admin and governance review reports', () => {
    expect(canReviewReports('admin')).toBe(true);
    expect(canReviewReports('governance')).toBe(true);
    expect(canReviewReports('assessor')).toBe(false);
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
