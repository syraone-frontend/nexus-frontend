/**
 * Ordered list of evidence categories for the agent intake flow.
 * Matches EVIDENCE_CATEGORIES in the backend intake service.
 * Source of truth: backend/app/services/intake_service.py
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
