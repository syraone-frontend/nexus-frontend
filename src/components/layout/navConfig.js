// ══════════════════════════════════════════════════════════════════
// Neumorphic chrome — light soft UI, teal accents
//
// Nav items use `labelKey` — a translation key under
// `admin:appLayout.nav.*` — instead of inline strings. Resolution at
// render time via the `useTranslation('admin')` hook.
// ══════════════════════════════════════════════════════════════════

export const ADMIN_NAV = [
  // ── Primary actions: the everyday Create → Assign loop ──
  { type: 'link', labelKey: 'createAssessment', path: '/admin/agent-intake', code: '01' },
  { type: 'link', labelKey: 'sessions', path: '/admin/sessions', code: '02' },
  { type: 'link', labelKey: 'dashboard', path: '/dashboard', code: '03' },
  { type: 'link', labelKey: 'reports', path: '/reports', code: '04' },

  // ── Insights — decision-support layer on top of reports ──
  {
    type: 'group', labelKey: 'insights', code: '05',
    children: [
      { labelKey: 'compareCandidates', path: '/compare' },
      { labelKey: 'interviewGuide', path: '/interview-guide' },
      { labelKey: 'developmentPlan', path: '/dev-plan' },
      { labelKey: 'cohortAnalytics', path: '/cohort' },
      { labelKey: 'teamView', path: '/teams' },
      { labelKey: 'outcomes', path: '/admin/outcomes' },
    ],
  },

  // ── Advanced (collapsed by default) — includes compute manual overrides ──
  {
    type: 'group', labelKey: 'advanced', code: '06', muted: true,
    children: [
      { labelKey: 'blueprints', path: '/admin/blueprints' },
      { labelKey: 'reportReviews', path: '/admin/report-reviews' },
      { labelKey: 'qcReview', path: '/admin/qc' },
      { labelKey: 'scoring', path: '/admin/scoring' },
      { labelKey: 'analytics', path: '/admin/analytics' },
      { labelKey: 'aiCoach', path: '/coach' },
      { labelKey: 'controlGrid', path: '/admin/control-grid' },
      { labelKey: 'users', path: '/admin/users' },
      { labelKey: 'candidates', path: '/candidates' },
      { labelKey: 'auditTrail', path: '/admin/audit' },
      { labelKey: 'contextOverride', path: '/admin/context-form' },
      { labelKey: 'domain6Override', path: '/admin/domain6' },
      { labelKey: 'roleFitOverride', path: '/admin/role-fit' },
    ],
  },
  {
    type: 'group', labelKey: 'reference', code: '07', muted: true,
    children: [
      { labelKey: 'normsBenchmarks', path: '/norms' },
      { labelKey: 'helpCenter', path: '/help' },
    ],
  },
  // Legacy "Assessment Agent" intake (pre-agent flow) — hidden from sidebar
  // by default. Route still works for direct URLs / bookmarks.
];

export const ADMIN_BOTTOM = [
  { labelKey: 'notifications', path: '/notifications' },
  { labelKey: 'settings', path: '/settings' },
  { labelKey: 'profile', path: '/profile' },
];

export const ROLE_NAV = {
  candidate: [
    { labelKey: 'dashboard', path: '/dashboard' },
    { labelKey: 'assessments', path: '/assessments' },
    { labelKey: 'reports', path: '/reports' },
    { labelKey: 'profile', path: '/profile' },
  ],
  assessor: [
    { labelKey: 'dashboard', path: '/dashboard' },
    { labelKey: 'createAssessment', path: '/admin/agent-intake' },
    // Assessors create + own blueprints; this is their list of saved assessments
    // to reuse (open → Customize, or Assign to a candidate).
    { labelKey: 'assessments', path: '/admin/blueprints' },
    { labelKey: 'sessions', path: '/admin/sessions' },
    { labelKey: 'candidates', path: '/candidates' },
    { labelKey: 'reports', path: '/reports' },
    {
      type: 'group', labelKey: 'insights', code: '05',
      children: [
        { labelKey: 'compareCandidates', path: '/compare' },
        { labelKey: 'interviewGuide', path: '/interview-guide' },
        { labelKey: 'developmentPlan', path: '/dev-plan' },
        { labelKey: 'cohortAnalytics', path: '/cohort' },
        { labelKey: 'outcomes', path: '/admin/outcomes' },
      ],
    },
    { labelKey: 'profile', path: '/profile' },
  ],
  manager: [
    { labelKey: 'dashboard', path: '/dashboard' },
    { labelKey: 'reports', path: '/reports' },
    { labelKey: 'assessments', path: '/admin/blueprints' },
    { labelKey: 'teamView', path: '/teams' },
    { labelKey: 'profile', path: '/profile' },
  ],
  governance: [
    { labelKey: 'dashboard', path: '/dashboard' },
    { labelKey: 'assessments', path: '/admin/blueprints' },
    { labelKey: 'governance', path: '/admin/governance' },
    { labelKey: 'reportReviews', path: '/admin/report-reviews' },
    { labelKey: 'outcomes', path: '/admin/outcomes' },
    { labelKey: 'profile', path: '/profile' },
  ],
  analytics: [
    { labelKey: 'dashboard', path: '/dashboard' },
    { labelKey: 'analytics', path: '/admin/analytics' },
    { labelKey: 'teamView', path: '/teams' },
    { labelKey: 'profile', path: '/profile' },
  ],
};
