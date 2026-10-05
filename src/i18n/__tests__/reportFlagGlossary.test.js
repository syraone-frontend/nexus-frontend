/**
 * Every report flag the backend can emit needs a glossary entry.
 *
 * ReportViewer renders these as chips via glossaryLabel(). A missing key falls
 * back to the raw code with underscores swapped for spaces, so an Arabic
 * report showed "QUALITY VALIDITY BELOW THRESHOLD" in the restriction notice.
 * Only the coverage variant had been added; validity, reliability and fairness
 * were never there.
 */
import { describe, it, expect } from 'vitest';

import en from '../locales/en/glossary.json';
import ar from '../locales/ar/glossary.json';
import { toGlossaryKey } from '../enumLabel';

// Mirrors the codes governance/human_review can put in
// review_reason_codes or triggers_fired.
const BACKEND_REPORT_FLAGS = [
  'QUALITY_COVERAGE_BELOW_THRESHOLD',
  'QUALITY_VALIDITY_BELOW_THRESHOLD',
  'QUALITY_RELIABILITY_BELOW_THRESHOLD',
  'QUALITY_FAIRNESS_BELOW_THRESHOLD',
  'PILOT_MODEL',
  'CONFLICTING_SIGNALS',
  'LOW_CONFIDENCE_CRITICAL',
  'RESPONSE_QUALITY_CONCERN',
];

const ARABIC = /[؀-ۿ]/;

describe('reportFlag glossary', () => {
  it.each(BACKEND_REPORT_FLAGS)('%s has an English label', (code) => {
    expect(en.reportFlag[toGlossaryKey(code)]).toBeTruthy();
  });

  it.each(BACKEND_REPORT_FLAGS)('%s has an Arabic label', (code) => {
    expect(ar.reportFlag[toGlossaryKey(code)]).toBeTruthy();
  });

  it.each(BACKEND_REPORT_FLAGS)('%s Arabic label is actually Arabic', (code) => {
    expect(ar.reportFlag[toGlossaryKey(code)]).toMatch(ARABIC);
  });

  it('en and ar stay in parity', () => {
    expect(Object.keys(ar.reportFlag).sort()).toEqual(
      Object.keys(en.reportFlag).sort(),
    );
  });
});
