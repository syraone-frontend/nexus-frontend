import { describe, it, expect } from 'vitest';
import enCommon from '../locales/en/common.json';
import enAuth from '../locales/en/auth.json';
import enDashboard from '../locales/en/dashboard.json';
import enAssessment from '../locales/en/assessment.json';
import enReports from '../locales/en/reports.json';
import enAdmin from '../locales/en/admin.json';
import enGlossary from '../locales/en/glossary.json';
import enErrors from '../locales/en/errors.json';
import enCandidates from '../locales/en/candidates.json';

import arCommon from '../locales/ar/common.json';
import arAuth from '../locales/ar/auth.json';
import arDashboard from '../locales/ar/dashboard.json';
import arAssessment from '../locales/ar/assessment.json';
import arReports from '../locales/ar/reports.json';
import arAdmin from '../locales/ar/admin.json';
import arGlossary from '../locales/ar/glossary.json';
import arErrors from '../locales/ar/errors.json';
import arCandidates from '../locales/ar/candidates.json';

const namespaces = {
  common: [enCommon, arCommon],
  auth: [enAuth, arAuth],
  dashboard: [enDashboard, arDashboard],
  assessment: [enAssessment, arAssessment],
  reports: [enReports, arReports],
  admin: [enAdmin, arAdmin],
  glossary: [enGlossary, arGlossary],
  errors: [enErrors, arErrors],
  candidates: [enCandidates, arCandidates],
};

// Strip i18next plural suffixes (`_zero|_one|_two|_few|_many|_other`) so
// the cross-language key comparison treats `minutes_one` and `minutes_other`
// (English) as the same logical key as `minutes_zero|two|few|many` (Arabic).
// English Plural Rule = 2 forms, Arabic Plural Rule = 6 forms; without this
// transform the coverage test would flag legitimate Arabic plural forms as
// "extra" keys and all but `_other` as "missing" in English.
function flatKeys(obj, prefix = '') {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    if (k === '_meta') continue;
    const baseKey = k.replace(/_(zero|one|two|few|many|other)$/, '');
    const path = prefix ? `${prefix}.${baseKey}` : baseKey;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out.push(...flatKeys(v, path));
    } else {
      out.push(path);
    }
  }
  // Dedupe — multiple plural variants collapse to a single base key.
  return [...new Set(out)];
}

describe('i18n coverage', () => {
  for (const [ns, [en, ar]] of Object.entries(namespaces)) {
    it(`${ns}: every English key exists in Arabic`, () => {
      const enKeys = new Set(flatKeys(en));
      const arKeys = new Set(flatKeys(ar));
      const missing = [...enKeys].filter((k) => !arKeys.has(k));
      expect(missing, `missing in ar/${ns}.json: ${missing.join(', ')}`).toHaveLength(0);
    });

    it(`${ns}: every Arabic key exists in English`, () => {
      const enKeys = new Set(flatKeys(en));
      const arKeys = new Set(flatKeys(ar));
      const extra = [...arKeys].filter((k) => !enKeys.has(k));
      expect(extra, `extra in ar/${ns}.json (not in en): ${extra.join(', ')}`).toHaveLength(0);
    });
  }
});
