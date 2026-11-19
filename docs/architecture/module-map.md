# Module Map: Target Layout and Migration Order

Shared by roadmap steps 003, 004 and 006–012. The layer rules are in
[module-boundaries.md](./module-boundaries.md).

## Target layout

```text
src/
├── app/            composition only: main.tsx, App.tsx, providers.tsx, router/, layout/
├── domain/         framework-free NEXUS vocabulary (no React)
├── shared/         generic: api/, ui/, hooks/, i18n/, stores/, utils/
└── features/
    └── <name>/     index.ts  api.ts  keys.ts  hooks.ts  model.ts  components/  pages/  __tests__/
```

All imports use the single `@/` alias, for example `@/features/reports`, `@/domain` and
`@/shared/api`.

## Current → target

| Target | Moves in (current paths) | Step | Size today | Tests today |
|---|---|---|---|---|
| `domain` | `lib/governance.js`; `pages/Reports/dimensionVisibility.js`; `lib/reportAudience.js` (policy data); `USE_CASES` in `constants/filterOptions.js`; `pages/Admin/BlueprintEditor/dimensions.js`; the vocabulary parts of `Reports/admin/util.js`, `ControlGrid.jsx` and `Norms/NormsViewer.jsx` | 003 | new | new |
| `shared/api` | `lib/http.js`, `lib/publicHttp.js`, `lib/apiBase.js`, `lib/errorDetail.js`, `lib/fieldErrors.js` | 004 | — | yes |
| `users` | `pages/Admin/UserManagement/*`, `api/users.js` | 006 | 487 | 3 |
| `item-bank` | `pages/Admin/{ItemBankUpload,ItemExplorer,FormBuilder}` | 006 | 718 | 3 |
| `governance` | `pages/Admin/{Governance,AuditTrail}`, `pages/Norms` | 006 | 517 | 2 |
| `analytics` | `pages/Analytics/*`, `pages/Dashboard/AnalyticsDashboardMini.jsx` | 006 | 815 | 3 |
| `coach` | `pages/Coach/*` | 006 | 283 | 0 → smoke test in 002 |
| `sharing` | `pages/Share/*` | 006 | 412 | 2 |
| `insights` | `pages/{Compare,Cohort,InterviewGuide,DevPlan}`, `api/assessmentNames.js` | 006 | 1,300 | 10 |
| `sessions` | `pages/Admin/{Sessions,AssessmentManagement,SessionFormEditor,AssessmentAgent}`, `pages/Candidates`, `api/{sessions,sessionForms}.js`, `lib/sessionAssessmentName.js`, `components/common/CandidateAssessmentName.jsx` | 007 | ~4,100 | 18 |
| `blueprints` | `pages/Admin/{BlueprintList,BlueprintEditor,Blueprints,BlueprintHistory,AgentIntake}`, `pages/Reviewer/*`, `api/{blueprints,agentIntake}.js`, `constants/intakeCategories.js` | 007 | ~6,500 | 27 |
| `reports` | `pages/Reports/*` (incl. `admin/`, `RoleFitSection.jsx`), `api/{reports,sessionReport}.js` | 007 | 3,982 | 18 |
| `assessment` | `pages/Assessment/*`, `components/assessment/*`, `lib/localizeItem.js` | 007 | ~1,100 | yes |
| `scoring` | `pages/ControlGrid`, `pages/Admin/{ScoringDashboard,QCDashboard,DomainSixCompute,RoleFitCompute,ContextForm}`, `components/{ManualOverrideBanner,PipelineStatus,ValidityTierPill}`, `components/common/{GovernanceChips,OmissionChip}` | 007 | ~3,500 | 4 |
| `auth` | `pages/Login`, `pages/Unauthorized`, `store/authStore.js`, `hooks/useAuth.js`, `api/userPreferences.js` | 008 | 845 | yes |
| `account` | `pages/{Profile,Settings,Notifications,Help,Onboarding,NotFound}`, `components/common/{NotificationBell,LanguageSwitcher}.jsx`, `lib/notificationsBus.js`, `utils/notificationText.js` | 008 | ~1,370 | partial |
| `dashboards` | `pages/Dashboard/*` (router plus 6 role dashboards) | 008 | 2,916 | 8 |
| `shared` (rest) | `components/{ui,common,filters}` (generic), `hooks/{useTheme,useFilters,useScrollReveal}`, `i18n/*`, `store/{toastStore,confirmStore}`, `utils/*`, `lib/{mapWithConcurrency,utils,filtering,pickerFilters,localizeDigits}` | 008 | — | yes |
| `app` | `main.jsx`, `App.jsx`, `routes/*`, `components/layout/*` | 008 | AppLayout 1,283 | yes |

## Order rationale

1. **Leaves first (006).** These modules are small and most have tests. Few other modules depend
   on them, so the team learns the pattern cheaply.
2. **Core next (007),** one after another, because each builds on the previous module's public
   surface: sessions → blueprints → reports → assessment → scoring.
3. **Hubs last (008):** auth, account, dashboards, shared, app. Almost everything imports them.
   Shims at the old paths keep the rest working until they move.

## Per-module PR recipe (steps 006–008)

Each module goes in one PR with three commits:

1. **`git mv` only.** No content changes, so `git log --follow` keeps the file history.
2. **Convert to `.ts`/`.tsx`** and update imports. No logic changes.
3. **Add `index.ts`.** Move or retarget the tests, switch the module's boundary rule to `error`,
   and add shims at the old paths that something still imports. Mark each shim
   `// MIGRATION-SHIM: remove in step 012`.

## Allowed cross-feature dependencies (target)

```text
dashboards → sessions, reports, blueprints, analytics, scoring, auth
reports    → auth
sharing    → reports
coach      → reports
insights   → reports, sessions
scoring    → reports, sessions
sessions   → blueprints, auth
blueprints → auth
all        → domain, shared
```

These dependencies must be acyclic. From step 012, `import/no-cycle` enforces this in
`src/features`.
