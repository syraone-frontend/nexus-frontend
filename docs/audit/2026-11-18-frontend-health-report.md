# NEXUS Frontend: Health, Quality & Progress Audit

| | |
|---|---|
| **Repository** | `nexus-frontend` (branch `dev`, commit `e8614fe`) |
| **Audit date** | 2026-11-18 |
| **Reference spec** | `docs/Nexus_Master_PRD_Final_v2.pdf` (v2.0.0, 3 Apr 2026), plus `docs/backend/blueprint-assessor-approval.md`, `docs/superpowers/plans/2026-10-26-nexus-audit-remediation-plan.md` and the three sample report PDFs in `docs/` |
| **Method** | Static review of all `src/` code (~36k LOC, 392 files), plus lint, unit tests, a production build and `npm audit`. The highest-severity findings were re-checked by hand. The backend repo was not reviewed. Nothing was exploited against a live system. |

---

## Executive Summary

The NEXUS frontend is a **feature-rich, well-tooled React 19 SPA with a solid spine**: central route-level RBAC, lazy routes, full English/Arabic support with RTL, 789 passing tests, and CI/CD with image scanning. Most findings from the previous audit (Oct 2026) are fixed.

The main problem is **governance drift from the PRD**, not code health. Several screens do things the PRD's binding "Key Decisions" forbid:

- a client-computed omnibus "Composite Index"
- non-V1 use cases in every picker
- a non-PRD Domain 6 index set that includes a risk score
- burnout and "future self" prompts in the candidate AI Coach

There is also one high-severity request-forgery path (S-1), and the dark-theme starfield and the login page's 3D scene noticeably hurt runtime cost.

### Scorecard

| Dimension | Score | Verdict |
|---|---|---|
| 1. Architecture | **7 / 10** | Good routing/auth/i18n spine; API layer bypassed, domain constants duplicated, six god components |
| 2. Code quality | **6 / 10** | Consistent conventions and lint gate; duplicated and divergent helpers, magic strings, three styling systems, no type checking |
| 2b. Testing | **7 / 10** | 158 test files, 789 tests, all green; no coverage measurement, no working E2E, 14 sizeable pages untested |
| 3. Performance | **5 / 10** | Route splitting is good; perpetual canvas animation, per-second full-page re-renders, eager locales, heavy 3D login |
| 4. Security | **6 / 10** | No XSS sinks, default-deny RBAC; one High (S-1), tokens in localStorage, CSP not enforced, vulnerable axios/react-router |
| 5. **PRD alignment** | **≈ 50 %** | Lots of correct machinery, but 12 behaviours that contradict binding mandates |
| 6. **Overall completion** | **≈ 65 %** | Most V1 screens exist; governance features missing and contradictions to unwind |

### Build health (measured during this audit)

| Check | Result |
|---|---|
| `npm run lint` | ✅ 0 errors, 12 warnings (mostly `react-hooks/exhaustive-deps`) |
| `npm test` (Vitest) | ✅ **158 files / 789 tests passed** (717 s on Node 22.14; README targets Node 24) |
| `npm run build` | ✅ built in 7.2 s, with a warning about chunks > 500 kB |
| `npm audit --omit=dev` | ⚠️ 33 advisories (1 critical, 23 high, 8 moderate, 1 low); see S-8 |

### Top 6 priorities

1. **Remove the client-side composite score and narrative** from the admin report (D-1, D-2).
2. **Limit use-case pickers to the two V1 use cases** and centralise domain constants (D-3, A-3).
3. **Fix S-1**: encode and validate route params before building API URLs, and stop auto-POSTing from a GET effect.
4. **Fix the consent template mapping** (B-1). Today every candidate sees the generic consent text.
5. **Hide the non-PRD Domain 6 indices (incl. PDRI)** and the burnout/future coach prompts, and audience-filter the coach (D-4…D-6).
6. **Confirm rotation** of the admin credentials still in git history (S-5).

---

## 1. Project Structure & Architecture

**Overall: 🟢 sound foundation, 🟡 uneven layering.**

### 1.1 What is there

```
src/
  api/          9 resource modules (reports, sessions, blueprints, sessionForms, users, …)
  components/   layout/ (AppLayout, ProtectedRoute, navConfig), common/, filters/,
                assessment/ (5 item renderers), ui/ (shadcn)
  hooks/        useAuth, useFilters, useTheme, useScrollReveal
  i18n/         i18next, 9 namespaces × {en, ar}, parity test
  lib/          framework-free helpers (http, publicHttp, errorDetail, reportAudience,
                governance, mapWithConcurrency, …)
  pages/        ~35 feature folders, tests colocated in __tests__/
  routes/       AppRoutes (51 routes) + routeAccess (route → roles)
  store/        Zustand: authStore, toastStore, confirmStore
```

- **Stack:** React 19.2, Vite 8, react-router 7, Zustand 5, axios, i18next, Tailwind 4 + shadcn/base-ui, Recharts, framer-motion and Vitest 4. All are current major versions.
- **Pattern:** a feature-folder-per-screen SPA with central routing and authorization.
- **Delivery:** a multi-stage Dockerfile building an nginx image, and GitHub Actions for CI, dev CD, prod CD and rollback.

### 1.2 Strengths

- **One authorization map.** `src/routes/routeAccess.js` is the single route → role map. `ProtectedRoute` enforces it, and tests check that every sidebar link is allowed for its role and that every route has an entry.
- **Lazy routes.** All 50 non-login routes are `lazy()`-loaded behind one `Suspense`/`ErrorBoundary` (`src/routes/AppRoutes.jsx:28-75`). `DashboardRouter` also lazy-loads each role's dashboard.
- **Pure helpers in `lib/`.** The modules are small and testable: `errorDetail`, `reportAudience`, `mapWithConcurrency`, `governance`. The README explains why new helpers stay out of `http.js`, because ~40 tests mock it.
- **Bilingual from day one.** RTL rules are documented, logical CSS properties are required, and there are RTL-specific tests.
- **Written conventions.** The README covers how to add a page, render errors, handle access control and work with large files.

### 1.3 Weaknesses

| # | Issue | Evidence | Why it matters |
|---|---|---|---|
| A-1 | **The API layer is bypassed more than it is used.** 49–50 page/component files import `@/lib/http` directly and only 20 use `src/api/*`. That is 164 direct `api.*` calls in pages vs 30 in `src/api`. `api/blueprints.js` exports only `gateCheck`. Four files copy-paste a raw `fetch(\`${API_ROOT_URL}/health\`)`. | `Coach/AICoach.jsx:38-44`, `Dashboard/GovernanceDashboard.jsx:35-40`, `Dashboard.jsx:498`, `Settings.jsx:54` | URL building, encoding (see **S-1**), normalisation and error handling are repeated per page. |
| A-2 | **No server-state layer** (react-query/SWR). Each page hand-rolls `useEffect` + `useState` for loading, error and data, refetches on every mount, and has no cache, dedupe or cancellation. | The 3 Zustand stores hold only auth/toast/confirm; there are 0 `AbortController`s | Duplicate requests (§3 P-6), inconsistent loading/error UX, boilerplate. |
| A-3 | **Domain knowledge is copied, and the copies disagree.** The dimension catalogue lives in ≥ 5 places with **different names**, the use-case list in 4 places with **different members**, and staff/status lists are re-declared. | `BlueprintEditor/dimensions.js`, `ControlGrid.jsx:29-40`, `Norms/NormsViewer.jsx:29-35`, `Reports/admin/util.js:35-41`, `glossary.json`; use cases in `constants/filterOptions.js:9`, `AssessmentAgent.jsx:15`, `SessionDetail.jsx:219`, `Sessions.jsx:409` | This is how the PRD drift in §5 (D-3, D-12) happens. One `src/domain/` module would remove it. |
| A-4 | **God components.** Six files exceed 1,250 lines: `ControlGrid.jsx` (1,706, ~55% of it inline CSS), `ReportViewer.jsx` (1,585, 25 subcomponents), `BlueprintEditor.jsx` (1,496, 24 `useState`), `Dashboard.jsx` (1,379), `AppLayout.jsx` (1,283), `QuickBlueprintEdit.jsx` (1,282). | `wc -l` | Hard to review, test and memoise. |
| A-5 | **Two blueprint editors save the same entity with different code**: 2,778 lines and two different `buildPayload`s. | `BlueprintEditor.jsx:511` vs `blueprintForm.js:407` | Fields can drift between "quick" and "advanced" edit. |
| A-6 | **Three styling systems.** Tailwind + shadcn, 13 hand-written CSS files (7,678 lines), and ~490 inline `style={{…}}` objects in 53 files. There are also three card systems (`Card`, `.glass-card`, `.nr-card`). | e.g. `AssessmentAgent.jsx:330-453` | Theming and RTL fixes must be made three times; the CSS bundle is 435 kB raw. |
| A-7 | **Confusing structure.** `Admin/Blueprints/` holds only `GateReportPanel`. Pages import from other pages (`@/pages/Reports/admin/util` ×4, `dimensionVisibility` ×5). `mockups/` (2.6 MB) lives in the app repo. | folder listing | Onboarding cost and hidden coupling. |
| A-8 | **No pagination.** Lists load everything, or a fixed `limit=200` (Control Grid). | `ControlGrid.jsx:10` | PRD §13 requires "high-volume administration and reporting". Backend contract B-8 is agreed but not shipped. |

### 1.4 Scalability verdict

The routing, auth and i18n spine scales. Feature code does not, because data access, domain constants and styling are copied per page. The highest-leverage changes:

1. **A single `src/domain/` constants module** for dimensions, domains, use cases, roles and statuses.
2. **Route every endpoint through `src/api/*`**, behind one URL builder that encodes path segments.
3. **Adopt TanStack Query.**
4. **Keep extracting subcomponents** from the six god components.

---

## 2. Code Quality

**Overall: 🟡 6 / 10.** The code is readable and conventions are mostly followed: error rendering goes through `errorDetail`, a lint rule bans raw `detail`, and i18n parity is tested. The debt is duplication and a lack of shared abstractions, not sloppiness.

### 2.1 Metrics

| Metric | Value |
|---|---|
| Source LOC (non-test JS/JSX) | ~35,900 |
| Test files / tests | 158 / 789 (all passing) |
| Lint | 0 errors, 12 warnings |
| `eslint-disable` comments | 35 (15 `exhaustive-deps`, 10 `set-state-in-effect`, 3 `rules-of-hooks`) |
| TODO / FIXME | 8 |
| Type safety | none: 0 PropTypes, 0 `@typedef`, no `checkJs` |
| Inline `style={{}}` / hex colours in JSX / raw palette classes | ~490 / 389 / 836 |
| `key={index}` sites | 47 |
| `React.memo` / `useMemo` in the biggest pages | 0 `React.memo` app-wide; 0 `useMemo` in `Dashboard.jsx` and `BlueprintEditor.jsx` |

### 2.2 Findings

| ID | Sev. | Finding | Evidence |
|---|---|---|---|
| Q-1 | High | API layer bypassed (see A-1). | 164 direct calls in pages |
| Q-2 | High | Two blueprint editors with separate payload mapping (A-5). `BlueprintEditor` also hard-codes `reason: 'ready for review'`. | `BlueprintEditor.jsx:511,684`, `blueprintForm.js:407` |
| Q-3 | Medium | **Duplicated helpers that disagree.**<br>• `groupSessionsByDay` keys on `started_at\|\|completed_at\|\|last_activity` in one dashboard and `created_at` in another, so the two "activity" charts can show different numbers.<br>• `formatDate` is reimplemented 3×, although `utils/formatDate.js` exists.<br>• There are 3 count-up animations and 3 local status badges, and `BlueprintList` imports the shared badge as `StatusBadgeShared` *and* defines its own.<br>• `saveBlob` is copy-pasted 2×. | `Dashboard.jsx:391` vs `AnalyticsDashboard.jsx:89`; `Sessions.jsx:33`, `ReportViewer.jsx:58`, `ControlGrid.jsx:85`; `InterviewGuide.jsx:148`, `DevelopmentPlan.jsx:214` |
| Q-4 | Medium | **Magic strings for statuses and roles.**<br>• `REPORTABLE_STATUSES` is defined 4× and inlined once; `COMPLETED_STATUSES` adds `finished`/`scored` elsewhere.<br>• There are 23 raw status comparisons and 10 `role === '…'` literals.<br>• `Dashboard.jsx:474` names a check `isAdmin` that also matches `analytics`. | `AssessmentManagement.jsx:100`, `Sessions.jsx:56`, `CandidateDashboard.jsx:34`, `AssessorDashboard.jsx:16` |
| Q-5 | Medium | **English-only content reaches Arabic users:**<br>• the admin-report narrative (also a PRD issue, D-2)<br>• 34 interview prompts<br>• Dev Plan suggestions<br>• Control Grid dimension names<br>• ~88 English `defaultValue` fallbacks | `Reports/admin/util.js:182-251`, `InterviewGuide.jsx:25`, `DevPlan/DevelopmentPlan.jsx:59`, `ControlGrid.jsx:29-60,452` |
| Q-6 | Medium | **Design tokens bypassed**: `#2DB4A5` appears 97×; hover effects via `onMouseEnter` style mutation; 64 hand-written `<svg>` icons even though `lucide-react` is installed. | `Dashboard.jsx` (120 hex), `ControlGrid.jsx` (96 hex), `AppLayout.jsx:310-311` |
| Q-7 | Medium | **God components** (A-4). ControlGrid passes `t` and helpers through props instead of using hooks. | see A-4 |
| Q-8 | Low | **Dead or broken code:**<br>• `OmissionChip` is never imported.<br>• The "Send for review" button runs only `console.log('TODO…')`.<br>• `@fontsource-variable/geist` is never imported.<br>• `tests/ui-audit.mjs` navigates to a retired `/landing.html`.<br>• `mockups/` is unused by the build. | `components/common/OmissionChip.jsx`, `DimensionPreview.jsx:36-38`, `tests/ui-audit.mjs:117` |
| Q-9 | Low | **ESLint configuration gaps:**<br>• `varsIgnorePattern: '^[A-Z_]'` hides unused components (that is how `OmissionChip` survived).<br>• There is no `jsx-a11y` or React plugin, so missing `key` props aren't linted.<br>• The 3 `rules-of-hooks` disables exist only because a plain function is named `useCaseLabel`.<br>• `ecmaVersion` is set to both 2020 and `latest`. | `eslint.config.js:17-26`, `Dashboard.jsx:452` |
| Q-10 | Low | **No type checking at all**, so API contract changes surface only at runtime. | `jsconfig.json` |
| Q-11 | Low | **One app-wide `ErrorBoundary`** whose recovery is a full reload, so one page crash blanks the shell. It shows the raw `error.message` to users. | `AppRoutes.jsx:86`, `ErrorBoundary.jsx:32,48` |
| Q-12 | Low | **i18next `debug: import.meta.env.DEV`** dumps config on every test, burying real failures in ~440 kB of output. | `src/i18n/index.js:70` |

### 2.3 Testing

**Strengths:**
- 789 tests pass.
- Coverage is good for Reports (15 files), AgentIntake (11), the blueprint editors (10), Sessions (9), `lib/` and i18n (key existence, parity, RTL snapshots).
- Route-access consistency is tested.
- CI runs lint, then tests, then build on every PR.

**Gaps:**
- **No coverage measurement.** There is no `coverage` config or `@vitest/coverage-*` package, so "how much is tested" is unknown.
- **No working E2E.** `tests/ui-audit.mjs` is manual, needs live credentials and is out of date.
- **Slow suite.** The run took ~12 min locally: environment setup dominates (jsdom per file), with cumulative environment time of 1,479 s.
- **Governance logic is untested.** There is no test for `ConsentScreen` use-case mapping (that is how **B-1** shipped) or for the composite/narrative logic.

Untested pages (no `__tests__` beyond i18n snapshots):

| Page | LOC | Page | LOC |
|---|---|---|---|
| `ControlGrid` | 1,706 | `DomainSixCompute` | 237 |
| `Dashboard` (admin) | 1,379 | `HelpCenter` | 237 |
| `ScoringDashboard` | 558 | `OnboardingWizard` | 220 |
| `AICoach` | 283 | `ItemBankUpload` | 202 |
| `ContextForm` | 273 | `BlueprintHistory` | 190 |
| `RoleFitCompute` | 271 | `NormsViewer` | 188 |
| `FormBuilder` | 260 | `Governance` | 102 |

---

## 3. Performance

**Overall: 🟠 5 / 10.** Route-level code splitting is done well. The runtime cost comes from always-on animation, avoidable re-renders and a heavy first load.

### 3.1 Measured bundle (production build)

| Asset | Raw | Gzip | Notes |
|---|---|---|---|
| Entry (index + preloaded chunks + CSS) | — | **≈ 368 kB** | Includes **all 18 locale JSONs** (~422 kB raw, both languages, all namespaces) |
| `style-*.css` (single bundle) | 435 kB | 99 kB | `cssCodeSplit: false`, so every page's CSS is render-blocking on `/login` |
| `react-spline-*.js` | 2,033 kB | 571 kB | Fetched by the login page |
| `physics-*.js` (Spline runtime) | 1,988 kB | 734 kB | Plus `howler`, `opentype`, `navmesh`, `gaussian-splat` sub-chunks pulled in by the Spline runtime |
| `http-*.js` | 418 kB | 131 kB | Shared vendor chunk (no `manualChunks`) |
| `Dashboard-*.js` / `PieChart-*.js` | 171 / 290 kB | 53 / 88 kB | Lazy |
| Fonts | 166 woff2, 5.8 MB | — | Loaded on demand per unicode range; Arabic is lazy (good) |

### 3.2 Findings

| ID | Sev. | Finding | Evidence | Fix |
|---|---|---|---|---|
| P-1 | 🔴 High | **The starfield canvas never stops.** Under `prefers-reduced-motion` it should draw one frame, but `frame()` always reschedules itself. It sets `shadowBlur` per star per frame, sits behind `backdrop-filter: blur(22px)` cards, runs on every page in the default dark theme, and keeps going when the tab is hidden. | `components/layout/Starfield.jsx:91-112`, `AppLayout.jsx:694`, `index.css:899` | Schedule rAF only when not reduced; pre-render star sprites; pause on `visibilitychange`. |
| P-2 | 🔴 High | **A per-second clock re-renders the entire 1,706-line Control Grid.** `setInterval(() => setClock(new Date()), 1000)` lives in the top component, and there is no `React.memo` anywhere. `Login.jsx` already isolates its clock correctly. | `ControlGrid.jsx:475-481,775` | Move it into a `<LiveClock/>` leaf. |
| P-3 | 🔴 High | **A heavy first load for candidates.** The login page (eager) always mounts the Spline robot from a remote host, including on mobile (it becomes a 38vh band) and under reduced motion. Its pointer handler calls `querySelector` + `getBoundingClientRect` every move. | `Login.jsx:10,67-69,673`, `AppRoutes.jsx:12` | Self-host or drop the scene; skip it on reduced motion, narrow screens and Save-Data; cache the canvas reference. |
| P-4 | 🟠 Medium | **All translations are in the entry chunk.** Both languages and all 9 namespaces load for every visitor; `admin.json` alone is 78 kB (en) + 100 kB (ar). | `src/i18n/index.js:5-23` | Lazy-load per language and namespace. |
| P-5 | 🟠 Medium | **A single render-blocking CSS file**, plus large inline `<style>` blocks (922 lines in ControlGrid, 430 in the eager Login). | `vite.config.js:23`, `ControlGrid.jsx:781-1703`, `Login.jsx:281-711` | Re-enable CSS code-splitting (a `vite:preloadError` handler already exists) and move inline CSS to files. |
| P-6 | 🟠 Medium | **No request caching or limits.** `/sessions/admin/all` is called from 8 places, several unbounded. `api/assessmentNames.js` refetches all sessions (incl. voided) on every Cohort, Compare, DevPlan and InterviewGuide mount. | `Dashboard.jsx:491`, `AnalyticsDashboard.jsx:142`, `AssessmentManagement.jsx:149`, `api/assessmentNames.js:19` | TanStack Query plus server-side limits (B-8). |
| P-7 | 🟠 Medium | **N+1 fetching.** AI Coach fetches one report per session **serially**. Cohort issues up to 50 × 2 requests. | `Coach/AICoach.jsx:42-45`, `Cohort/CohortAnalytics.jsx:52`, `api/sessionReport.js:41-53` | Use a batch endpoint, or at least `mapWithConcurrency` (already used in `ReportList`). |
| P-8 | 🟠 Medium | **The admin dashboard renders up to 10× on load**: 9 parallel requests each call their own `setState`, and derived data is recomputed every render with 0 `useMemo`. | `Dashboard.jsx:417-461,483-500,560,609-637` | Batch state; memoise the derivations. |
| P-9 | 🟠 Medium | **`useScrollReveal` re-queries the DOM** for 60 frames, then on every mutation anywhere in `document.body`. A second reveal system (framer-motion) runs alongside it. | `hooks/useScrollReveal.js:37,62-70` | Use one IntersectionObserver per element. |
| P-10 | 🟡 Low | **Fonts:** 6 Latin families / 23 weight files load eagerly; IBM Plex is used on only 3 pages; Geist is unused. | `src/fonts/latin.js`, `index.css:6-7` | Trim the families and weights. |
| P-11 | 🟡 Low | **framer-motion ignores reduced motion** (no `MotionConfig`/`useReducedMotion`), although `ScrollReveal` claims to respect it. This is also an accessibility issue. | `components/common/ScrollReveal.jsx:3` | `<MotionConfig reducedMotion="user">` |
| P-12 | 🟡 Low | **`useAuth()` subscribes to the whole Zustand store** in 25 files, and each instance mounts its own `fetchUser` effect. | `hooks/useAuth.js:5` | Use selectors and dedupe the fetch. |
| P-13 | 🟡 Low | **A wasted request:** `/analytics/sessions/metrics` is fetched and discarded. | `AnalyticsDashboard.jsx:112,143` | Remove it. |
| P-14 | 🟡 Low | **No cleanup:**<br>• 0 `AbortController`s; only 13 of 64 effect files use a `cancelled` flag.<br>• Stagger timeouts are not cleared.<br>• The notification bell polls every 60 s while the tab is hidden.<br>• `ReportViewer` POSTs `/reports/generate` from inside a GET effect, so StrictMode fires it twice in dev. | `NotificationBell.jsx:59`, `CinematicHero.jsx:32`, `Domain6Panel.jsx:80`, `ReportViewer.jsx:1314` | Add cancellation; pause polling when hidden. |
| P-15 | 🟡 Low | **List and CSS costs:**<br>• 47 `key={i}` sites, including editable rows.<br>• No virtualisation for the item-bank table.<br>• A global `* { transition-property: … }` rule applies to every element. | `QuickBlueprintEdit.jsx:131`, `AnalyticsDashboard.jsx:474`, `index.css:299` | Use stable keys and virtualise long tables. |

**Positives:**
- Route-level and dashboard-level lazy loading.
- Recharts, framer-motion and Spline are kept out of the entry chunk.
- A guarded chunk-reload on `vite:preloadError`.
- Self-hosted fonts.
- Every `createObjectURL` is revoked.
- `useTheme` uses `useSyncExternalStore`.

---

## 4. Security

**Overall: 🟡 moderate risk.** The previous audit's worst problems are fixed:
- unguarded admin routes (F-01)
- candidates seeing the admin report (F-02)
- raw `detail` crashes (F-04)
- plaintext test credentials (F-18)

There are no raw-HTML sinks in app code. What's left: one high-severity request-forgery path, token storage, browser hardening that isn't enforced, and dependency hygiene. Secrets are masked below.

### 4.1 Findings

| ID | Severity | Finding | Evidence | Recommendation |
|---|---|---|---|---|
| S-1 | 🔴 **High** (needs backend confirmation) | **Client-side path traversal into authenticated API calls.** React Router decodes `%2F` → `/` in route params (`react-router/dist/development/chunk-QFMPRPBF.mjs:764`), and pages put params into API paths unencoded. On a 404, `ReportViewer` makes admins and assessors **automatically POST** `/reports/generate/${sessionId}`. A crafted link like `/reports/..%2F..%2Fsessions%2F<id>%2Freset/candidate` therefore makes an admin's browser send a Bearer-authenticated `POST /api/v1/sessions/<id>/reset`. Verified from code; not exploited live. | `pages/Reports/ReportViewer.jsx:1298,1306-1314`; same pattern in `AssessmentShell.jsx:79,97`, `api/sessions.js`, `api/sessionForms.js`, `BlueprintEndorsement.jsx:24`, `ShareReport.jsx:274` | Validate every route ID against a UUID pattern and `encodeURIComponent` path segments in one shared helper. Never trigger a write from a read effect. |
| S-2 | 🟠 Medium | **Access and refresh tokens in `localStorage`.** Any XSS or third-party script can read the long-lived refresh token, and tokens persist on shared assessment-centre machines. | `store/authStore.js:41-44`, `lib/http.js:80-81` | HttpOnly/Secure/SameSite refresh cookie (backend B-9 is agreed) and an in-memory access token. |
| S-3 | 🟠 Medium | **Browser hardening not enforced.**<br>• The CSP is `Report-Only`, and its `script-src` allows `https://unpkg.com` (which serves any npm package).<br>• No `X-Frame-Options` (clickjacking), HSTS, `X-Content-Type-Options`, `Referrer-Policy` or `Permissions-Policy`.<br>• No `server_tokens off`; `vercel.json` sets no headers. | `docker-nginx.conf:26-49` | Enforce the CSP, drop `unpkg.com` (self-host the Spline/Draco assets) and add the missing headers. |
| S-4 | 🟠 Medium | **Open redirect after login.** `?next=/%09/evil.example` passes the `startsWith('/') && !startsWith('//')` check. The URL parser strips the tab and resolves `//evil.example`, and react-router 7.14.0 falls back to `location.assign` cross-origin. | `pages/Login/Login.jsx:14-17` | Reject control characters and require `new URL(next, origin).origin === location.origin`. Upgrade react-router. |
| S-5 | 🟠 Medium (High if not rotated) | **Admin credentials remain in git history** of the org repo (`328f313`, `ac686c2`). They were removed from the file in `b4ebbd2`; rotation is unconfirmed. | `tests/ui-audit.mjs` history | Confirm rotation (remediation task T1.1). |
| S-6 | 🟠 Medium | **Third-party code on the password page.** The Spline scene loads from `prod.spline.design`, and its runtime pulls JS/WASM from `unpkg.com`/`gstatic.com` without SRI. | `Login.jsx:10` | Self-host it or remove it from the login page. |
| S-7 | 🟠 Medium | **The dev stack is plain HTTP on a public IP**, so credentials travel in cleartext. Prod smoke tests default to `http://`. | `.github/workflows/cd-dev.yml:2,30`, `build-deploy.yml:126` | Put TLS in front of dev. |
| S-8 | 🟠 Medium | **Vulnerable runtime dependencies.** `axios` 1.14.0 and `react-router(-dom)` 7.14.0 (open-redirect advisories) ship in the bundle. Most of the 33 audit hits come from the `shadcn` **CLI** listed under runtime `dependencies` (express, hono, MCP SDK, dotenvx…); none of it is bundled. | `package.json` | Upgrade axios (≥1.20) and react-router (≥7.18.2); move `shadcn` to `devDependencies`. |
| S-9 | 🟠 Medium | **Managers can share audiences they cannot view** (`candidate`, `executive`). The signed-in fallback in the shared viewer then fetches them directly, past the allow-list. | `pages/Share/ShareReport.jsx:26,291` vs `lib/reportAudience.js:19` | Intersect with `allowedAudiencesForRole`; enforce on `POST /shares`. |
| S-10 | 🟡 Low | **Bearer token can be logged.** Raw axios errors (whose `config.headers` include `Authorization`) are `console.error`-ed in production. | `AssessmentManagement.jsx:159,197,209` | Log `errorDetail(err)` only. |
| S-11 | 🟡 Low | **Session robustness:** any refresh failure (network or 5xx) logs the user out, and the refresh lock is per-tab (cross-tab rotation races; logout not broadcast). | `lib/http.js:64,114-118` | Clear the session only on 401/403; use `navigator.locks`/BroadcastChannel. |
| S-12 | 🟡 Low | **Share-link hygiene:**<br>• "never" expiry is allowed<br>• full tokens (including revoked ones) are re-displayed, which implies readable storage<br>• no `Referrer-Policy` | `ShareReport.jsx:69,179,217,235` | Cap expiry, hash tokens, show each once, send `no-referrer`. |
| S-13 | 🟡 Low | **Config leaks:**<br>• a hard-coded prod API fallback<br>• an unused Supabase URL and anon key in the tracked `.env.production`<br>• `.github/owners.yml:34` reveals a local path to VM credentials | `lib/apiBase.js:3` | Fail the build without `VITE_API_URL`, remove the Supabase vars, remove the path. |
| S-14 | 🟡 Low | **CI/CD supply chain:**<br>• actions pinned to movable tags<br>• `appleboy/ssh-action` holds the deploy key<br>• the deploy runs `eval "$CMD"`<br>• the first Trivy step doesn't fail on HIGH | `.github/workflows/build-deploy.yml:74-114` | Pin to SHAs, drop `eval`, fail on fixable HIGH. |
| S-15 | 🟡 Low | **Client-only gates:**<br>• `/auth/register` with a user-chosen `role`<br>• report generation is hidden-button-only<br>• the CSV upload has no size limit and a case-sensitive, drag-only extension check | `UserManagement.jsx:133-138`, `ReportViewer.jsx:1306`, `ItemBankUpload.jsx:48` | Confirm the backend enforces admin-only, roles, size, type and CSV-formula injection. |

### 4.2 Verified good practices

- **Default-deny RBAC.** Unknown paths are denied and an unknown role is treated as candidate. The role comes from `/auth/me`; JWTs are never decoded client-side.
- **Report audiences are checked before any fetch** (`ReportViewer.jsx:1251-1262`).
- **No XSS sinks:** no `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `new Function`, and external links use `rel="noopener noreferrer"`.
- **A lint rule bans rendering raw FastAPI `detail`.**
- **Logout revokes the session server-side** with an explicit token. Concurrent 401s share one refresh.
- **The public share viewer** uses a separate client with no auth or redirect, and refuses the admin audience.
- **Least-privilege CI:** no `pull_request_target`, images are Trivy-scanned, and rollback validates its input.

---

## 5. PRD Alignment

### 5.1 Score

The PRD is a whole-platform spec. Scoring, calibration, norming and adverse-impact statistics belong to the backend or the science team. This score covers only the **45 requirements the frontend owns**: those that need a screen, a control, a guard or a display rule.

Scoring rules:
- Each requirement is scored **Aligned = 1**, **Partial = 0.25–0.75**, or **Missing / Contradicts = 0**.
- Areas are weighted by PRD emphasis. The ten "Key Decisions" are binding mandates, so area A carries the most weight.

| Area | Weight | Req. | Score |
|---|---|---|---|
| A. V1 scope & the 10 non-negotiable mandates (Key Decisions, §0.4) | 25% | 9 | **36%** |
| B. Reporting engine presentation (§6.3, §8, §10, §11.2) | 25% | 11 | **43%** |
| C. Role fit & blueprint governance (§7, §11.3) | 20% | 6 | **65%** |
| D. Assessment delivery & response quality (§1.3, §4, §5.11, §6, §12) | 15% | 8 | **72%** |
| E. Governance, privacy, ethics, a11y & l10n (§9, §13) | 15% | 10 | **45%** |
| **Weighted PRD alignment** | | **44** | **≈ 50% (range 45–55%)** |

Much of the machinery is right: output states, validity states, layered reports (A–E), the blueprint lifecycle, the BQ gate, QC review, the audit trail, route RBAC and the exact mandated disclaimer text. The score is pulled down mostly by **behaviours the PRD explicitly forbids**, rather than by missing features.

### 5.2 Implemented features that deviate from or contradict the PRD

| # | PRD rule broken | What the code does | Evidence |
|---|---|---|---|
| **D-1** | **Key Decision #4**: "No omnibus total-person score… never collapse a person into one master number." | The admin report computes a **Composite Index in the browser**: the mean of every measured dimension across all domains. It shows it as the hero numeral, bands it Strong/Moderate/Developing, and repeats it in the sticky ticker. | `pages/Reports/admin/util.js:27-33` (`computeComposite`), `CinematicHero.jsx:21,75-95`, `StickyTicker.jsx:23`, `CinematicAdminReport.jsx:48,260-264` |
| **D-2** | **§8.7** percentiles/benchmarks only with validated norm groups (none exist at V1); **§8.12** narration by the governed reporting agent; **§9.12** explanation traceability | The same report writes its **own narrative client-side** ("…at or above *typical benchmarks*… *broad readiness*…"). These are unsupported benchmark and readiness claims that bypass the reporting engine. The text is hard-coded English. | `pages/Reports/admin/util.js:182-251` (`interpretComposite`), rendered at `CinematicAdminReport.jsx:265-270` |
| **D-3** | **Key Decision #1 / §0.4**: only `developmental` and `hiring_support_validated_blueprint` at V1; excluded use cases may not be offered | Session assignment, session editing and the Assessment Agent offer **8 use cases**: `succession_planning`, `promotion_readiness`, `team_development`, `coaching`, `self_reflection`, `onboarding`, plus the two V1 ones. Filters list a 9th (`selection_support`). | `Admin/Sessions/Sessions.jsx:409-415`, `SessionDetail.jsx:219-221`, `AssessmentAgent/AssessmentAgent.jsx:15-24`, `constants/filterOptions.js:9-19` |
| **D-4** | **§2.7** Domain 6 index set; **§0.4** "all Domain 6 contextual indices restricted until external criterion validity studies complete"; **§8.13** Phase 1 = "no risk outputs" | The UI renders **8 Domain 6 indices that do not exist in the PRD**: CAI, DII, AFI, ECFI, SII, DDI, **PDRI ("Pressure Distortion Risk Index")** and ECSI. They appear on the admin report, the session bundle and a compute page. PDRI is a risk score; the code inverts its colour because "high PDRI = bad". | `Reports/admin/Domain6Panel.jsx:5-25`, `Admin/Sessions/AssessmentBundleView.jsx:285-292`, `Admin/DomainSixCompute/`, `en/glossary.json:96` |
| **D-5** | **§8.9**: risk/derailment for candidates = BLOCKED; **§9.12**: no construct invention, no silent inference expansion | The candidate AI Coach suggests "What is my **burnout risk**?" and "What does my future look like in 12 months?" | `Coach/AICoach.jsx:12-20`, `en/reports.json:807-809` |
| **D-6** | **§8.8/§8.9** audience eligibility | The AI Coach loads **every** report for the candidate's sessions and lists them by `audience_type`, without `allowedAudiencesForRole`. `ReportViewer` has this guard; the coach does not. If the backend returns admin-audience reports (the earlier F-02 finding says it did), a candidate can chat over them. | `Coach/AICoach.jsx:38-50,117-119` vs `lib/reportAudience.js` |
| **D-7** | **§8.7**: "Percentile… allowed only when θ is on a validated reporting scale with an established norm group" | `NormsViewer` shows percentiles from an **invented** normal distribution (mean 50, SD 15; the function is literally `pretendCdf`) for all 34 dimensions, including Phase-2 D3/D5. It is limited to admin and governance, but it is still presented as norms. | `Norms/NormsViewer.jsx:1-27` |
| **D-8** | **Key Decision #10**: every output carries `scoring_version` **and** `synthesis_weight_version` | `synthesis_weight_version` is never read or shown (0 references). When `scoring_version`/`reporting_policy_version` are missing, the hero **invents `'1.0.0'` / `'rp_v1.0'`** instead of flagging the gap. | `Reports/ReportViewer.jsx:274-275` |
| **D-9** | **Key Decision #9 / §9.9 / §9.10**: no non-English deployment before measurement invariance; "validated localization rather than informal translation" | Assessment items switch to Arabic **field by field, falling back to English**, so one item can mix languages. No invariance flag gates this. *Needs a product/science decision.* | `lib/localizeItem.js:1-17` |
| **D-10** | **§0.4**: Phase-2 domains D3/D5 inactive at V1 | `FormBuilder` correctly disables D3/D5, but the Blueprint Editor offers all 34 dimensions with no Phase-2 gate and labels D4 "Leadership" (PRD: Emotional & Social Functioning). | `Admin/BlueprintEditor/dimensions.js:18-51` vs `FormBuilder.jsx:21-23` |
| **D-11** | **§7.1** "governance approves"; **§9.11** human oversight | Blueprint Studio shows **Approve** to assessors for blueprints they own, which removes the second reviewer. The backend handoff doc itself lists separation of duties as undecided. | `Admin/BlueprintEditor/BlueprintApprovalPanel.jsx`, `docs/backend/blueprint-assessor-approval.md` |
| **D-12** | **§10**: enterprise display names | D6 is shown as "Contextual Alignment & Decision Influence" (PRD: "Fit and Readiness Indices"). D4 is "Emotional Intelligence" (PRD: "…and Relationships"). The Control Grid hard-codes names that differ from the glossary: `D1-EO` "Emotional Openness" ≠ "Exploratory Openness", `D1-IN` "Integrity", `D2-DC` "Decision Calibration" ≠ "Decision Complexity". | `en/glossary.json` (`domain.*`), `ControlGrid.jsx:29-40` |

> **Backend-generated reports (outside frontend scope, but delivered through it).** The sample PDFs in `docs/` contain:
> - a "composite capability index"
> - a "leadership readiness classification"
> - "Burnout Risk 33%", computed from "0 of 3 inputs measured"
> - a "Future Self Simulation" and a "17-engine suite"
>
> The *candidate* PDF also shows the admin-only banner "Interpretation Restricted — Human Review Required… Failed checks: Coverage, Reliability, Validity". These break the same mandates (#4, §8.9, §8.13, §9.12) on the backend and should go to that team.

### 5.3 Requirement-by-requirement status (frontend scope)

Legend: ✅ Aligned · 🟡 Partial · ❌ Missing · ⛔ Contradicts

**A. V1 scope & non-negotiable mandates**

| Requirement | Status | Notes |
|---|---|---|
| KD1: two use cases only | ⛔ | D-3. Also `AssessmentManagement.jsx:306-308` labels every non-developmental session "Hiring support". |
| KD2: Derailment Risk Index blocked | 🟡 | There is no DRI as such, but PDRI and burnout-risk outputs exist (D-4, D-5). |
| KD3: Values Alignment never in selection | ✅ | Not implemented (correct for V1). |
| KD4: no omnibus score | ⛔ | D-1. `RoleFitSection` also headlines an "Overall Fit Score" plus fit band, while §0.4 says "No omnibus fit score" for hiring support. This needs clarifying against §5.6. |
| KD5: role fit needs a validated blueprint | 🟡 | The lifecycle has `validated`, but "Assign" is also enabled for `approved` (`BlueprintList.jsx:245`), and `RoleFitSection` has no blueprint-status gate; it relies on the backend. |
| KD6: calibration gates | 🟡 | The Control Grid reads `/scoring/calibration`, but no `CALIBRATION_*` status is surfaced. |
| KD7: audit-log failure blocks everything | 🟡 | No SEV-1 "maintenance" handling. The Governance page **hard-codes "Active"** for consent tracking, counterbalancing, QC flags and audit logging (`Admin/Governance/Governance.jsx:83-97`), so it can never show a failure. |
| KD8: per-use-case, revocable consent | 🟡 | Consent is captured per session with `use_case`, but see **B-1**. There is no revocation UI and no separate consent for Values Alignment, research or third-party sharing. |
| KD9: no cross-cultural deployment without invariance | 🟡 | D-9. |
| KD10: version tags on every output | 🟡 | D-8. |

**B. Reporting engine presentation**

| Requirement | Status | Notes |
|---|---|---|
| Six output states (§8.4) | 🟡 | `VISIBLE_WITH_CAUTION`, `DOWNGRADED`, `HIDDEN` and `NOT_GENERATED` are rendered (`ReportViewer.jsx:552-625`); hidden items get no standard omission sentence. |
| Validity states (§6.1) | 🟡 | Labelled via glossary; `PASS_WITH_LIMITS` and `VALID_BUT_UNINTERPRETABLE` handled; restricted-interpretation mode exists. |
| `DEFERRED` state + reason codes (§6.3) | ❌ | 0 references. |
| Omission matrix OM-01…06 (§8.11) | 🟡 | `OmissionChip` exists but is **never imported**. |
| Mandatory disclaimer (§8.2) | 🟡 | The exact text is in `en/reports.json:207`, but it renders only when the backend sends `disclaimers` (`ReportViewer.jsx:1153-1155`), so the UI can't guarantee it appears in every report. |
| Audience-specific reports (§8.8, §11.2) | 🟡 | candidate, assessor, hiring_manager and admin exist with a role → audience guard; HR/Talent Partner, Executive and Research are missing; the coach bypasses the guard (D-6). |
| Display hierarchy, layers A–E (§8.10) | ✅ | `layer_a`…`layer_e` are consumed directly. |
| Percentile rules (§8.7) | ⛔ | D-7, D-2. |
| Top 10 Dimensions view; rank 5 "Coming in Phase 2" (§10) | ❌ | 0 references. |
| Enterprise domain names (§10) | 🟡 | D-12. |
| Domain 6 index set (§2.7) | ⛔ | D-4. |

**C. Role fit & blueprint governance**

| Requirement | Status | Notes |
|---|---|---|
| Role evidence intake & blueprint fields (§7.2, §7.3) | ✅ | Agent Intake and the 5-step editor (rationale, weights, excluded dimensions, confidence). |
| Maturity states & lifecycle (§7.4, §11.3) | ✅ | draft → under_review → approved → validated → deprecated → archived. |
| BQ scorecard & 0.70 gate (§7.5) | ✅ | Gate check before submit (`Admin/Blueprints/GateReportPanel.jsx`). |
| Versioning & score invalidation (§7.6) | 🟡 | The history page and the version on role fit exist; there is no `BLUEPRINT_INVALIDATED` state or notice. |
| Adverse impact analysis (§7.7) | ❌ | No UI to attach or review it before approval. |
| Governance approval / separation of duties | 🟡 | D-11. |

**D. Assessment delivery & response quality**

| Requirement | Status | Notes |
|---|---|---|
| Method families: Likert, forced-choice, SJT, cognitive (§4.1) | ✅ | `components/assessment/*`. Simulations are not required for V1. |
| Consent module before items (§1.3) | 🟡 | The gate works; the content mapping is broken (B-1). |
| Counterbalancing A/B visible (§5.11) | ✅ | Shown in Sessions, Assessment Management and Form Builder. |
| Response-quality review: RQ, MV flags, QC (§5.9, §6.2) | ✅ | QC Dashboard, governance chips, manual-override banner. |
| Retest policy (72 h / 14 days / suspended) (§6.1) | ❌ | 0 references. |
| Failover messages (§12) | 🟡 | The completion screen polls for the report (60 s max); consent-store and audit-store outages are not handled. |
| Structured interview prompts (§0.4) | ✅ | Interview Guide (prompts are English-only, Q-5). |
| Developmental suggestions (§0.4) | 🟡 | Dev Plan exists; suggestions are hard-coded English. |

**E. Governance, privacy, ethics, accessibility, localization**

| Requirement | Status | Notes |
|---|---|---|
| Human oversight / restricted interpretation (§9.11) | ✅ | QC review, manual override, "human review required" mode. |
| Audit trail UI (§9.8, §13) | 🟡 | Admin only; governance access waits on backend B-2. |
| Data retention & deletion on request (§9.6) | ❌ | No candidate-facing request, export or delete flow. |
| Accessibility (§9.10) | 🟡 | 240 `aria-*` attributes app-wide, but assessment item buttons expose no selected state (`LikertItem.jsx:19-34`: no `aria-pressed` or radio semantics). No timing accommodations; reduced motion is not honoured (P-1, P-11). |
| UI localization (§9.10) | 🟡 | Full en/ar parity test, but English-only modules remain (Q-5). |
| RBAC (§13) | ✅ | `routeAccess.js` + `ProtectedRoute` + tests. |
| AI governance (§9.12) | ⛔ | D-2, D-5. |
| Item bank metadata (§4.2) | 🟡 | Upload and explorer exist; `validation_status`, `item_method_type`, `reading_level`, DIF status and security class are not surfaced. |
| Calibration status flags (§5.10) | ❌ | Not shown. |
| Measurement-invariance flags (§9.9) | ❌ | Not shown. |

### 5.4 Functional bugs found while mapping the PRD

| # | Bug | Evidence | Impact |
|---|---|---|---|
| **B-1** | **The consent template never matches.** `ConsentScreen` maps the keys `selection`/`development`, but sessions carry `developmental`/`hiring_support_validated_blueprint`. Every candidate gets the generic template, never the use-case text that §9.7 requires (pre-hire consent must name the role and employer). A missing `use_case` is posted as `'selection'`, which is not a V1 use case. | `pages/Assessment/ConsentScreen.jsx:6-15`, `AssessmentShell.jsx:129-131,288` | Consent validity |
| **B-2** | **The governance dashboard's "pending review" count reads the wrong field.** It filters `bp.status`, but blueprints use `approval_status` (as `BlueprintList` and `Dashboard.jsx:644` do), so the count is very likely always 0. | `Dashboard/GovernanceDashboard.jsx:40-45` | Governance users miss pending reviews |
| **B-3** | **Use-case mislabelling.** Every non-`developmental` session is shown as "Hiring support". | `Admin/AssessmentManagement/AssessmentManagement.jsx:306-308` | Wrong governance context |
| **B-4** | **Governance status is static.** All four "platform status" tiles always say "Active". | `Admin/Governance/Governance.jsx:83-97` | Silent degradation, which §12 forbids |

### 5.5 Inconsistencies inside the PRD itself (worth resolving with product)

- **Blueprint states.** §7.4 lists Draft/Reviewed/Approved/Validated, while §11.3 lists `draft/under_review/validated/deprecated/archived`. The code follows a union of both.
- **Approved vs validated.** Hiring support needs `validated` (§0.4, KD5), but §7.4 grants *Approved* "operational role fit". This affects KD5 above.
- **Role-fit score.** §0.4 says "No omnibus fit score" for hiring support, while §5.6 defines a single `Fit(r)` index.
- **RQ levels.** §8.6 P4 calls "RQ-0 (invalid) or RQ-1 (severely degraded)", while §6.2 defines RQ-0 as *Clean*.

---

## 6. Overall Project Completion

### 6.1 Estimate

> **≈ 65% complete toward a PRD-compliant V1 frontend (range 60–70%).**

The delivered breadth is large:
- 51 routes
- a dashboard for every PRD persona
- a working loop from assessment through scoring, report and sharing
- the blueprint lifecycle with governance review
- CI/CD and 789 tests

About 75–80% of the **screens** V1 needs already exist. Three blocks of work remain, together about a third of the total effort:
- the missing governance features
- reworking the contradictions in §5.2
- the backend-blocked items from the remediation plan

### 6.2 Checklist

**✅ Fully implemented**
- Authentication, session restore, single-flight token refresh, server-side logout revocation
- Route-level RBAC for 6 roles, with nav-consistency tests
- Role-specific dashboards (admin, assessor, manager, governance, analytics, candidate)
- The candidate assessment flow: consent gate, module progression, pause/resume, 5 item renderers, completion screen and PDF
- Session management: assignment, detail, bundle view, session-form editor, custom items
- Blueprint Studio: intake agent, 5-step editor, quick edit, history, gate check/BQ, lifecycle actions, reviewer endorsement
- The report viewer: layers A–E, output-state rendering, audience switcher and guard, PDF download
- QC dashboard, scoring dashboard, manual override, governance chips
- Interview guide, development plan, candidate comparison, cohort analytics, share links with expiry
- Audit trail (admin), user management, notifications, help center, settings and profile
- Full English/Arabic UI with RTL and a parity test
- CI (lint, tests, build), the Docker/nginx image, Trivy scan, dev and prod CD, and the rollback workflow

**🟡 Partially implemented**
- Per-use-case consent: the gate works, but there is bug B-1, no revocation and no per-output consent
- Score version display: `scoring_version` only, with fabricated fallbacks
- Omission explanations: the component exists but is unused, with no OM-01…06 mapping
- The mandatory disclaimer: the text exists, but rendering depends on the backend payload
- The audience model: 4 of the PRD's 6–7 audiences
- Blueprint versioning: history exists; invalidation state and notice do not
- Failover UX: report polling only
- Phase-2 gating: in Form Builder, but not in Blueprint Editor, Norms or Control Grid
- Accessibility: good in places, but item state semantics and reduced motion are missing
- Item-bank governance metadata
- The anonymous shared-report viewer: it falls back to an authenticated fetch until backend B-3 ships
- Server-side pagination: blocked on backend B-8

**❌ Missing**
- The Top 10 Dimensions enterprise view (§10)
- The `DEFERRED` state and its reason codes (§6.3)
- The retest-policy flow (§6.1)
- Adverse impact analysis capture and review (§7.7)
- `BLUEPRINT_INVALIDATED` handling and the HR notification (§7.6)
- Calibration-status and measurement-invariance flags (§5.10, §9.9)
- The HR/Talent Partner, Executive and Research report audiences (§8.8)
- Candidate data rights: deletion request, export, consent revocation (§9.6, §9.7)
- SEV-1/SEV-2 failover screens for when the audit log or consent store is down (§12)
- Timing accommodations (§9.10)
- The httpOnly refresh-token cookie (remediation T4.7, blocked on backend B-9)

**⛔ Implemented, but must be removed or reworked (§5.2)**
- The client-side composite score and narrative (D-1, D-2)
- Non-V1 use cases in all pickers (D-3)
- The non-PRD Domain 6 indices, including the PDRI risk index (D-4)
- The burnout and future-self coach prompts, and the coach's unfiltered report audiences (D-5, D-6)
- The fabricated norms viewer (D-7)
- The fabricated version-tag fallbacks (D-8)

### 6.3 Status of the October 2026 remediation plan (spot-checked)

| Fixed and verified | Still open |
|---|---|
| CI runs tests (T0.2) · ui-audit credentials read from env (T1.1; rotation unconfirmed, S-5) · route → role map enforced (T1.2–T1.4) · role-based report audiences (T1.5) · logout revocation (T1.7) · `errorDetail` + lint rule (T2.1–T2.4) · lazy dashboards (T4.3) · `mapWithConcurrency` in ReportList, Cohort and ControlGrid (T4.2) | CSP still report-only (T1.8 enforce step) · anonymous share endpoint (T1.6 / B-3) · pagination (T4.5 / B-8) · fonts and Spline (T4.6) · httpOnly cookie (T4.7 / B-9) · `DimensionPreview` dead button (T5.5 / Q13) · AI Coach still fetches serially (T4.2 not applied there) |

---

## 7. Recommended Action Plan

**P0: before any client pilot**

| # | Action | Fixes | Effort |
|---|---|---|---|
| 1 | Delete `computeComposite`/`interpretComposite` and the hero composite. Lead with dimensions, using backend narrative only. | D-1, D-2, Q-5 | S |
| 2 | Create `src/domain/` (dimensions, domains, use cases, roles, statuses). Make the use-case pickers show only the 2 V1 values, and fix the B-3 label. | D-3, D-10, D-12, A-3, Q-4 | M |
| 3 | Fix the consent template keys, refuse to start without a valid `use_case`, and add a test. | B-1 | S |
| 4 | Add an `apiPath` builder that validates and encodes segments. Move the generate-on-404 into an explicit user action. | S-1, P-14 | M |
| 5 | Hide the Domain 6 panel and PDRI behind a governance flag (default off). Remove the burnout and future coach prompts. Filter coach reports with `allowedAudiencesForRole`. | D-4, D-5, D-6 | S |
| 6 | Confirm the leaked admin credentials were rotated. | S-5 | XS |

**P1: next 2–4 weeks**

| # | Action | Fixes |
|---|---|---|
| 7 | Fix the login `next` validation. Upgrade axios and react-router. Move `shadcn` to devDependencies. | S-4, S-8 |
| 8 | Enforce the CSP and add the missing headers. Self-host or drop the Spline scene. Use TLS on dev. | S-3, S-6, S-7, P-3 |
| 9 | Show `synthesis_weight_version` and remove the invented version fallbacks. Always render the §8.2 disclaimer from the locale. | D-8, §8.2 |
| 10 | Fix the Starfield loop and reduced motion, isolate the Control Grid clock, lazy-load locales and re-enable CSS splitting. | P-1, P-2, P-4, P-5, P-11 |
| 11 | Make the Governance page show live status, fix the B-2 field bug, and remove or label the Norms viewer. | B-2, B-4, D-7 |
| 12 | Resolve the product decisions: Arabic item administration (D-9), assessor self-approval (D-11), approved vs validated for hiring (§5.5), role-fit headline score. | — |

**P2: V1 completion and debt**

| # | Action |
|---|---|
| 13 | Build the missing PRD features: Top 10 view, `DEFERRED` + OM-01…06 omission text, retest flow, candidate data rights and consent revocation, adverse-impact capture, blueprint invalidation notices, HR/Executive audiences, SEV-1/2 failover screens. |
| 14 | Adopt TanStack Query, route all endpoints through `src/api`, merge the two blueprint payload builders, and keep splitting the god components. |
| 15 | Add Vitest coverage reporting with a threshold, a Playwright smoke suite (one flow per role), and `jsx-a11y`. Give assessment items radio/pressed semantics. |
| 16 | Consolidate styling on design tokens, removing hex literals and inline style objects incrementally. |

---

## Appendix: Scope & limitations

- **Static review.** No running app was exercised. S-1 and S-4 are verified from source and library code, not from a live exploit.
- **Backend not reviewed.** Several frontend issues (S-1, S-9, S-15, D-6) are only exploitable if the backend lacks matching checks.
- **PRD extraction.** The PRD was read from a PDF-to-text extraction. Some multi-column tables are garbled, so table cells were interpreted from context. Findings cite section numbers so they can be checked against the original.
- **Score precision.** The percentages are reasoned estimates from a weighted checklist (§5.1). Treat them as ±5 points.
