import { useTranslation } from 'react-i18next';

/**
 * Ordered list of evidence categories for the agent intake flow.
 * Matches EVIDENCE_CATEGORIES in the backend intake service.
 * Source of truth: backend/app/services/intake_service.py
 *
 * Stable structure: each entry has a `key` (matches backend stage id) and
 * a `num` (display ordinal "01"…"10"). Only `name` is user-facing and
 * runs through i18n via the `useIntakeCategories` hook below.
 */

/** Stable, language-independent category metadata. */
const CATEGORY_KEYS = [
  { key: 'role_identity',           num: '01', i18nKey: 'roleIdentity' },
  { key: 'job_purpose',             num: '02', i18nKey: 'jobPurpose' },
  { key: 'key_duties',              num: '03', i18nKey: 'keyDuties' },
  { key: 'decision_scope',          num: '04', i18nKey: 'decisionScope' },
  { key: 'stakeholder_environment', num: '05', i18nKey: 'stakeholderEnvironment' },
  { key: 'seniority',               num: '06', i18nKey: 'seniority' },
  { key: 'context',                 num: '07', i18nKey: 'context' },
  { key: 'success_indicators',      num: '08', i18nKey: 'successIndicators' },
  { key: 'failure_risks',           num: '09', i18nKey: 'failureRisks' },
  { key: 'non_negotiables',         num: '10', i18nKey: 'nonNegotiables' },
];

/**
 * React hook returning the intake categories with their localized `name`.
 * Use this from React components.
 */
export function useIntakeCategories() {
  const { t } = useTranslation('glossary');
  return CATEGORY_KEYS.map(({ key, num, i18nKey }) => ({
    key,
    num,
    name: t(`intakeCategory.${i18nKey}`),
  }));
}

/**
 * Legacy export with English-only `name`s — preserved for any non-React
 * consumer that imports the array directly (utilities, services, tests).
 * React components should prefer `useIntakeCategories()` for proper i18n.
 */
export const INTAKE_CATEGORIES = [
  { key: 'role_identity',           num: '01', name: 'Role Identity' },
  { key: 'job_purpose',             num: '02', name: 'Job Purpose' },
  { key: 'key_duties',              num: '03', name: 'Key Duties' },
  { key: 'decision_scope',          num: '04', name: 'Decision Scope' },
  { key: 'stakeholder_environment', num: '05', name: 'Stakeholder Environment' },
  { key: 'seniority',               num: '06', name: 'Seniority' },
  { key: 'context',                 num: '07', name: 'Context' },
  { key: 'success_indicators',      num: '08', name: 'Success Indicators' },
  { key: 'failure_risks',           num: '09', name: 'Failure Risks' },
  { key: 'non_negotiables',         num: '10', name: 'Non-Negotiables' },
];
