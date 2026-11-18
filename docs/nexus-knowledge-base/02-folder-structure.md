# Folder Structure

> **Verification status:** VERIFIED for the directory layout, file responsibilities, exports and import relationships. Business logic inside the files was deliberately not analyzed (that is phases 06–07).

## Purpose

Map the repository and the `src/` directory, explain what each folder is responsible for, identify the important files in each one (exports, dependents, external libraries), and give a practical "where do I look to change X?" guide.

## Last verified date

2026-11-18. Branch `docs/nexus-knowledge-base-setup`, HEAD `6dff5d7`. `src/` at this commit is byte-identical to `dev` and to `e8614fe` (the Task 1 commit): `git diff e8614fe HEAD -- src` and `git diff dev HEAD -- src` are both empty. Analyzed in Task 2.

## Source files inspected

- Full directory listing of the repo root, `src/` (every file), `public/`, `mockups/`, `tests/`, `docs/`, `.github/`
- An import graph of every `.js`/`.jsx`/`.css` file under `src/`, built by a read-only script (method at the end of this file). It gives, for each file: line count, `export`s, external packages imported, and which files import it.
- `src/routes/AppRoutes.jsx` (full): the route table and lazy imports
- `src/components/layout/ProtectedRoute.jsx` (full)
- `src/lib/http.js`, `src/store/authStore.js`, `src/hooks/useAuth.js`, `src/components/layout/AppLayout.jsx`: structure only (top-level declarations, exports), not logic
- `src/pages/Reports/admin/DimensionProfileChart.jsx`: imports and rendering style only
- `README.md` "Project structure" and "Conventions" sections: compared against the real tree
- `jsconfig.json`, `vite.config.js` (alias), `.dockerignore`, `.gitignore`, `tests/ui-audit.mjs` (header comment only)

## Verified findings

### 1. Repository root (VERIFIED)

| Path | What it is | Tracked in git? |
|---|---|---|
| `src/` | All application code (392 tracked files) | Yes |
| `public/` | Static files served as-is: `favicon.svg` (used by `index.html:5`) and `icons.svg` (**not referenced anywhere** in `index.html` or `src/`) | Yes |
| `index.html` | HTML entry; loads `/src/main.jsx` | Yes |
| `tests/` | One file, `tests/ui-audit.mjs`: a live browser audit with puppeteer-core. Not part of `npm test`. | Yes |
| `mockups/` | 10 static HTML/PNG design prototypes (`agent-intake/`, `blueprint-editor/`, `control-grid/`, `filters/`, `global-ui-enhancement/`). Not imported by the app. | Yes |
| `docs/` | `backend/` (backend change notes), `nexus-knowledge-base/` (this knowledge base), `superpowers/plans/` (an audit remediation plan) | Yes |
| `.github/` | CI/CD workflows (`ci.yml`, `cd.yml`, `cd-dev.yml`, `build-deploy.yml`, `rollback.yml`), a composite action `actions/classify-failure/`, and `owners.yml` | Yes |
| `dist/` | Build output of `npm run build` | No (`.gitignore:11`) |
| Config files | `vite.config.js`, `eslint.config.js`, `jsconfig.json`, `components.json`, `Dockerfile`, `docker-nginx.conf`, `vercel.json`, `.dockerignore`, `.env.example`, `.env.production` (see [01-tech-stack.md](01-tech-stack.md)) | Yes |

`.dockerignore` excludes `node_modules/`, `dist/`, `.env*`, `.git/`, `mockups/` and `tests/` from the Docker build context. It does **not** exclude `docs/`.

### 2. Directories that do NOT exist (VERIFIED)

There is no `src/layouts/`, `src/services/`, `src/context/`, `src/styles/` or `src/tests/`. Their roles are filled by:

| Expected folder | Where that code actually lives |
|---|---|
| `layouts/` | `src/components/layout/` (`AppLayout.jsx`, `ProtectedRoute.jsx`) |
| `services/` | `src/api/` (request functions) and `src/lib/http.js` (the HTTP client) |
| `context/` | Not used. Global state is in Zustand stores in `src/store/`. No React Context folder exists. |
| `styles/` | `src/index.css` (global) plus 12 CSS files next to the components that use them |
| `tests/` (in src) | `src/test/setup.js` (test setup), `__tests__/` folders, and some co-located `*.test.jsx` files |

### 3. `src/` at a glance (VERIFIED)

The `@/` import alias points to `src/` (`vite.config.js:37-39`, mirrored in `jsconfig.json` for editors), so `@/lib/http` means `src/lib/http.js`.

| Folder | Files (of which tests) | Responsibility in one line |
|---|---|---|
| `main.jsx`, `App.jsx`, `index.css` | 3 | App startup, root component, global styles |
| `routes/` | 5 (2) | URL → page mapping, and which roles may open each URL |
| `pages/` | 215 (106) | One folder per screen/feature area. Most of the app lives here. |
| `components/` | 78 (25) | Reusable UI shared across pages |
| `api/` | 15 (6) | Functions that call specific backend endpoints |
| `lib/` | 22 (8) | Framework-free helpers, including the HTTP client |
| `hooks/` | 6 (1) | Shared custom React hooks |
| `store/` | 5 (1) | Zustand global stores |
| `i18n/` | 27 (6) | Translation setup and the en/ar JSON files |
| `utils/` | 8 (3) | Small formatting helpers |
| `constants/` | 2 (0) | Shared option lists |
| `fonts/` | 2 (0) | Font imports (Latin always, Arabic on demand) |
| `assets/` | 2 (0) | **Empty**: only `icons/.gitkeep` and `images/.gitkeep`. Nothing imports from it. |
| `test/` | 1 (0) | `setup.js`, the Vitest setup file |
| `__tests__/` | 1 (1) | `rtlTypography.test.js`, a cross-cutting test |

("Files" counts every file, including the `.snap` snapshot; "tests" excludes the snapshot.)

### 4. Entry point and startup chain (VERIFIED)

`index.html` → `src/main.jsx` → `src/App.jsx` → `src/routes/AppRoutes.jsx` → a page.

- `src/main.jsx` (33 lines): imports `src/fonts/latin.js`, `src/index.css` and `src/i18n/index.js`; applies the saved theme through `src/hooks/useTheme.js`; renders `<App/>`. Nothing imports it; it is the entry.
- `src/App.jsx` (24 lines): sets `<html lang/dir>` from i18n, lazy-loads `src/fonts/arabic.js` for Arabic, and renders `AppRoutes`.

### 5. `src/routes/` (VERIFIED)

| File | Exports | Used by | Purpose |
|---|---|---|---|
| `AppRoutes.jsx` (169 lines) | `default AppRoutes` | `src/App.jsx` | The whole route table. `Login` is imported eagerly; 46 pages are `lazy()` imports (`AppRoutes.jsx:29-74`). It also mounts the app-wide `ConfirmHost`, `Toaster`, `ErrorBoundary` and `Suspense` (`AppRoutes.jsx:82-87`). |
| `routeAccess.js` (93 lines) | `STAFF`, `ROUTE_ROLES`, `canAccess` | `ProtectedRoute.jsx`, `pages/Admin/Sessions/Sessions.jsx` | Path → allowed roles. Paths missing from `ROUTE_ROLES` are denied (`canAccess`, `routeAccess.js:86-91`). |

How a protected page is wrapped (`AppRoutes.jsx`):

- `guard(path, element)` (`AppRoutes.jsx:78`) wraps a page in `<ProtectedRoute routePath={path}>`, which checks the role.
- Pages that use the sidebar layout are children of one parent route whose element is `<ProtectedRoute><AppLayout/></ProtectedRoute>` (`AppRoutes.jsx:100-104`). `AppLayout` renders the matched page through `<Outlet/>` (`AppLayout.jsx:1278`).
- Outside the layout: `/login`, `/unauthorized`, `/assessment/:sessionId` (full-screen), `/shared/:token` (public, no auth), `/reviewer/blueprints/:id`, `/` (`RootGate`: login or redirect to `/dashboard`), and `*` (NotFound).

Routing details belong to [04-routing-and-layouts.md](04-routing-and-layouts.md); role rules to [05-authentication-and-permissions.md](05-authentication-and-permissions.md).

### 6. `src/pages/` — feature screens (VERIFIED)

**Convention:** one folder per area, named in PascalCase. The main file is usually named after the folder (e.g. `Compare/CompareCandidates.jsx`). Page-specific helpers sit **next to the page**, not in shared folders:

- `*Filters.js` files: the filter schema and pure filter function for that page's list, e.g. `Admin/Sessions/sessionFilters.js`, `Admin/BlueprintList/blueprintFilters.js`, `Cohort/cohortFilters.js`.
- Page-only sub-components: e.g. `Admin/SessionFormEditor/ItemList.jsx`, `Admin/AgentIntake/ChatPane.jsx`.
- Page-only hooks: e.g. `Admin/AgentIntake/useIntakeSession.js`.
- Page-only CSS: e.g. `Admin/BlueprintEditor/QuickBlueprintEdit.css`.
- Tests in a `__tests__/` subfolder of the area.

| Area | Source / test files | Main entry files (as wired in `AppRoutes.jsx`) |
|---|---|---|
| `Admin/` | 45 / 50, 7 CSS, 20 subfolders | See the Admin table below |
| `Dashboard/` | 11 / 8 | `DashboardRouter.jsx` (`/dashboard`, picks a per-role dashboard: `Dashboard.jsx`, `AssessorDashboard.jsx`, `ManagerDashboard.jsx`, `GovernanceDashboard.jsx`, `CandidateDashboardHome.jsx`), `CandidateDashboard.jsx` (`/assessments`). Charts: `DashboardCharts.jsx`, `AnalyticsDashboardMini.jsx`. |
| `Reports/` | 17 / 18, 2 CSS, 1 subfolder | `ReportList.jsx` (`/reports`), `ReportViewer.jsx` (`/reports/:sessionId/:audience`), `RoleFitSection.jsx` (`/role-fit/...`). `admin/` holds the "cinematic" admin report pieces (`CinematicAdminReport.jsx`, `DimensionProfileChart.jsx`, `GovernancePanel.jsx`, …) and `admin/util.js`. |
| `Assessment/` | 3 / 3 | `AssessmentShell.jsx` (`/assessment/:sessionId`), `ConsentScreen.jsx`, `CompletionScreen.jsx` |
| `Analytics/` | 3 / 3 | `AnalyticsDashboard.jsx` (`/admin/analytics`) + two filter modules |
| `Share/` | 1 / 2 | `ShareReport.jsx`: exports both `ShareReport` (`/share`) and `SharedReportViewer` (public `/shared/:token`, `AppRoutes.jsx:72`) |
| `Compare/`, `Cohort/`, `DevPlan/`, `InterviewGuide/` | 1–2 each | The "Insights" pages: `CompareCandidates.jsx`, `CohortAnalytics.jsx`, `DevelopmentPlan.jsx`, `InterviewGuide.jsx` |
| `Notifications/` | 2 / 2 | `NotificationsCenter.jsx` + `notificationFilters.js` |
| `Reviewer/` | 1 / 1 | `BlueprintEndorsement/BlueprintEndorsement.jsx` (`/reviewer/blueprints/:id`) |
| `Candidates/` | 1 / 2 | `CreateCandidate.jsx` (`/candidates`) |
| Single-file areas | 1 each | `Coach/AICoach.jsx`, `ControlGrid/ControlGrid.jsx`, `Help/HelpCenter.jsx`, `Login/Login.jsx`, `Norms/NormsViewer.jsx`, `NotFound/NotFound.jsx`, `Onboarding/OnboardingWizard.jsx`, `Profile/Profile.jsx`, `Settings/Settings.jsx`, `Unauthorized/Unauthorized.jsx` |
| `pages/__tests__/` | 0 / 2 + 1 snapshot | Cross-page tests: `i18n-snapshots.test.jsx` (+ `__snapshots__/`), `insightsAssessmentNames.test.jsx` |

**`pages/Admin/` subfolders** (each is one screen unless noted):

| Subfolder | Files (non-test) | Route |
|---|---|---|
| `AgentIntake/` | `AgentIntake.jsx` + `ChatPane`, `EvidencePane`, `BlueprintSummary`, `DimensionPreview`, `RoleTemplatePicker`, `useIntakeSession.js`, `evidenceSummary.js`, `wheelRedirect.js`, 2 CSS | `/admin/agent-intake` |
| `AssessmentAgent/` | `AssessmentAgent.jsx` | `/admin/assessment-agent` |
| `AssessmentManagement/` | `AssessmentManagement.jsx`, `assessmentFilters.js` | `/admin/assessments` |
| `AuditTrail/` | `AuditTrail.jsx`, `auditFilters.js` | `/admin/audit` |
| `BlueprintEditor/` | `QuickBlueprintEdit.jsx` (Blueprint Studio), `BlueprintEditor.jsx` (advanced editor), `BlueprintApprovalPanel.jsx`, `AddDimensionSelect.jsx`, `blueprintForm.js`, `dimensions.js`, 2 CSS | `/admin/blueprints/:id` and `/admin/blueprints/:id/advanced` |
| `BlueprintHistory/` | `BlueprintHistory.jsx` | `/admin/blueprints/:id/history` |
| `BlueprintList/` | `BlueprintList.jsx`, `blueprintFilters.js` | `/admin/blueprints` |
| `Blueprints/` | `GateReportPanel.jsx` + CSS. **Not a route**: a panel component, see below. | — |
| `ContextForm/`, `DomainSixCompute/`, `RoleFitCompute/` | one `.jsx` each | `/admin/context-form`, `/admin/domain6`, `/admin/role-fit` |
| `FormBuilder/`, `ItemBankUpload/`, `ItemExplorer/` (+ `itemExplorerFilters.js`) | | `/admin/forms`, `/admin/item-banks`, `/admin/item-explorer` |
| `Governance/` | `Governance.jsx` | `/admin/governance` |
| `QCDashboard/` | `QCDashboard.jsx` | `/admin/qc` |
| `ScoringDashboard/` | `ScoringDashboard.jsx` | `/admin/scoring` |
| `SessionFormEditor/` | `SessionFormEditor.jsx` + `AddFromBankDialog`, `CustomItemAuthor`, `DomainConfigCard`, `ItemList`, CSS | `/admin/session-forms/:id` |
| `Sessions/` | `Sessions.jsx`, `SessionDetail.jsx`, `AssessmentBundleView.jsx`, `sessionFilters.js`, CSS | `/admin/sessions`, `/admin/sessions/:sessionId` |
| `UserManagement/` | `UserManagement.jsx`, `userFilters.js` | `/admin/users` |

Note: the folder name `Admin/` does not mean admin-only. Access is decided per path in `routeAccess.js`; for example assessors may open `/admin/sessions` and `/admin/blueprints`.

### 7. `src/components/` — shared UI (VERIFIED)

Five subfolders plus three loose files. Rule of thumb: **if two or more areas need it, it lives here**.

**`components/ui/` — design-system primitives (shadcn style, on `@base-ui/react`).** Generic and reusable everywhere; they know nothing about Nexus data.

| File | Exports | Source files that import it |
|---|---|---|
| `button.jsx` | `Button` (variants via `class-variance-authority`) | 32 |
| `card.jsx` | `Card`, `CardHeader`, `CardTitle`, `CardContent`, `CardFooter`, `CardAction`, `CardDescription` | 33 |
| `badge.jsx` | `Badge` | 20 |
| `input.jsx`, `label.jsx` | `Input`, `Label` | 15, 12 |
| `table.jsx` | `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `SortableTableHead`, `TableCell`, `TableFooter`, `TableCaption` | 7 |
| `separator.jsx`, `select.jsx`, `tabs.jsx` | `Separator`; `Select*`; `Tabs*` | 5, 4, 3 |
| `dialog.jsx` | `Dialog*` | 1 (`common/ConfirmHost.jsx`) |
| `spline-scene.jsx` | `SplineScene` (lazy 3D scene) | 1 (`pages/Login/Login.jsx`) |

All of them build class names with `cn()` from `src/lib/utils.js`.

**`components/common/` — app-level shared components.** Reusable, but aware of the app (translations, stores, Nexus concepts).

| File | Exports | Used by | Role |
|---|---|---|---|
| `PageHeader.jsx` | default | 34 pages | Standard page title/subtitle block |
| `LoadingSpinner.jsx` | default | 16 (incl. `ProtectedRoute`, `AppRoutes` Suspense) | Loading indicator |
| `EmptyState.jsx` | default | 14 | "Nothing here" block |
| `ConfirmHost.jsx` | default | `AppRoutes.jsx` | Renders the dialog driven by `store/confirmStore.js` |
| `Toaster.jsx` | default | `AppRoutes.jsx` | Renders toasts from `store/toastStore.js` |
| `ErrorBoundary.jsx` | default (wrapped in `withTranslation`) | `AppRoutes.jsx` | Catches render crashes |
| `NotificationBell.jsx` | default | `AppLayout.jsx` | Top-bar notifications |
| `LanguageSwitcher.jsx` | default | `AppLayout.jsx`, `Login.jsx` | EN/AR toggle |
| `GovernanceChips.jsx` | `ConfidenceBadge`, `RQBadge`, `MVBadge`, `OutputStateBadge`, `ValidityBadge` | `QCDashboard.jsx`, `ReportList.jsx` | Governance status chips |
| `CandidateAssessmentName.jsx` | default | 4 Insights pages | "Candidate – Assessment" label |
| `StatusBadge.jsx` | default | `BlueprintList.jsx`, `Sessions.jsx` | Status pill |
| `ActionsMenu.jsx` | default | `BlueprintList.jsx` | Per-row dropdown menu (portal) |
| `AnimatedCounter.jsx`, `ScrollReveal.jsx` | default; `ScrollReveal`, `StaggerGroup`, `StaggerItem`, `ScrollProgress` | Dashboard / Analytics | Animation helpers (`ScrollReveal` is the only `framer-motion` user) |
| `OmissionChip.jsx` | default | **nobody** | Unused; no file imports or mentions it |

**`components/layout/` — the app shell.**

| File | Exports | Role |
|---|---|---|
| `AppLayout.jsx` (1,284 lines, the largest shared file) | default | Sidebar, top bar, theme toggle, language switch, notification bell; renders the current page via `<Outlet/>`. Draws its own sidebar icons as inline SVG (`NavIcon`, `AppLayout.jsx:90`). |
| `navConfig.js` | `ADMIN_NAV`, `ADMIN_BOTTOM`, `ROLE_NAV` | Sidebar menu definitions per role, consumed only by `AppLayout.jsx` |
| `ProtectedRoute.jsx` | default | Sign-in check, user-loading state, role check via `canAccess` |
| `Starfield.jsx` | default | Animated background, used by `AppLayout.jsx` |

**`components/filters/` — the declarative filter toolbar.** `FilterBar.jsx` (used by 15 pages) takes a schema plus a `useFilters()` instance and renders `SearchFilter`, `SegmentedFilter`, `SelectFilter`, `DateRangeFilter`, `SortControl`, `ToggleFilter` and `ActiveChips`. The other filter files are only used by `FilterBar` (and `SelectFilter` by `SortControl`/`DateRangeFilter`).

**`components/assessment/` — question renderers for the candidate test.** `ItemRenderer.jsx` (used only by `pages/Assessment/AssessmentShell.jsx`) picks one of `LikertItem`, `SJTItem`, `ForcedChoiceItem`, `CognitiveMCQItem`, `ContextualSelfReportItem`.

**Loose files in `components/`** (each with its own CSS file): `ManualOverrideBanner.jsx` (3 Admin compute pages), `PipelineStatus.jsx` (`SessionDetail.jsx`), `ValidityTierPill.jsx` (4 blueprint pages).

**Feature-specific component that is shared:** `pages/Admin/Blueprints/GateReportPanel.jsx` lives under `pages/` but is a panel, not a route.

### 8. `src/api/` — endpoint functions (VERIFIED)

Nine modules, each grouped by backend resource. All import the axios instance from `@/lib/http`.

| File | Exports | Used by (source) |
|---|---|---|
| `sessions.js` | `getPipelineStatus`, `getAssessmentBundle`, `getSessionDetail`, `voidSession`, `resetSession`, `reopenSession`, `updateSession`, `updateCandidate` | `Sessions.jsx`, `SessionDetail.jsx` |
| `sessionForms.js` | `createSessionForm`, `getSessionForm`, `addBankItem`, `removeItem`, `reorderItem`, `authorCustomItem`, `replaceItem`, `updateDomainConfig` | 4 Admin files |
| `sessionReport.js` | `getBestSessionReport`, `dedupeReportsBySession` | 4 Insights pages |
| `reports.js` | `downloadReportPdf`, `fetchReportPdf`, `saveBlob`, `getPdfDomains` | 6 files (Sessions, ReportViewer, CompletionScreen, …) |
| `assessmentNames.js` | `useAssessmentNames` (a hook), `fetchAssessmentNames`, `assessmentNameFor`, `withAssessmentNames` | 4 Insights pages |
| `agentIntake.js` | `createSession`, `postTurn`, `finalize`, `getSuggestions`, `getSession` | `AgentIntake/useIntakeSession.js` |
| `users.js` | `listUsers`, `usersFromResponse`, `isCandidateUser`, `matchesUserQuery` | 4 files |
| `userPreferences.js` | `normalizeLanguage`, `updateUserLanguage` | 14 files (incl. other `api/` modules and `i18n/hydrate.js`) |
| `blueprints.js` | `gateCheck` | `BlueprintEditor.jsx`, `BlueprintApprovalPanel.jsx` |

**Important:** `src/api/` is **not** the only place API calls happen. 53 non-test files outside `src/api/` import `@/lib/http` directly (51 page files plus `store/authStore.js` and `components/common/NotificationBell.jsx`) and call `api.get/post/...` inline, for example 24 files in `pages/Admin/` and 7 in `pages/Dashboard/`. Only 22 non-test files import anything from `@/api/`. So, to find a request, search the page file first, then `src/api/`.

### 9. `src/lib/` — framework-free helpers (VERIFIED)

| File | Exports | Used by | Role |
|---|---|---|---|
| `http.js` (135 lines) | `default api` (axios instance), `translateError`, re-exports `fieldErrors` and `API_ROOT_URL` | **62 source + 29 test files**, the most imported module | Authenticated client: JWT request interceptor (`http.js:50`), token refresh on 401 (`http.js:95`) |
| `publicHttp.js` | `publicApi` | `Share/ShareReport.jsx` | Client with no auth, for the public share link |
| `apiBase.js` | `API_BASE_URL`, `API_ROOT_URL` | `http.js`, `publicHttp.js` | Reads `VITE_API_URL` |
| `errorDetail.js`, `fieldErrors.js` | `errorDetail`; `fieldErrors` | `http.js`, auth store, a few pages | Turn API errors into displayable text (required by the ESLint rule) |
| `utils.js` | `cn` | 10 files (all of `components/ui/`) | `clsx` + `tailwind-merge` |
| `filtering.js` | `textIncludes`, `withinDays`, `completionBucketMatch`, `sortRows` | 11 files (mostly page `*Filters.js`) | Shared filter/sort primitives |
| `pickerFilters.js` | `PICKER_FILTER_SCHEMA`, `PICKER_DEFAULTS`, `filterPicks`, Compare-only helpers | 4 Insights pages + Share | Candidate-picker filters |
| `reportAudience.js` | `defaultAudienceForRole`, `allowedAudiencesForRole` | 7 files | Which report audience a role sees |
| `governance.js` | `normalizeGovernance`, `governanceRunInfo` | `QCDashboard.jsx`, `ControlGrid.jsx` | Unwraps governance API payloads |
| `mapWithConcurrency.js` | `mapWithConcurrency` | `CohortAnalytics.jsx`, `ReportList.jsx` | Run many requests with a concurrency limit |
| `notificationsBus.js` | `notificationsChanged`, `onNotificationsChanged` | `NotificationBell.jsx`, `NotificationsCenter.jsx` | Tiny event bus between those two |
| `localizeItem.js`, `sessionAssessmentName.js` | one function each | 1 file each | Narrow helpers |

### 10. `src/hooks/` — shared custom hooks (VERIFIED)

| File | Exports | Used by | Role |
|---|---|---|---|
| `useAuth.js` | `useAuth` | 25 source + 8 test files | The **only** way components read auth: wraps `store/authStore.js` and fetches the user when a token exists |
| `useFilters.js` | `useFilters` | 15 pages | URL-synced filter/sort state (react-router search params) feeding `FilterBar` |
| `useTheme.js` | `useTheme`, `applyTheme`, `getStoredTheme` | `AppLayout.jsx`, `Login.jsx`, `main.jsx` | Light/dark theme |
| `useScrollReveal.js` | `useScrollReveal` | `Dashboard.jsx` | Scroll animation |

Hooks used by only one feature live inside that feature instead (e.g. `pages/Admin/AgentIntake/useIntakeSession.js`, and the `useAssessmentNames` hook in `src/api/assessmentNames.js`).

### 11. `src/store/` — Zustand stores (VERIFIED)

| File | Exports | Used by | Role |
|---|---|---|---|
| `authStore.js` (109 lines) | `default useAuthStore` | **only** `hooks/useAuth.js` | user, token, `login`, `logout`, `fetchUser` |
| `toastStore.js` | `toast` (helper: `toast.success/error/warning`), `default useToastStore` | 11 source files | Notifications; rendered by `common/Toaster.jsx` |
| `confirmStore.js` | `confirmDialog()` (returns a Promise), `default useConfirmStore` | 8 source files | In-app confirm dialog; rendered by `common/ConfirmHost.jsx` |

Pattern: pages call the **imperative helpers** (`toast.success(...)`, `await confirmDialog(...)`); a single host component mounted in `AppRoutes.jsx` subscribes to the store and draws the UI.

### 12. `src/i18n/` — translations (VERIFIED)

- `index.js`: i18next init (default export `i18n`), imported by `main.jsx`, `lib/http.js`, `store/authStore.js`, `i18n/hydrate.js` and 93 test files.
- `locales/en/*.json` and `locales/ar/*.json`: 9 namespaces each, the same names in both languages: `admin`, `assessment`, `auth`, `candidates`, `common`, `dashboard`, `errors`, `glossary`, `reports`.
- `enumLabel.js`: `glossaryLabel`, `nsLabel`, `snakeToCamel`, `toGlossaryKey`. Turns backend enum values (snake_case) into translated labels; used by 18 files.
- `hydrate.js`: `hydrateLanguageFromUser`, `LANG_CHOICE_KEY`. Applies the user's saved language after login.
- `__tests__/`: 6 tests, including `coverage.test.js` and `keysExist.test.js` (en/ar key checks).

### 13. `src/utils/`, `src/constants/`, `src/fonts/` (VERIFIED)

- `utils/`: `formatDate.js` (`formatDate`, `formatDateTime`), `formatRelativeTime.js`, `localizeDigits.js`, `notificationText.js`. This confirms the README claim that formatting helpers live here (UNVERIFIED in Task 1).
- `constants/`: `filterOptions.js` (`USE_CASES`, `COMPLETION_BUCKETS`, `buildUseCaseOptions`; used by 4 filter modules) and `intakeCategories.js` (`INTAKE_CATEGORIES`, `useIntakeCategories`; used by 4 AgentIntake files).
- `fonts/`: `latin.js` (imported by `main.jsx`) and `arabic.js` (lazy-imported by `App.jsx`). They only import `@fontsource` CSS.

**`lib/` vs `utils/`:** both hold plain helper modules, and there is no rule in the code that separates them. In practice `utils/` holds only display formatting (dates, digits, notification text), and `lib/` holds everything else (HTTP, errors, filtering, access helpers).

### 14. Styles and assets (VERIFIED)

- **Global:** `src/index.css` (922 lines): Tailwind v4 config, theme tokens, light/dark and theme classes. The only CSS file imported by `main.jsx`.
- **Component CSS (12 files),** each imported only by the component beside it: `components/ManualOverrideBanner.css`, `PipelineStatus.css`, `ValidityTierPill.css`; `pages/Admin/AgentIntake/AgentIntake.css`, `BlueprintSummary.css`; `pages/Admin/BlueprintEditor/AddDimensionSelect.css`, `QuickBlueprintEdit.css`; `pages/Admin/Blueprints/GateReportPanel.css`; `pages/Admin/SessionFormEditor/SessionFormEditor.css`; `pages/Admin/Sessions/SessionDetail.css`; `pages/Reports/report-theme.css`; `pages/Reports/admin/cinematic.css`.
- Most styling is **Tailwind classes inline in JSX**, plus `style={{...}}` objects in some files (e.g. `AppLayout.jsx`).
- **Images/icons:** `src/assets/` is empty. Icons come from `lucide-react` (9 files) and inline SVG inside components (e.g. `AppLayout.jsx`). `public/favicon.svg` is the favicon.

### 15. Charts (VERIFIED)

- `recharts` is imported in exactly three files: `pages/Analytics/AnalyticsDashboard.jsx`, `pages/Dashboard/Dashboard.jsx` and `pages/Dashboard/DashboardCharts.jsx`.
- The admin report's dimension chart, `pages/Reports/admin/DimensionProfileChart.jsx`, does **not** use recharts and contains no SVG elements: it draws with HTML elements and CSS classes from `cinematic.css`.

### 16. Tests (VERIFIED)

158 test files (plus 1 snapshot) under `src/`, all run by Vitest (`npm test`) with setup in `src/test/setup.js`.

| Location | Count |
|---|---|
| `pages/` | 105 |
| `components/` | 25 |
| `lib/` | 8 |
| `api/`, `i18n/` | 6 each |
| `utils/` | 3 |
| `routes/` | 2 |
| `hooks/`, `store/`, `src/__tests__/` | 1 each |

- **143** sit in `__tests__/` folders next to the code they test (e.g. `pages/Compare/__tests__/`).
- **15** are co-located beside their source file, mainly in `api/`, `components/common/`, `components/layout/`, `lib/` and `store/` (e.g. `src/lib/http.test.js`, `src/store/authStore.test.js`), plus two page tests (`pages/Admin/QCDashboard/QCDashboard.test.jsx`, `pages/Login/Login.test.jsx`).
- Naming: `<Component>.<concern>.test.jsx`, e.g. `CompareCandidates.filter.test.jsx`, `Sessions.actions.test.jsx`.
- `tests/ui-audit.mjs` (repo root) is a separate live-browser audit, not a unit test.

### 17. How the pieces connect (VERIFIED)

```
index.html → main.jsx ──(fonts, index.css, i18n, theme)──→ App.jsx → routes/AppRoutes.jsx
                                                                       │
     ┌──────────────── ConfirmHost / Toaster / ErrorBoundary ─────────┤
     │                                                                 ▼
     │      ProtectedRoute ──uses──→ hooks/useAuth → store/authStore → lib/http (login, /me)
     │            │                  routes/routeAccess.canAccess
     │            ▼
     │      components/layout/AppLayout (sidebar from navConfig) ──<Outlet/>──→ pages/<Area>/<Page>.jsx
     │                                                                          │
     │   pages use: components/ui + components/common + components/filters      │
     │              hooks/useFilters, hooks/useAuth                              │
     │              api/<resource>.js  ─┐                                         │
     │              lib/http (directly) ┴→ backend /api/v1                       │
     │              i18n (useTranslation + locales/en|ar)                        │
     └── store/toastStore & confirmStore ←── toast() / confirmDialog() from pages
```

### 18. README claims checked (VERIFIED)

The README "Project structure" section (`README.md:40-55`) matches the code, with gaps:

- It lists the stores as "auth, toasts"; `confirmStore.js` also exists.
- It does not mention `src/constants/`, `src/fonts/`, `src/assets/`, `src/test/` or `src/__tests__/`.
- It says page tests live in `__tests__/`; that holds for every page test except `QCDashboard.test.jsx` and `Login.test.jsx`.

## Practical navigation guide: "If I want to change X, where do I look?"

| I want to… | Start here | Then also check |
|---|---|---|
| Change a page's layout or content | `src/pages/<Area>/<Page>.jsx` (find the file from its URL in `src/routes/AppRoutes.jsx:105-148`) | Page-only CSS beside it; sub-components in the same folder |
| Change the sidebar, top bar or app shell | `src/components/layout/AppLayout.jsx` | Menu items: `src/components/layout/navConfig.js` |
| Add or rename a sidebar link | `src/components/layout/navConfig.js` | The path must be allowed in `src/routes/routeAccess.js` (a test enforces this) |
| Modify the reusable button (or card, badge, input, table…) | `src/components/ui/button.jsx` (variants in `buttonVariants`) | Affects 32 files. For a one-off look, pass `className` instead. |
| Change a shared app component (page header, empty state, spinner) | `src/components/common/` | |
| Change a list's filters or sort | The page's `*Filters.js`, e.g. `src/pages/Admin/Sessions/sessionFilters.js` | Toolbar UI: `src/components/filters/`; URL state: `src/hooks/useFilters.js`; shared options: `src/constants/filterOptions.js` |
| Change an API request | First search the page file for `api.get/post/put/delete` | If it calls a function from `@/api/…`, edit `src/api/<resource>.js` |
| Change how every request is sent (headers, token refresh, base URL) | `src/lib/http.js` | `src/lib/apiBase.js`; the public client is `src/lib/publicHttp.js` |
| Change how API errors are shown | `src/lib/errorDetail.js`, `translateError` in `src/lib/http.js` | `src/lib/fieldErrors.js` for form field errors |
| Modify authentication state (login, logout, current user) | `src/store/authStore.js` | Consumers go through `src/hooks/useAuth.js`; route gate: `src/components/layout/ProtectedRoute.jsx` |
| Change who can open a page | `src/routes/routeAccess.js` (`ROUTE_ROLES`) | Per-role report audience: `src/lib/reportAudience.js` |
| Add a new route | 1) `src/pages/<Area>/<Page>.jsx`; 2) lazy import + `<Route … guard(...)>` in `src/routes/AppRoutes.jsx`; 3) roles in `src/routes/routeAccess.js` | Sidebar: `navConfig.js`; strings in both locales |
| Change translations | `src/i18n/locales/en/<namespace>.json` **and** `src/i18n/locales/ar/<namespace>.json` | Enum labels: `src/i18n/enumLabel.js` and the `glossary` namespace; parity tests in `src/i18n/__tests__/` |
| Fix a responsive issue | The page or component file's Tailwind classes (`sm:`/`md:`/`lg:`) | Component CSS beside it if one exists; global tokens and breakpoints in `src/index.css` |
| Fix an RTL (Arabic) layout issue | The component's classes (use logical `ms-/me-`, `ps-/pe-`, `start/end`) | `src/App.jsx` sets `dir`; `src/__tests__/rtlTypography.test.js` |
| Change colors, theme or dark mode | `src/index.css` (tokens) | `src/hooks/useTheme.js` |
| Show a toast or confirm dialog | Call `toast.*` from `@/store/toastStore` or `await confirmDialog(...)` from `@/store/confirmStore` | Look: `src/components/common/Toaster.jsx`, `ConfirmHost.jsx` |
| Modify a chart | Dashboard/analytics charts: `src/pages/Dashboard/DashboardCharts.jsx`, `Dashboard.jsx`, `src/pages/Analytics/AnalyticsDashboard.jsx` (recharts) | Report dimension chart: `src/pages/Reports/admin/DimensionProfileChart.jsx` (HTML/CSS) + `cinematic.css` |
| Change how a question is shown to a candidate | `src/components/assessment/` (`ItemRenderer.jsx` picks the type) | Page flow: `src/pages/Assessment/AssessmentShell.jsx` |
| Format a date or number | `src/utils/formatDate.js`, `formatRelativeTime.js`, `localizeDigits.js` | |
| Add a new test | `src/pages/<Area>/__tests__/<Page>.<concern>.test.jsx` (or the `__tests__/` beside the module) | Global setup: `src/test/setup.js`; copy the mocking pattern from a neighbouring test |
| Add a font | `src/fonts/latin.js` or `src/fonts/arabic.js` | Font tokens in `src/index.css` |

## Important code references

- `vite.config.js:37-39`, `jsconfig.json`: the `@` → `src` alias
- `src/routes/AppRoutes.jsx:12`: eager `Login` import
- `src/routes/AppRoutes.jsx:29-74`: lazy page imports (46)
- `src/routes/AppRoutes.jsx:78`: `guard()` helper
- `src/routes/AppRoutes.jsx:84-85`: app-wide `ConfirmHost` and `Toaster`
- `src/routes/AppRoutes.jsx:100-104`: layout parent route
- `src/routes/AppRoutes.jsx:152-162`: public `/shared/:token`, reviewer route, root gate, 404
- `src/routes/routeAccess.js:86-91`: `canAccess`
- `src/components/layout/ProtectedRoute.jsx:11-54`: auth → loading → role checks
- `src/components/layout/AppLayout.jsx:10`, `:90`, `:1278`: `navConfig` import, inline-SVG `NavIcon`, `<Outlet/>`
- `src/lib/http.js:42`, `:50`, `:95`: axios instance, request and response interceptors
- `src/store/authStore.js:24-108`: the auth store
- `src/hooks/useAuth.js:2`: the only importer of `authStore`

## Dependencies and relationships

- Stack and config behind these folders: [01-tech-stack.md](01-tech-stack.md)
- Route table and layouts in depth: [04-routing-and-layouts.md](04-routing-and-layouts.md)
- Roles, `ProtectedRoute`, `routeAccess`: [05-authentication-and-permissions.md](05-authentication-and-permissions.md)
- What each page area does: [06-features-inventory.md](06-features-inventory.md)
- `src/api/` vs inline calls: [08-api-integration.md](08-api-integration.md)
- Zustand stores: [09-state-management.md](09-state-management.md)
- `components/ui`, `index.css`, component CSS: [10-ui-and-design-system.md](10-ui-and-design-system.md)
- `src/i18n/`: [11-i18n-and-rtl.md](11-i18n-and-rtl.md)
- Test layout: [12-testing-strategy.md](12-testing-strategy.md)

## Unresolved questions

- [ ] Is `src/components/common/OmissionChip.jsx` dead code to delete, or planned for future use? (No importers; phase 14.)
- [ ] Is `public/icons.svg` used by anything outside `index.html` and `src/` (e.g. an external page), or is it leftover? (phase 14)
- [ ] `src/assets/` holds only `.gitkeep` files. Should it stay, or are assets intentionally inline/`public/`?
- [ ] There is no written rule for when a request belongs in `src/api/` versus inline in a page (53 files outside `src/api/` call `lib/http` directly). Is the intended direction to move calls into `src/api/`? (phase 08)
- [ ] `lib/` vs `utils/` has no stated rule. Is the "utils = display formatting" split intentional? (phase 14)
- [ ] `pages/Admin/Blueprints/` contains only a shared panel (`GateReportPanel.jsx`), not a route. Is that placement deliberate?
- [ ] `tests/ui-audit.mjs` header mentions a landing page and "GSAP loads", but `AppRoutes.jsx` says the landing page was retired and GSAP is not in `package.json`. Is the audit script stale? (Header only was read; phase 12.)

## Verification status

| Section | Status | Last checked |
|---|---|---|
| Repository root layout | VERIFIED | 2026-11-18 |
| `src/` folder responsibilities | VERIFIED | 2026-11-18 |
| Exports and dependents (import graph) | VERIFIED | 2026-11-18 |
| Page → route mapping | VERIFIED | 2026-11-18 |
| Test layout | VERIFIED | 2026-11-18 |
| Navigation guide | VERIFIED (paths); conventions inferred from code where noted | 2026-11-18 |
| Business logic inside files | Not analyzed (out of scope) | — |

### How the import graph was built

A read-only Node script walked every `.js`, `.jsx`, `.mjs` and `.css` file under `src/`, extracted `import … from '…'`, `import('…')` and `export … from '…'` specifiers, resolved `@/…` and relative paths to real files (trying `.jsx`, `.js`, `.json`, `.css`, `.mjs` and `index.*`), and counted importers per file, separating test files (`*.test.*`, `*.spec.*`, `__tests__/`, `src/test/`). "Exports" are top-level `export` statements. The script lives in the session scratchpad, not in the repo. Dynamic string-built imports would not be detected; none were seen in `AppRoutes.jsx`, which uses literal `import()` paths.
