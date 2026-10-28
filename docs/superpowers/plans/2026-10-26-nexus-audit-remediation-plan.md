# NEXUS Frontend — Audit Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve all 25 audit findings (F-01…F-25) in small, independently testable, revertible changes without altering business logic, API contracts or UI behaviour beyond what each finding requires.

**Architecture:** Fixes are concentrated in a few new pure modules (`routes/routeAccess.js`, `components/layout/navConfig.js`, `lib/errorDetail.js`, `lib/apiBase.js`, `lib/publicHttp.js`, `lib/reportAudience.js`, `lib/mapWithConcurrency.js`, `lib/locale.js`, `api/reports.js`) that existing pages adopt call-site by call-site. New helpers live in their **own modules**, not in `lib/http.js`, because ~40 test files mock `@/lib/http` with a fixed factory (`{ default: { get, post } }`) — a new named export from `http.js` would break them with "No export is defined on the mock".

**Tech Stack:** React 19.2, react-router-dom 7.14, Zustand 5, axios 1.14, i18next 26, Vite 8, Vitest 4 + Testing Library, ESLint 9 flat config, GitHub Actions, Docker/nginx.

**Spec:** `NEXUS Frontend Codebase Audit Report` (previous turn of this session; findings F-01…F-25).

## Global Constraints

- No backend capability is assumed. Tasks that need one are marked **BLOCKED-BY Qn** and must not start until the question in §8 is answered.
- Every user-visible string goes through i18next; any new key is added to **both** `src/i18n/locales/en/*.json` and `src/i18n/locales/ar/*.json` (the existing `i18n/__tests__/coverage.test.js` checks parity).
- Pushing to `main` triggers `cd.yml` (production deploy when `vars.ENABLE_CD == 'true'`). Pushing to `dev` deploys the dev stack. **Never push directly to `main`;** all work goes through PRs.
- No secrets in code, commits, PR text or CI logs. Credentials found are flagged for rotation, never copied.
- Do not change files outside a task's **Files** list. Opportunistic refactors are out of scope.
- Commits end with the attribution line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Unknown or missing role** (`user.role` is `undefined`, `'user'` (legacy value seen in `Sessions.jsx:157`), or a new role) → user keeps candidate-level access, sees `/unauthorized` for staff routes, never a crash or blank screen. Test: T1.3 `canAccess` cases.
2. **Access token already expired when Logout is clicked** (`/auth/logout` returns 401) → local session still cleared, browser lands on `/login`, no refresh loop. Test: T1.7.
3. **Odd FastAPI error bodies** — `detail: [{loc,msg}]`, `detail: {code:'X'}` without `msg`, `detail: null` + `message`, HTML 502 body (string `data`) → `errorDetail` always returns a string or `null`, never an object. Test: T2.1.
4. **Backend unreachable during boot** (`/auth/me` network error or 5xx) → user stays signed in, sees a retry state; once reachable, Retry loads the app. Test: T2.5.
5. **Dev-plan session switch while autosave is pending** → the pending edit is saved to the *original* session; the new session opens empty unless it has its own plan. Test: T2.7.

---

# Part 1 — Executive remediation strategy

**Shape of the work.** 25 findings → 33 tasks in 6 phases. About 70% of the effort is frontend-only and can start immediately. Five tasks are blocked on backend/product answers (F-02, F-03, F-06 full, F-14, parts of F-11) — those questions should be sent **today** so answers arrive before Phase 1 reaches them.

**Phase order (adjusted from the requested 1→5, with reasons):**

| Phase | Content | Why here |
|---|---|---|
| **0 — Baseline & guardrails** (new) | Install, run lint/test/build, record baseline; make CI run tests | The audit could not run any check. Without a green baseline and tests in CI, no later fix can be proven or protected. |
| **1 — Security, authz, privacy** | F-18, F-17 (credential part), F-01, F-02, F-03, F-05, F-06 (interim CSP) | Highest exposure. F-18 rotation is minutes of work and must not wait. |
| **2 — Critical bugs** | F-04, F-07, F-08, F-09, F-10, F-11, F-12 | F-04 is P0 but has **no dependencies** — run it **in parallel** with Phase 1 by a second developer. |
| **3 — CI/CD & deploy reliability** | rest of F-19, F-17 (config part) | Pipeline hardening after the test gate already exists (Phase 0). |
| **4 — Performance, API, state** | F-21, F-13, F-15, F-24, F-25, F-14, F-06 (full) | Behaviour-preserving improvements; two are backend-blocked. |
| **5 — RTL, a11y, maintainability** | F-16, F-23, F-20, F-22 | Broad, low-risk-per-change edits that touch many files; done last to avoid merge conflicts with earlier fixes. |

**Confirmed vs. risk vs. decision (from re-inspection):**

- **Confirmed bugs:** F-04, F-07, F-09, F-10, F-11a/c, F-12, F-13, F-15, F-16, F-19, F-24 — fixable now.
- **Likely bugs (verify first, step 1 of each task):** F-03, F-05, F-08.
- **Risks (no failure observed):** F-06, F-14, F-25.
- **Product decisions required:** F-01 (exact role map), F-02 (which audience each role sees), F-11b (draft persistence), F-22 (DimensionPreview button), F-17/F-25 (Vercel, Supabase, Spline).
- **Tests that currently encode the behaviour being fixed** (must be updated in the same commit, not deleted): `store/authStore.test.js` ("fetchUser clears token when request fails", "logout revokes the session server-side…"), `pages/Assessment/__tests__/CompletionScreen.test.jsx`, `pages/Reports/__tests__/ReportList.candidate.test.jsx`, `pages/Dashboard/__tests__/CandidateDashboard.navigation.test.jsx`.

**New observation found during re-inspection (not one of F-01…F-25; not in scope unless approved):**
- **O-1:** `ReportList.jsx:342` treats `admin|assessor|governance|analytics` as staff; **`manager` falls into `CandidateReports`**, which calls `/sessions/my/sessions`. Managers reach `/reports` from their nav (`AppLayout ROLE_NAV.manager`). Folded into Q1 because the F-02 fix touches the same code.

**Total estimate:** ~24–30 developer-days frontend (one developer ≈ 6–7 weeks; two developers in parallel ≈ 3.5–4.5 weeks), plus backend work for Q3/Q5/Q6/Q7.

---

# Part 2 — Roadmap with time estimates

Assumptions: one mid/senior developer familiar with React; estimates include writing tests and self-review, exclude PR wait time and backend work; "d" = 6 focused hours.

| Phase | Tasks | Effort | Calendar (1 dev) | Parallelisable with |
|---|---|---|---|---|
| 0 | T0.1, T0.2 | 0.5–1.5 d (depends on baseline failures) | Week 1 | — |
| 1 | T1.1–T1.8 | 5–6 d (+ backend for T1.6) | Weeks 1–2 | Phase 2 (T2.1–T2.4) |
| 2 | T2.1–T2.10 | 6–7 d | Weeks 2–3 | Phase 1 |
| 3 | T3.1, T3.2 | 1–1.5 d | Week 3 | Phase 4 |
| 4 | T4.1–T4.7 | 5–7 d (+ backend for T4.5, T4.7) | Weeks 4–5 | Phase 3 |
| 5 | T5.1–T5.5 | 5–6 d | Weeks 5–7 | — (touches many files; serialise) |

**Suggested two-developer split:** Dev A: Phase 0 → Phase 1 → Phase 3 → Phase 5. Dev B (after T0.1): T2.1–T2.4 → T2.5–T2.10 → Phase 4.

---

# Part 3 — Detailed task breakdown

Each task lists: **Finding · Priority · Root cause & evidence · Files · Interfaces · Steps · Depends on · Effort · Acceptance criteria · Tests · Regression risk**.

## Phase 0 — Baseline & guardrails

### Task T0.1: Establish a verified baseline

- **Finding:** prerequisite for all; F-19 evidence.
- **Priority:** P0.
- **Root cause:** `node_modules` absent during audit; lint/test/build never run; CI (`.github/workflows/ci.yml`) runs only `npm run lint` and `npm run build`.
- **Files:** none modified. Output: `baseline.md` in the PR description of T0.2 (not committed).
- **Steps:**
  - [ ] Create branch `chore/baseline-ci-tests` from `origin/main`.
  - [ ] Run `npm ci` (Node 24, matching `ci.yml`). Expected: exit 0.
  - [ ] Run `npm run lint` → record error/warning counts per rule.
  - [ ] Run `npm test` → record pass/fail per file. Expected unknown; capture full failing test names.
  - [ ] Run `npm run build` → record exit code and `dist/assets` sizes (`ls -la dist/assets | sort -k5 -n`). Keep this listing: it is the "before" for F-15/F-25.
  - [ ] Run `npm audit --omit=dev` → record counts by severity (no `--fix`).
- **Depends on:** nothing.
- **Effort:** 2 h if green; +0.5–1 d if pre-existing test failures must be triaged.
- **Acceptance:** baseline numbers recorded; every pre-existing failure is either fixed in T0.2 or listed with an owner and `it.skip` reason linked to an issue.
- **Regression risk:** none (read-only).

### Task T0.2: Run tests in CI (F-19 part a)

- **Finding:** F-19. **Priority:** P0 (enabler).
- **Root cause:** `ci.yml` steps are `npm ci`, `npm run lint --if-present`, `npm run build` — no `npm test`.
- **Files:** Modify `.github/workflows/ci.yml` (job `build`, add a step after lint).
- **Steps:**
  - [ ] Add step `- run: npm test` between lint and build (name: "Unit tests").
  - [ ] If T0.1 found failures, fix only genuinely broken tests, or mark `it.skip` with `// TODO(issue #N)`; do not change production code here.
  - [ ] Push branch, open PR to `main`; confirm the CI job runs the new step and passes.
  - [ ] Commit: `ci: run vitest in the CI workflow`.
- **Depends on:** T0.1.
- **Effort:** 1 h (+ triage from T0.1).
- **Acceptance:** PR checks show "Unit tests" passing; a deliberately failing test on a scratch branch makes CI fail (verify once, then delete the scratch branch).
- **Regression risk:** CI becomes stricter; flaky tests block merges → mitigate by fixing or skipping with tracked issues.

---

## Phase 1 — Security, authorization, data privacy

### Task T1.1: Remove committed admin credentials and schedule rotation (F-18, F-17 credential part)

- **Finding:** F-18 (and the rotation note in commit `9e6fc7a` under F-17). **Priority:** P0.
- **Root cause & evidence:** `tests/ui-audit.mjs:29` defines a plaintext admin email/password constant. Commit `9e6fc7a` states a database password was previously committed in the backend repo and "credentials should be rotated".
- **Files:** Modify `tests/ui-audit.mjs:26-29`.
- **Steps:**
  - [ ] **Ops (no code, do first):** open a private ticket asking the backend owner to (a) check whether that admin account exists on dev/prod and rotate its password, (b) confirm the database password from `9e6fc7a` was rotated. Do not paste the values into the ticket; reference the file and line.
  - [ ] Replace the `BASE`, `CHROME`, `SHOTS_DIR`, `ADMIN` constants with `process.env.NEXUS_AUDIT_BASE_URL ?? 'http://127.0.0.1:5173'`, `process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable'`, `process.env.NEXUS_AUDIT_SHOTS ?? path.join(os.tmpdir(), 'nexus_ui_audit')`, and `{ email: process.env.NEXUS_AUDIT_EMAIL, password: process.env.NEXUS_AUDIT_PASSWORD }`.
  - [ ] At startup: if either credential env var is missing, print `Set NEXUS_AUDIT_EMAIL and NEXUS_AUDIT_PASSWORD` and `process.exit(2)`.
  - [ ] Update the header comment's "Run:" line to show the env vars (names only).
  - [ ] Commit: `chore(tests): read ui-audit credentials from env`.
- **Depends on:** nothing. Git history still contains the old value — **rotation is the remediation**; history rewrite is optional and requires org-wide coordination (Q10).
- **Effort:** 1 h + ops time.
- **Acceptance:** `grep -rn "password:" tests/` shows only env reads; running the script without env vars exits with code 2; ticket confirms rotation.
- **Tests:** manual: `node tests/ui-audit.mjs` without env → exit 2.
- **Regression risk:** anyone running the script must now set env vars (document in README in T5.5).

### Task T1.2: Extract navigation config into its own module (F-01 prep)

- **Finding:** F-01. **Priority:** P0.
- **Root cause:** nav config (`ADMIN_NAV`, `ADMIN_BOTTOM`, `ROLE_NAV`) lives inside `AppLayout.jsx:19-120`; a `.jsx` file exporting non-components trips `react-refresh/only-export-components`, so it cannot be imported by tests as-is.
- **Files:** Create `src/components/layout/navConfig.js`; Modify `src/components/layout/AppLayout.jsx` (delete lines 19-120 block, add import).
- **Interfaces — Produces:** `export const ADMIN_NAV`, `export const ADMIN_BOTTOM`, `export const ROLE_NAV` — moved **verbatim** (same shape: `{ type?, labelKey, path?, code?, muted?, children? }`).
- **Steps:**
  - [ ] Move the three constants unchanged; `import { ADMIN_NAV, ADMIN_BOTTOM, ROLE_NAV } from './navConfig';` in AppLayout.
  - [ ] Run `npx vitest run src/components/layout` → existing `AppLayout.test.jsx` passes unchanged.
  - [ ] Commit: `refactor(layout): move nav config to navConfig.js`.
- **Depends on:** T0.2. **Effort:** 0.5 h.
- **Acceptance:** zero behaviour change; AppLayout tests green; lint clean.
- **Regression risk:** very low (pure move).

### Task T1.3: Route-to-role access map (F-01)

- **Finding:** F-01. **Priority:** P0. **Q2 answered 2026-10-27 (Part 8a)** — the map below includes those answers; only `/onboarding` (Q17) is still open.
- **Root cause & evidence:** `src/routes/AppRoutes.jsx` wraps the layout group in `<ProtectedRoute>` with no `allowedRoles`; only `/candidates` (line ~121) is role-restricted. Role filtering exists only in sidebar config.
- **Files:** Create `src/routes/routeAccess.js`; Create `src/routes/__tests__/routeAccess.test.js`.
- **Interfaces — Produces:**
  - `export const STAFF = ['admin','assessor','manager','governance','analytics']`
  - `export const ROUTE_ROLES` — object keyed by the **exact** `path` strings used in `AppRoutes.jsx`; value `string[]` (allowed roles) or `null` (any authenticated user).
  - `export function canAccess(role: string | undefined, path: string): boolean` — `null` entry → `true`; unknown path → `false`; `role` undefined → treated as `'candidate'`.
- **Proposed map (derived from `navConfig` + in-page links found by grep; to be confirmed via Q2):**

| Allowed | Paths |
|---|---|
| any authenticated (`null`) | `/dashboard`, `/profile`, `/settings`, `/notifications`, `/help`, `/assessment/:sessionId`, `/reviewer/blueprints/:id` |
| everyone except `analytics` (Q1a: analytics gets stats only) | `/reports`, `/reports/:sessionId/:audience` |
| `candidate`, `admin` | `/assessments` |
| `candidate`, `assessor`, `admin` (Q2a) | `/coach` |
| `admin`, `assessor` | `/admin/agent-intake`, `/admin/sessions`, `/admin/sessions/:sessionId`, `/admin/session-forms/:id`, `/candidates`, `/compare`, `/interview-guide`, `/interview-guide/:sessionId`, `/dev-plan`, `/dev-plan/:sessionId`, `/cohort` |
| `admin`, `manager` (Q2a) | `/share`, `/share/:sessionId` |
| `admin`, `assessor`, `manager`, `governance` | `/admin/blueprints`, `/admin/blueprints/:id`, `/admin/blueprints/:id/history`, `/admin/blueprints/:id/advanced` |
| `admin`, `governance` | `/admin/governance`, `/norms` (Q2a: hidden from other roles until the Phase 2 backend exists) |
| `admin`, `governance`, `manager` (Q2a: manager read-only) | `/role-fit/:sessionId/:blueprintId` |
| `admin`, `analytics` | `/admin/analytics` |
| `admin` only | `/admin/item-banks`, `/admin/item-explorer`, `/admin/forms`, `/admin/assessments`, `/admin/assessment-agent`, `/admin/scoring`, `/admin/qc`, `/admin/context-form`, `/admin/domain6`, `/admin/role-fit`, `/admin/users`, `/admin/control-grid`, `/admin/audit` (→ add `governance` only after B-2 ships), `/onboarding` (Q17 open) |

  **Check before implementing:** if any role's sidebar (`ROLE_NAV`) links to a path this map now denies (e.g. `/reports` for analytics, `/share` for assessor), remove that nav entry in the same commit. The consistency test will flag it.

- **Steps:**
  - [ ] Write failing tests in `routeAccess.test.js`:
    - `canAccess('candidate','/admin/users') === false`; `canAccess('admin','/admin/users') === true`
    - `canAccess(undefined,'/dashboard') === true`; `canAccess(undefined,'/admin/sessions') === false`; `canAccess('user','/admin/sessions') === false`
    - `canAccess('assessor','/admin/blueprints/:id') === true`; `canAccess('manager','/admin/blueprints') === true`; `canAccess('manager','/admin/sessions') === false`
    - `canAccess('admin','/no/such/route') === false`
    - **consistency:** for each `[role, items]` of `ROLE_NAV` (flattening group `children`), every `path` satisfies `canAccess(role, path)`; every path in `ADMIN_NAV` (flattened) and `ADMIN_BOTTOM` satisfies `canAccess('admin', path)`.
    - **completeness:** a hard-coded list of every `path=` in `AppRoutes.jsx` (copy the list; excluding `/login`, `/unauthorized`, `/shared/:token`, `/`, `*`) — each is a key of `ROUTE_ROLES`.
  - [ ] Run `npx vitest run src/routes` → FAIL (module missing).
  - [ ] Implement `routeAccess.js`.
  - [ ] Run → PASS.
  - [ ] Commit: `feat(routes): add route-to-role access map`.
- **Depends on:** T1.2. **Effort:** 3 h.
- **Acceptance:** tests pass; map reviewed and approved by product (Q2) in the PR.
- **Regression risk:** a legitimate role locked out of a page. Mitigated by the consistency test (nav ⊆ map) and product sign-off.

### Task T1.4: Enforce the access map in the router (F-01)

- **Finding:** F-01. **Priority:** P0.
- **Files:** Modify `src/routes/AppRoutes.jsx` (every protected `<Route>`); Create `src/routes/__tests__/AppRoutes.guard.test.jsx`.
- **Interfaces — Consumes:** `ROUTE_ROLES` from T1.3; existing `ProtectedRoute({ children, allowedRoles })`.
- **Steps:**
  - [ ] Write failing integration test: mock `@/hooks/useAuth` (`{ isAuthenticated: true, user: { role: 'candidate' } }`), `vi.mock('@/components/layout/AppLayout', …)` to a component rendering `<Outlet/>`, mock `@/pages/Unauthorized/Unauthorized` to `<div>FORBIDDEN</div>` and `@/pages/Admin/UserManagement/UserManagement` to `<div>USERS</div>`; `window.history.pushState({}, '', '/admin/users')`; render `<AppRoutes/>`; `expect(await screen.findByText('FORBIDDEN'))`. Second case: role `admin` → `findByText('USERS')`.
  - [ ] Run → FAIL (candidate sees USERS).
  - [ ] Add local helper in `AppRoutes.jsx`: `const guard = (path, element) => ROUTE_ROLES[path] ? <ProtectedRoute allowedRoles={ROUTE_ROLES[path]}>{element}</ProtectedRoute> : element;` and use `element={guard('/admin/users', <UserManagement />)}` for every route inside the layout group, plus `/assessment/:sessionId` and `/reviewer/blueprints/:id` (whose outer `ProtectedRoute` stays). Replace the existing hand-written `/candidates` wrapper with `guard('/candidates', …)`.
  - [ ] Run → PASS; run full `npm test`.
  - [ ] Manual: `npm run dev`, log in as each available role, click every sidebar entry — none lands on `/unauthorized`; type `/admin/users` as a non-admin → `/unauthorized`.
  - [ ] Commit: `feat(routes): enforce role access on protected routes`.
- **Depends on:** T1.3. **Effort:** 4 h.
- **Acceptance:** candidate/manager/governance/analytics get `/unauthorized` for admin-only URLs; all nav links still work for each role; backend team confirms server-side role checks exist for the same endpoints (Q2b) — the frontend guard is UX/defence-in-depth, not the security boundary.
- **Regression risk:** deep links shared between roles (e.g. a manager bookmark to `/admin/sessions`) now blocked → intended; communicate in release notes.

### Task T1.5: Role-based report audience (F-02, also O-1)

- **Finding:** F-02. **Priority:** P0. **Q1 answered 2026-10-27 (Part 8a).** Merge still waits on Q14 (are assessor / hiring_manager reports generated?).
- **Root cause & evidence:** candidate-facing code hard-codes the `admin` audience: `CompletionScreen.jsx:25` (`audience_type === 'admin'`) and `:100` (`navigate(/reports/${sessionId}/admin)`), `CandidateDashboard.jsx:189`, `ReportList.jsx:85,142` (`CandidateReports`), `NotificationBell.jsx:153` (all roles). `ReportViewer.jsx:1069` derives `isAdmin` from the URL param, and `TopBar` offers the audience switcher when `audience === 'admin'`. `api/sessionReport.js` documents that only admin/assessor audiences carry raw scores. Tests assert the current behaviour, so it was deliberate — hence the product question.
- **Files:** Create `src/lib/reportAudience.js` + `src/lib/__tests__/reportAudience.test.js`; Modify `CompletionScreen.jsx`, `CandidateDashboard.jsx`, `ReportList.jsx` (`CandidateReports`, `openReport`, `ReportList` role check for O-1), `NotificationBell.jsx`, `NotificationsCenter.jsx:136`, `ManagerDashboard.jsx:159`, `ReportViewer.jsx` (`TopBar` audiences, guard), and the four tests listed in Part 1.
- **Interfaces — Produces:**
  - `defaultAudienceForRole(role: string|undefined): 'admin'|'candidate'|'assessor'|'hiring_manager'|null`
  - `allowedAudiencesForRole(role): string[]`
  - Values (from Q1a): admin → `['admin','candidate','assessor','hiring_manager']` (default `admin`); governance → `['admin']`; assessor → `['assessor']` (update `ReportList.assessor.test.jsx`, which currently expects `admin`); manager → `['hiring_manager']`; analytics → `[]` (default `null`; `ReportViewer` sends them to `/unauthorized`); candidate / unknown → `['candidate']`.
- **Steps:**
  - [ ] Write failing unit tests for both functions with the values above (including `undefined` → `candidate`).
  - [ ] Implement `reportAudience.js`; tests pass.
  - [ ] Update the four existing tests to the approved policy first (e.g. `CompletionScreen.test.jsx`: data `[{id:'rC',audience_type:'candidate'}]`, expect `navigate('/reports/s1/candidate')`); run → FAIL.
  - [ ] `CompletionScreen`: take `useAuth().user.role`; poll for `audience_type === defaultAudienceForRole(role)`; navigate to `/reports/${sessionId}/${audience}`.
  - [ ] `CandidateDashboard`, `CandidateReports`, `NotificationBell`, `NotificationsCenter`, `ManagerDashboard`: replace literal `/admin` with `defaultAudienceForRole(user?.role)`; `CandidateReports` filters `r.audience_type === defaultAudienceForRole(role)`.
  - [ ] `ReportList` default export: route `manager` per Q1 (O-1).
  - [ ] `ReportViewer`: if `audience` ∉ `allowedAudiencesForRole(user?.role)` render `<Navigate to={/reports/${sessionId}/${defaultAudienceForRole(role)}} replace />` before fetching; `TopBar` shows the switcher only when `allowed.length > 1`, listing only allowed ids.
  - [ ] Run `npm test` → PASS.
  - [ ] Manual: as candidate, finish an assessment → report opens at `/candidate`; type `/reports/<id>/admin` → redirected to `/candidate`; Network tab shows no `/audience/admin` request.
  - [ ] Commit: `fix(reports): pick report audience from the user's role`.
- **Depends on:** Q1 answer; T1.4 (same release, so URL tampering is closed on both layers). Backend must also enforce audience per role (Q1b).
- **Effort:** 1 d.
- **Acceptance:** no candidate-reachable code path requests `audience/admin`; candidate never sees raw scores, governance or facet sections; admin switcher unchanged.
- **Regression risk:** candidates see "report processing" forever if the backend does not auto-generate candidate-audience reports (Q1c) → verify on dev before merge.

### Task T1.6: Public shared-report viewer (F-03)

- **Finding:** F-03. **Priority:** P0. **Q3 answered 2026-10-27:** use Option B (`/shares/resolve/{token}/report`, PDF via `/shares/resolve/{token}/pdf`). Report display is **blocked on backend item B-3**. **Interim step (can ship now):** call resolve through `publicApi`; on success show "This shared report link is valid but viewing is not available yet" instead of calling the non-existent `/reports/{session_id}/{audience}` and redirecting to `/login`. On 404, show the invalid-link card; on 410, show the expired card. The "Verify first" step below is already answered by Q3 and can be skipped.
- **Root cause & evidence:** `ShareReport.jsx` `SharedReportViewer` (≈line 251) resolves the token, then calls `api.get(/reports/${session_id}/${audience})` — a path used nowhere else (reports elsewhere use `/reports/session/{id}/audience/{aud}`), through the authenticated client, without the token. For an anonymous visitor a 401 triggers `lib/http.js`'s redirect to `/login`.
- **Files:** Create `src/lib/apiBase.js`, `src/lib/publicHttp.js`; Modify `src/lib/http.js:4-5` (import base URL from `apiBase.js`), `src/pages/Share/ShareReport.jsx` (`SharedReportViewer`); Create `src/pages/Share/__tests__/SharedReportViewer.test.jsx`.
- **Interfaces — Produces:** `apiBase.js`: `export const API_BASE_URL`, `export const API_ROOT_URL` (logic moved verbatim from `http.js`; `http.js` re-exports `API_ROOT_URL` so `Dashboard.jsx` imports keep working). `publicHttp.js`: `export const publicApi = axios.create({ baseURL: API_BASE_URL })` with **no** interceptors.
- **Steps:**
  - [ ] **Verify first (dev stack only, never prod):** create a share as admin; in a private window open `/shared/<token>`; record the status and path of the second request. Attach the result to Q3.
  - [ ] Write failing tests (mock `@/lib/publicHttp`): (1) resolve → report payload rendered (mock `CinematicAdminReport` to `<div>REPORT</div>`); (2) resolve 410 → expired card; (3) report call 401 → error card shown and `window.location.href` **not** changed to `/login`.
  - [ ] Implement per the Q3 contract — Option A: resolve returns `report` → render it, no second call. Option B: `publicApi.get(/shares/resolve/${token}/report)`. Use `publicApi` for both calls. Render the error with `errorDetail(e) || t('share.viewer.errorFallback')` (T2.1).
  - [ ] Run → PASS; manual private-window check on dev.
  - [ ] Commit: `fix(share): load shared reports anonymously via token endpoint`.
- **Depends on:** Q3 + backend endpoint; T2.1 for `errorDetail`.
- **Effort:** 1 d FE (backend separate).
- **Acceptance:** an anonymous browser opens a valid link and sees the report; expired → expired card; revoked/invalid → error card; no redirect to `/login`.
- **Regression risk:** `http.js` base-URL move → covered by existing `lib/http.test.js` (3 base-URL cases), which must stay green.

### Task T1.7: Make logout actually revoke server-side (F-05)

- **Finding:** F-05. **Priority:** P1.
- **Root cause & evidence:** `authStore.logout` calls `api.post('/auth/logout')` then synchronously removes `nexus_token`. Axios request interceptors run in a later microtask (not `synchronous: true`), so the interceptor in `http.js` most likely reads an already-removed token; `window.location.href = '/login'` then navigates mid-request.
- **Files:** Modify `src/store/authStore.js` (`logout`); Modify `src/store/authStore.test.js` (the two logout tests).
- **Steps:**
  - [ ] **Verify first:** dev server, DevTools → Network → Logout → check the `/auth/logout` request headers. Record whether `Authorization` is absent.
  - [ ] Update the test "logout revokes the session server-side…" to `await useAuthStore.getState().logout()` and assert `api.post` called with `('/auth/logout', null, { headers: { Authorization: 'Bearer tok' } })`; add a test: `api.post` rejects with `{ response: { status: 401 } }` → tokens still cleared and `window.location.href === '/login'` (Review Focus #2); add a test: `api.post` never resolves → logout still completes after the 2000 ms timeout (fake timers).
  - [ ] Run → FAIL.
  - [ ] Implement `logout: async () => {…}`: read the token first; if present, `await Promise.race([api.post('/auth/logout', null, { headers: { Authorization: Bearer <token> } }), timeout(2000)])` inside try/catch; then clear storage, `set({ user: null, token: null })`, redirect. The `onClick={logout}` call site at `AppLayout.jsx:1100` needs no change (the event argument is ignored).
  - [ ] Run → PASS; repeat the Network check: header present, 2xx.
  - [ ] Commit: `fix(auth): send the access token with the logout revoke call`.
- **Depends on:** none. **Effort:** 3 h.
- **Acceptance:** `/auth/logout` carries `Authorization`; afterwards `POST /auth/refresh` with the old refresh token is rejected (verify on dev with curl, Q4 confirms the expected status).
- **Regression risk:** logout is up to 2 s slower when the backend is slow → acceptable; button can show a pending state later.

### Task T1.8: Interim Content-Security-Policy in Report-Only mode (F-06 part a)

- **Finding:** F-06. **Priority:** P2.
- **Root cause:** access and refresh tokens are in `localStorage` (`authStore.js`, `http.js`), so any XSS could read them. A full fix needs backend cookies (T4.7). CSP reduces XSS impact now.
- **Files:** Modify `docker-nginx.conf` (`location /` and `location = /index.html`).
- **Steps:**
  - [ ] Inventory the origins the app needs: self; the API origin (same-origin in Docker); `https://prod.spline.design` (Login scene, `Login.jsx:10`), plus any origin the Spline runtime fetches (check the Network tab on `/login`); `data:`/`blob:` for PDF blobs and fonts.
  - [ ] Add `add_header Content-Security-Policy-Report-Only "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://prod.spline.design <others>; frame-ancestors 'none'; object-src 'none'; base-uri 'self'" always;`. `'unsafe-inline'` is needed for styles because of the 499 inline `style={{}}` objects and `<style>` blocks.
  - [ ] Deploy to dev; browse every page as admin + candidate; collect console CSP reports; adjust.
  - [ ] Commit: `chore(nginx): add CSP in report-only mode`. A follow-up PR after ≥1 week clean switches to the enforcing header.
- **Depends on:** none (needs dev deploy). **Effort:** 1 d spread over a week.
- **Acceptance:** zero CSP reports during a full manual pass on dev; enforcing header merged afterwards.
- **Regression risk:** enforcing too early blocks Spline or the API → Report-Only first.

---

## Phase 2 — Critical bugs (start T2.1–T2.4 in parallel with Phase 1)

### Task T2.1: `errorDetail` helper (F-04)

- **Finding:** F-04. **Priority:** P0.
- **Root cause & evidence:** 77 occurrences across 35 files of `err.response?.data?.detail || …` (largest: `Sessions.jsx` 6, `AssessmentAgent.jsx` 6, `AssessmentShell.jsx` 5, `ScoringDashboard.jsx` 5, `BlueprintList.jsx` 5). FastAPI 422 puts an array of objects in `detail`; rendering it throws "Objects are not valid as a React child", and the only `ErrorBoundary` sits above `AppLayout` (`AppRoutes.jsx`), blanking the whole app. `translateError` (`http.js`) flattens arrays but is used in only 4 page files; `authStore.formatAuthError` duplicates the logic.
- **Files:** Create `src/lib/errorDetail.js`, `src/lib/__tests__/errorDetail.test.js`; Modify `src/lib/http.js` (`translateError` uses it), `src/store/authStore.js` (`formatAuthError` uses it).
- **Interfaces — Produces:** `export function errorDetail(err: unknown): string | null` — reads `err?.response?.data?.detail ?? err?.response?.data?.message`; string → trimmed string or `null` if empty; array → items mapped (`string` as-is, else `.msg`, else `JSON.stringify`) and joined with `'; '`; object → `.msg ?? JSON.stringify(obj)`; anything else → `null`. **No i18n, no axios imports** (pure; never mocked).
- **Steps:**
  - [ ] Failing tests (Review Focus #3): `detail:'Bad'` → `'Bad'`; `detail:[{msg:'a'},{msg:'b'}]` → `'a; b'`; `detail:['x', {loc:[1]}]` → `'x; {"loc":[1]}'`; `detail:{code:'X'}` → `'{"code":"X"}'`; `detail:{msg:'m'}` → `'m'`; `detail:null, message:'M'` → `'M'`; `data:'<html>502</html>'` → `null`; `undefined` → `null`; `detail:'  '` → `null`.
  - [ ] Implement; tests pass.
  - [ ] Refactor `translateError` and `formatAuthError` to call `errorDetail` while keeping their outputs; `lib/http.test.js` and `authStore.test.js` stay green.
  - [ ] Commit: `feat(errors): add errorDetail helper and reuse it in http/auth`.
- **Depends on:** T0.2. **Effort:** 2 h.
- **Acceptance:** tests above pass; existing auth/http tests unchanged and green.
- **Regression risk:** low; behaviour of `translateError` pinned by existing tests.

### Task T2.2: Adopt `errorDetail` — candidate-facing and shared pages (F-04)

- **Finding:** F-04. **Priority:** P0.
- **Files (19):** `pages/Assessment/AssessmentShell.jsx`, `pages/Dashboard/CandidateDashboard.jsx`, `pages/Reports/{ReportList,ReportViewer,RoleFitSection}.jsx`, `pages/Reports/admin/CinematicAdminReport.jsx`, `pages/Share/ShareReport.jsx`, `pages/Profile/Profile.jsx`, `pages/Onboarding/OnboardingWizard.jsx`, `pages/Coach/AICoach.jsx`, `pages/DevPlan/DevelopmentPlan.jsx`, `pages/InterviewGuide/InterviewGuide.jsx`, `pages/Compare/CompareCandidates.jsx`, `pages/Cohort/CohortAnalytics.jsx`, `pages/ControlGrid/ControlGrid.jsx`, `pages/Reviewer/BlueprintEndorsement/BlueprintEndorsement.jsx`, `pages/Candidates/CreateCandidate.jsx`, `pages/Analytics/AnalyticsDashboard.jsx`, `pages/Admin/AgentIntake/RoleTemplatePicker.jsx`.
- **Rule (mechanical, preserves fallbacks):** replace the expression `X.response?.data?.detail` (and `X?.response?.data?.detail`) with `errorDetail(X)`; leave the rest of the `||` chain untouched. Add `import { errorDetail } from '@/lib/errorDetail';`. `ReportViewer.jsx:1164`'s hard-coded `'Failed to load report.'` becomes `t('viewer.error.fallback')` (new key, en + ar).
- **Steps:**
  - [ ] Add a regression test `pages/Assessment/__tests__/AssessmentShell.error.test.jsx`: mock `api.get` to reject with `{ response: { status: 422, data: { detail: [{ msg: 'field required' }] } } }` → `findByText('field required')`, no throw.
  - [ ] Run → FAIL (React child error).
  - [ ] Apply the rule to the 19 files.
  - [ ] Run `npm test` + `npm run lint` → PASS.
  - [ ] Commit: `fix(errors): render API error details safely on user-facing pages`.
- **Depends on:** T2.1. **Effort:** 4 h.
- **Acceptance:** `grep -rnE "response\??\.data\??\.detail" src/pages/{Assessment,Dashboard,Reports,Share,Profile,Onboarding,Coach,DevPlan,InterviewGuide,Compare,Cohort,ControlGrid,Reviewer,Candidates,Analytics}` returns nothing; new test passes.
- **Regression risk:** tests that assert an exact error string from a string `detail` still pass (output identical for strings). Merge-conflict risk with T1.5/T1.6/T2.9/T2.10 (same files) → merge T2.2 first, then rebase those.

### Task T2.3: Adopt `errorDetail` — admin pages (F-04)

- **Files (16):** `pages/Admin/{Sessions/Sessions,Sessions/SessionDetail,AssessmentAgent/AssessmentAgent,ScoringDashboard/ScoringDashboard,BlueprintList/BlueprintList,BlueprintEditor/QuickBlueprintEdit,BlueprintEditor/BlueprintEditor,UserManagement/UserManagement,RoleFitCompute/RoleFitCompute,QCDashboard/QCDashboard,ItemBankUpload/ItemBankUpload,FormBuilder/FormBuilder,DomainSixCompute/DomainSixCompute,ContextForm/ContextForm,BlueprintHistory/BlueprintHistory,AuditTrail/AuditTrail}.jsx`.
- **Steps:** same rule as T2.2. Special case `BlueprintList.jsx:173` (`err.response?.data?.detail || translateError(err) || fallback`) → `translateError(err) || fallback`. Add one regression test in `pages/Admin/Sessions/__tests__/` (422 array → message rendered). Commit: `fix(errors): render API error details safely on admin pages`.
- **Depends on:** T2.1. **Effort:** 3 h.
- **Acceptance:** `grep -rnE "response\??\.data\??\.detail" src --include=*.jsx | grep -v __tests__` returns nothing.
- **Regression risk:** as T2.2. Existing tests that mock `@/lib/http` are unaffected (helper is a separate module).

### Task T2.4: Lint rule preventing reintroduction (F-04)

- **Files:** Modify `eslint.config.js`.
- **Steps:**
  - [ ] Add to the main `rules`: `'no-restricted-syntax': ['error', { selector: "MemberExpression[property.name='detail'][object.property.name='data'][object.object.property.name='response']", message: 'Use errorDetail(err) from @/lib/errorDetail' }]`, with an override block disabling it for `src/lib/errorDetail.js` and `**/*.test.{js,jsx}`.
  - [ ] Verify: temporarily add `e.response.data.detail` to any page → `npm run lint` errors; revert.
  - [ ] Commit: `chore(lint): forbid raw response.data.detail access`.
- **Depends on:** T2.2, T2.3. **Effort:** 1 h.
- **Acceptance:** lint clean on the repo; the probe triggers the rule.

### Task T2.5: Don't sign the user out on transient errors (F-07)

- **Finding:** F-07. **Priority:** P1.
- **Root cause & evidence:** `authStore.fetchUser`'s `catch` clears both tokens on any error; `ProtectedRoute` then redirects to `/login`. A refresh-able 401 is already handled by the `http.js` interceptor, so only a final 401/403 should end the session.
- **Files:** Modify `src/store/authStore.js` (`fetchUser`, new state `userLoadError`), `src/hooks/useAuth.js` (expose `userLoadError`, `fetchUser`), `src/components/layout/ProtectedRoute.jsx` (retry state), `src/store/authStore.test.js`, `src/components/layout/ProtectedRoute.test.jsx`; i18n key `common:auth.loadUserFailed` and `common:auth.retry` (en + ar).
- **Interfaces — Produces:** store field `userLoadError: string | null`; `useAuth()` additionally returns `userLoadError` and `fetchUser`.
- **Steps:**
  - [ ] Update the existing test "fetchUser clears token when request fails" to reject with `{ response: { status: 401 } }` (still clears). Add: rejects with `{ request: {}, message: 'Network Error' }` → token **kept**, `userLoadError` set; rejects with `{ response: { status: 500 } }` → token kept. ProtectedRoute test: `{ isAuthenticated: true, user: null, userLoadError: 'x', fetchUser }` → retry button; click → `fetchUser` called (Review Focus #4).
  - [ ] Run → FAIL.
  - [ ] Implement (per Q4.2): clear tokens when `status === 401`, or when `status === 403` and the error code is `ACCOUNT_DEACTIVATED` (code location: Q15); otherwise `set({ userLoadError: translateError(err) })`; `fetchUser` sets `userLoadError: null` at start. `ProtectedRoute`: when `!user && userLoadError`, render message + Retry button instead of the spinner.
  - [ ] Run → PASS. Manual: log in, stop the backend, reload → retry screen; start the backend, Retry → app loads.
  - [ ] Commit: `fix(auth): keep the session when /auth/me fails transiently`.
- **Depends on:** T2.1 (uses `translateError` path). **Effort:** 4 h.
- **Acceptance:** as in the manual check; 401/403 still sign out.
- **Regression risk:** Q4.2 confirms 404 is never used and a deleted account returns 401, so no retry loop. Until backend item B-4 ships, deactivated users still get 200 and stay signed in. That is a backend gap, not caused by this change.

### Task T2.6: Respect the server language preference (F-08)

- **Finding:** F-08. **Priority:** P1.
- **Root cause & evidence:** `i18n/index.js` sets `detection.caches: ["localStorage"]` with `lookupLocalStorage: "lang"`, so the detector writes `lang` during init; `i18n/hydrate.js` treats a set `lang` as an explicit user choice and PATCHes it to the server. The unit tests (`hydrate.test.js`) clear storage first and miss this.
- **Files:** Modify `src/i18n/hydrate.js`, `src/components/common/LanguageSwitcher.jsx:11-16`, `src/i18n/__tests__/hydrate.test.js`, `src/components/common/LanguageSwitcher.test.jsx`.
- **Interfaces — Produces:** new localStorage key `nexus_lang_choice` ('en'|'ar'), written **only** by `LanguageSwitcher`. `lang` stays as the detector cache (unchanged, so first paint is unchanged).
- **Steps:**
  - [ ] **Verify first:** clear site data, set user's server preference to `ar`, English browser, log in → observe UI stays English and a `PATCH /auth/me/language {language:'en'}` fires.
  - [ ] Update tests: "adopts server preference when no explicit choice" — set `localStorage.lang='en'` (simulating the detector) and no `nexus_lang_choice` → `changeLanguage('ar')` called, no PATCH; "syncs explicit choice to server" — `nexus_lang_choice='ar'`, server `en` → PATCH `ar`; LanguageSwitcher test asserts `nexus_lang_choice` is written.
  - [ ] Run → FAIL.
  - [ ] Implement: `hydrate` reads `nexus_lang_choice` instead of `lang`; when adopting the server value also set `lang`. `LanguageSwitcher.setLang` additionally writes `nexus_lang_choice`.
  - [ ] Run → PASS; repeat the manual check → UI switches to Arabic, no PATCH.
  - [ ] Commit: `fix(i18n): adopt server language unless the user chose one explicitly`.
- **Depends on:** none. **Effort:** 3 h.
- **Acceptance:** new device adopts server preference; explicit switch still syncs to server and survives reload.
- **Regression risk:** existing users get the server preference once on next login (their earlier explicit choices were already synced to the server by `LanguageSwitcher`, so no visible change is expected).

### Task T2.7: Development plan state isolation (F-09)

- **Finding:** F-09. **Priority:** P1.
- **Root cause & evidence:** `DevelopmentPlan.jsx:85-125` — the load effect never resets `plan`, `report`, `error`, `planId`, `horizon` when `sessionId` changes; requests are not cancelled; `scheduleSave`'s timer (held in state `saveTimer`) is never cleared on unmount. Navigating `/dev-plan/A` → back → `/dev-plan/B` (B without a plan) shows A's entries and the next edit autosaves them into B.
- **Files:** Modify `src/routes/AppRoutes.jsx` (the two `/dev-plan` routes), `src/pages/DevPlan/DevelopmentPlan.jsx` (timer → ref, unmount flush); Create `src/pages/DevPlan/__tests__/DevelopmentPlan.session.test.jsx`.
- **Interfaces — Produces:** `DevelopmentPlanRoute` (local in `AppRoutes.jsx`): reads `useParams().sessionId` and renders `<DevelopmentPlan key={sessionId ?? 'picker'} />`.
- **Steps:**
  - [ ] Failing test (Review Focus #5): render at `/dev-plan/A` with `/dev-plans/mine/A` returning entries; edit; navigate to `/dev-plan/B` within 800 ms (B returns 404) → (a) `api.post('/dev-plans', expect.objectContaining({ session_id: 'A' }))` called once, (b) no element from A's entries visible.
  - [ ] Run → FAIL.
  - [ ] Implement: key-by-session route wrapper; replace `saveTimer` state with `useRef`; on unmount, if a save is pending, clear the timer and fire the pending POST immediately (fire-and-forget, no `setState`); add a `cancelled` flag to the load effect.
  - [ ] Run → PASS; manual check of the scenario.
  - [ ] Commit: `fix(dev-plan): isolate state per session and flush pending autosave`.
- **Depends on:** T1.4 (same `AppRoutes.jsx` lines; do after). **Effort:** 4 h.
- **Acceptance:** test passes; the "saved" indicator still works.
- **Regression risk:** remount on session change re-fetches the picker list when returning to `/dev-plan` — acceptable.

### Task T2.8: Clean up completion-screen polling (F-10)

- **Finding:** F-10. **Priority:** P1.
- **Root cause & evidence:** `CompletionScreen.jsx:14-44` — recursive `setTimeout(checkReport, 2000)` with no cleanup; continues ≤10 requests after unmount and sets state on an unmounted component; StrictMode doubles it in dev.
- **Files:** Modify `src/pages/Assessment/CompletionScreen.jsx`; add a case to `pages/Assessment/__tests__/CompletionScreen.test.jsx`.
- **Steps:**
  - [ ] Failing test: `api.get` resolves `[]`; render; advance 2100 ms; `unmount()`; advance 30 s → `api.get` called exactly once.
  - [ ] Implement: `let cancelled = false; let timer;` — store each timeout id in `timer`, skip work when `cancelled`; cleanup sets `cancelled = true; clearTimeout(timer)`.
  - [ ] Run → PASS (existing test still passes).
  - [ ] Commit: `fix(assessment): stop report polling when the completion screen unmounts`.
- **Depends on:** coordinate with T1.5 (same file) — do T1.5 first if Q1 answered, else this first and rebase T1.5. **Effort:** 1.5 h.
- **Acceptance:** test passes; no network calls after leaving the page (manual Network check).

### Task T2.9: Assessment shell robustness (F-11)

- **Finding:** F-11. **Priority:** P1 (a, c), P3 (b — **BLOCKED-BY Q5/Q6**).
- **Root cause & evidence (`AssessmentShell.jsx`):** (a) `loadModule` checks `session?.status === 'paused'` but `session` is set only on first load, so `PUT /resume` is re-sent on every module load for sessions that started paused; the progress response fetched at the end of `loadModule` goes only to the unused `setProgress`. (c) every failure sets `error`, which replaces the whole screen with only "Return to dashboard"; a failure in `/advance-module` after `/responses` succeeded cannot be retried safely. (b) answers live only in memory until module submit.
- **Files:** Modify `src/pages/Assessment/AssessmentShell.jsx`; Create `src/pages/Assessment/__tests__/AssessmentShell.flow.test.jsx`; i18n keys `assessment:shell.retry`, `assessment:errors.submitRetryHint` (en + ar).
- **Steps:**
  - [ ] Failing tests: (1) progress `status:'paused'`, consent given → two consecutive modules → `api.put('/sessions/s1/resume')` called once. (2) `/responses` OK, `/advance-module` rejects → inline error banner + module still visible; click Submit again → `/responses` **not** re-posted, `/advance-module` retried. (3) load-time error → Retry button re-runs `/progress`.
  - [ ] Run → FAIL.
  - [ ] Add failing tests from Q5: (4) `/advance-module` times out, then `/progress` shows the module index already moved → **no** second advance call, next module loads. (5) `/responses` returns 400 `SESSION_NOT_ACCEPTING_RESPONSES` → re-fetch progress → completion screen, no error banner. (6) `PUT /resume` returns 400 `SESSION_RESUME_INVALID_STATE` → module still loads.
  - [ ] Implement: in `loadModule`, after the progress GET call `setSession(progressResp.data)` (same payload shape as the initial load) — remove the unused `progress` state. Split errors: `loadError` (full-screen, with Retry that re-runs the loader) vs `submitError` (inline banner above navigation). Track `responsesPostedFor` (a ref holding the module index whose responses were saved) so a retry skips the `/responses` call. **Q5.2: `/advance-module` is not idempotent.** Before retrying advance, GET `/progress` and advance only if the module index is unchanged. Disable Submit while a request is in flight, because concurrent `/responses` posts can duplicate answers (B-5).
  - [ ] Run → PASS; manual run-through on dev with a paused session.
  - [ ] Commit: `fix(assessment): resume once and allow retrying a failed module submit`.
  - [ ] (b) only if Q6 approves: separate task to persist drafts in `sessionStorage` key `nexus_assess_draft:{sessionId}:{moduleIndex}`, cleared after a successful submit.
- **Depends on:** T2.2 (same file); Q5 answered 2026-10-27; Q15 (where error codes sit in the response body).
- **Effort:** 1 d (+0.5 d for b).
- **Acceptance:** tests pass; candidate can recover from a failed submit without losing answers.
- **Regression risk:** this is the core candidate flow → full manual pass of a real assessment on dev before merge; release behind a normal PR, not bundled with other changes.

### Task T2.10: Share management page feedback and clipboard (F-12)

- **Finding:** F-12. **Priority:** P1.
- **Root cause & evidence (`ShareReport.jsx`):** `error` state is set by `generate`/`revoke` but never rendered (line ~40 has an `eslint-disable no-unused-vars` admitting it); the "no reports" case renders `t('share.loading')`; `copy()` calls `navigator.clipboard.writeText` unguarded — `navigator.clipboard` is undefined on plain HTTP origins (dev stack `http://64.226.89.165:8080`, prod smoke base `http://VM_HOST`).
- **Files:** Modify `src/pages/Share/ShareReport.jsx`; Create `src/pages/Share/__tests__/ShareReport.test.jsx`; i18n keys `reports:share.empty`, `reports:share.errors.copy` (en + ar).
- **Steps:**
  - [ ] Failing tests: `api.post('/shares')` rejects → error text visible; reports list `[]` → `share.empty` shown, not `share.loading`; `navigator.clipboard` undefined → clicking Copy shows `share.errors.copy` and does not throw.
  - [ ] Implement: render `error` in a `role="alert"` block above the share list; empty-state text; `copy` becomes `async`, uses `navigator.clipboard?.writeText` in try/catch, on failure sets the copy error and selects the URL input so the user can copy manually. Remove the eslint-disable line. **Q2a:** never offer the `admin` audience in the share audience picker (add a test). Manager options depend on Q16; the backend must also refuse it (B-3).
  - [ ] Run → PASS; manual check on the HTTP dev stack.
  - [ ] Commit: `fix(share): show share errors, empty state and clipboard fallback`.
- **Depends on:** T2.2 (same file), T1.6 (same file — merge order T2.2 → T1.6 → T2.10). **Effort:** 3 h.
- **Acceptance:** tests pass; copy works or degrades visibly on HTTP.

---

## Phase 3 — CI/CD & deployment reliability

### Task T3.1: Pipeline hardening (F-19 parts b–e)

- **Finding:** F-19. **Priority:** P1.
- **Root cause & evidence:** `cd-dev.yml` calls `build-deploy.yml` with no CI job; `build-deploy.yml` Trivy step `exit-code: '0'`; CI uses Node 24 while `Dockerfile` uses `node:20-alpine` (Node 20 reached end-of-life in April 2026); `rollback.yml` builds `image=…:$TAG` from free-text input and interpolates `${{ steps.cfg.outputs.image }}` into the SSH `script`.
- **Files:** Modify `.github/workflows/cd-dev.yml`, `.github/workflows/build-deploy.yml`, `.github/workflows/rollback.yml`, `Dockerfile:2`.
- **Steps:**
  - [ ] `cd-dev.yml`: add `ci: uses: ./.github/workflows/ci.yml` and `needs: ci` on `deploy` (mirrors `cd.yml`).
  - [ ] `rollback.yml` "Resolve" step: before writing outputs, `[[ "$TAG" =~ ^fe(-dev)?-[0-9a-f]{7,40}$ ]] || { echo "invalid tag"; exit 1; }`, and require `fe-dev-` prefix for `dev` and `fe-` (not `fe-dev-`) for `production`.
  - [ ] `Dockerfile`: `FROM node:24-alpine AS build` (matches CI). Verify: `docker build --build-arg VITE_API_URL=/api/v1 -t nexus-fe:test .` succeeds; `docker run -p 8081:80 nexus-fe:test` serves `/` and `/login`.
  - [ ] Trivy: run once with current settings and read the report (in the run log); then set `exit-code: '1'`, `severity: CRITICAL`, keep `ignore-unfixed: true`. If the baseline has unfixable criticals, add `.trivyignore` with justified CVE ids.
  - [ ] Push to `dev` branch first (deploys dev stack), confirm deploy + smoke; then PR to `main`.
  - [ ] Commit (one per workflow): `ci(dev): run CI before dev deploys`, `ci(rollback): validate the rollback tag`, `build: use Node 24 for the image build`, `ci: fail the image build on critical vulnerabilities`.
- **Depends on:** T0.2. **Effort:** 4–6 h.
- **Acceptance:** invalid rollback tag fails before SSH; dev push runs tests; image builds on Node 24 and dev smoke passes.
- **Regression risk:** Node 24 build differences → verified on dev before `main`. Rollback: the previous image tag stays on Docker Hub; `rollback.yml` can redeploy it.

### Task T3.2: Dev-server config and environment files (F-17 config part)

- **Finding:** F-17. **Priority:** P2. Partially **BLOCKED-BY Q7 (Vercel), Q8 (Supabase)**.
- **Root cause & evidence:** `vite.config.js` has a proxy labelled "TEMP … do NOT commit" and forces `usePolling` for everyone; `.env.production` (committed) points Vercel builds at a Railway backend while Docker builds use `/api/v1` (`.dockerignore` excludes `.env.*`); `VITE_SUPABASE_*` is passed by `Dockerfile` and `build-deploy.yml` but referenced nowhere in `src/`.
- **Files:** Modify `vite.config.js` (`server` block), `.env.example`; per Q7/Q8: `.env.production`, `vercel.json`, `Dockerfile` (ARG/ENV lines), `build-deploy.yml` (`build-args`).
- **Steps:**
  - [ ] `vite.config.js`: use `loadEnv(mode, process.cwd(), '')`; proxy target `env.VITE_DEV_PROXY_TARGET || 'http://127.0.0.1:8000'`; `watch: env.VITE_DEV_POLLING === '1' ? { usePolling: true, interval: 300 } : undefined`; replace the "TEMP" comment with one explaining both variables.
  - [ ] `.env.example`: document `VITE_API_URL`, `VITE_DEV_PROXY_TARGET`, `VITE_DEV_POLLING` (names and example values only).
  - [ ] If Q7 = Vercel retired: delete `vercel.json` and `.env.production`. If Vercel kept: keep them and document the two backends in README.
  - [ ] If Q8 = Supabase not planned: remove the two Supabase ARG/ENV lines from `Dockerfile` and from `build-args` in `build-deploy.yml`.
  - [ ] Verify: `npm run dev` with and without the variables; `npm run build`; Docker build.
  - [ ] Commit: `chore(dev): make dev proxy and polling configurable`; separate commit for env cleanup.
- **Depends on:** Q7, Q8 for the cleanup part. **Effort:** 3 h.
- **Acceptance:** dev server works with default `.env.local`; no unused env vars remain (per Q answers).
- **Regression risk:** developers relying on polling must set `VITE_DEV_POLLING=1` (README note).

---

## Phase 4 — Performance, API architecture, state

### Task T4.1: Reports API module + shared PDF download (F-21, F-24 part c)

- **Finding:** F-21 (and the unencoded `domain` + silent `catch` from F-24). **Priority:** P2.
- **Root cause & evidence:** the blob→anchor PDF download is copy-pasted in `ReportViewer.jsx:~1192`, `admin/CinematicAdminReport.jsx:~105`, `CompletionScreen.jsx:~47`, `Sessions.jsx:~215`, `ScoringDashboard.jsx:~150`, `AssessmentManagement.jsx:~208`; `ReportViewer` builds `?domain=${domain}` unencoded and swallows errors (`catch { // silent }`).
- **Files:** Create `src/api/reports.js`, `src/api/reports.test.js`; Modify the six files above.
- **Interfaces — Produces:**
  - `getSessionReport(sessionId: string, audience: string): Promise<object>` → `GET /reports/session/{sessionId}/audience/{audience}`
  - `getPdfDomains(reportId: string): Promise<string[]>` → `GET /reports/{reportId}/pdf/domains`, returns `data.domains || []`
  - `downloadReportPdf(reportId: string, { domain?: string, filename: string }): Promise<void>` → `GET /reports/{reportId}/pdf` with `params: { domain }` (axios encodes), creates and revokes the object URL; **throws** on failure.
- **Steps:**
  - [ ] Failing tests (mock `@/lib/http`): `downloadReportPdf('r1', { domain: 'D1 & D2', filename: 'x.pdf' })` → `api.get('/reports/r1/pdf', { responseType: 'blob', params: { domain: 'D1 & D2' } })`; `getPdfDomains` returns `[]` when `domains` missing.
  - [ ] Implement; tests pass.
  - [ ] Replace the six inline implementations; callers keep their existing filenames; `ReportViewer` and `CinematicAdminReport` replace silent/`alert` failures with `toast.error(translateError(err))`.
  - [ ] Check existing tests asserting `api.get('/reports/…/pdf')` (e.g. `pages/Admin/Sessions/__tests__`) — update the expected call to include `params` if they break.
  - [ ] Commit: `refactor(reports): centralise report fetch and PDF download`.
- **Depends on:** T1.5, T2.8 (same files). **Effort:** 5 h.
- **Acceptance:** one PDF implementation; download works from all six screens (manual); failure shows a toast.
- **Regression risk:** filename differences → keep each caller's filename string unchanged.

### Task T4.2: Parallel fetching with a concurrency limit (F-13)

- **Finding:** F-13. **Priority:** P2.
- **Root cause & evidence:** `CohortAnalytics.jsx:34-48` awaits `getBestSessionReport` inside a `for` loop over up to 50 sessions (≈100 sequential requests); `ReportList.jsx` `CandidateReports` awaits one request per completed session sequentially. Neither effect cancels on unmount.
- **Files:** Create `src/lib/mapWithConcurrency.js`, `src/lib/__tests__/mapWithConcurrency.test.js`; Modify `CohortAnalytics.jsx`, `ReportList.jsx` (`CandidateReports`).
- **Interfaces — Produces:** `mapWithConcurrency(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>, onSettled?: (doneCount: number) => void): Promise<PromiseSettledResult<R>[]>` — results in input order.
- **Steps:**
  - [ ] Failing tests: with `limit=2` and 5 deferred promises, at most 2 in flight at once; results keep input order; a rejection yields `{status:'rejected'}` without stopping others; `onSettled` called 5 times with 1..5.
  - [ ] Implement; pass.
  - [ ] Cohort: `limit = 6`; `onSettled` drives the existing `setProgress` percentage; build `d` from fulfilled results; add a `cancelled` flag. CandidateReports: `limit = 4`, same pattern.
  - [ ] Existing tests `pages/Cohort/__tests__/*`, `ReportList.candidate.test.jsx` → PASS.
  - [ ] Manual: Network panel shows ≤6 concurrent requests; cohort load time noted before/after.
  - [ ] Commit: `perf(cohort): fetch session reports concurrently`.
- **Depends on:** T1.5 (ReportList). **Effort:** 4 h.
- **Acceptance:** tests pass; cohort with 50 sessions loads in ≈ ⌈50/6⌉ round-trips.
- **Regression risk:** backend load spikes → limit kept small and configurable via the argument.

### Task T4.3: Lazy-load role dashboards (F-15)

- **Finding:** F-15. **Priority:** P2.
- **Root cause & evidence:** `DashboardRouter.jsx` imports all six dashboards statically, so every role downloads `Dashboard.jsx` (1430 lines + recharts + framer-motion).
- **Files:** Modify `src/pages/Dashboard/DashboardRouter.jsx`; Create `src/pages/Dashboard/__tests__/DashboardRouter.test.jsx`.
- **Steps:**
  - [ ] Test: mock each dashboard module to a labelled div; role `candidate` → `findByText('CANDIDATE_HOME')`; role `admin` → `findByText('ADMIN_DASH')`; unknown role → candidate home.
  - [ ] Implement with `lazy(() => import('./CandidateDashboardHome'))` etc. and a local `<Suspense fallback={<LoadingSpinner />}>` so the sidebar never flashes.
  - [ ] `npm run build`: compare `dist/assets` to the T0.1 listing — a separate `Dashboard-*.js` chunk exists and the `DashboardRouter-*.js` chunk no longer contains recharts (`grep -l recharts dist/assets/DashboardRouter-*.js` → none).
  - [ ] Commit: `perf(dashboard): lazy-load role dashboards`.
- **Depends on:** none. **Effort:** 2 h.
- **Acceptance:** as above; candidate login downloads no recharts chunk (Network tab).

### Task T4.4: ReportViewer memoisation and animation cleanup (F-24 parts a, b)

- **Finding:** F-24. **Priority:** P3.
- **Root cause & evidence:** `ReportViewer.jsx:~1072` `visibleDims = dimensions.filter(...)` runs every render, so every `useMemo([visibleDims])` recomputes and the auto-select effect runs every render; `Counter` (`:65-80`) never cancels its `requestAnimationFrame`.
- **Files:** Modify `src/pages/Reports/ReportViewer.jsx`.
- **Steps:**
  - [ ] Wrap `dimensions`, `narrativeBlocks`, `visibleDims` in `useMemo` keyed on `report`.
  - [ ] `Counter`: keep the rAF id in a local variable, `return () => cancelAnimationFrame(id)`.
  - [ ] Verify: React DevTools Profiler — the auto-select effect no longer fires on unrelated re-renders; existing `pages/Reports/__tests__` pass.
  - [ ] Commit: `perf(report-viewer): memoise derived dimensions and cancel counter frames`.
- **Depends on:** T1.5, T4.1 (same file). **Effort:** 1.5 h.

### Task T4.5: Server-side pagination (F-14)

- **Finding:** F-14. **Priority:** P3. **BLOCKED-BY Q9.**
- **Root cause & evidence:** no list request sends paging parameters except `NotificationBell` (`limit=5`) and `ControlGrid` (`limit=200`). `Dashboard.jsx` loads `/sessions/admin/all`; `/reports`, `/admin/users`, `/blueprints`, `/notifications`, audit are loaded whole and filtered client-side via `useFilters`.
- **Files (first screens, in order):** `pages/Admin/Sessions/Sessions.jsx`, `pages/Admin/AuditTrail/AuditTrail.jsx`, `pages/Reports/ReportList.jsx` (`AdminReports`).
- **Steps (per screen, one PR each):**
  - [ ] Agree the contract (Q9), e.g. `?page=&page_size=&q=&status=` → `{ items, total }`.
  - [ ] Add a tolerant adapter in the page's API call: accept both a bare array (old backend) and `{ items, total }`.
  - [ ] Map the existing `useFilters` values to query params; keep client-side filtering as a fallback when the response is a bare array.
  - [ ] Add pager controls (existing `components/ui` button styles).
  - [ ] Tests: adapter both shapes; filter change resets to page 1.
- **Depends on:** backend endpoints. **Effort:** 1–1.5 d per screen FE.
- **Acceptance:** first page renders with ≤ page_size rows; filters applied server-side; works against old and new backend during rollout.

### Task T4.6: Fonts and external 3D scene (F-25)

- **Finding:** F-25. **Priority:** P3. Spline part **BLOCKED-BY Q11**.
- **Root cause & evidence:** `fonts/latin.js` imports 6 families / ~23 weights eagerly; `cssCodeSplit: false` (`vite.config.js`) merges the "lazy" Arabic font CSS (`App.jsx` dynamic import) into the main stylesheet; the login page loads its scene from `https://prod.spline.design` (`Login.jsx:10`), against the self-hosting rationale in `index.html`.
- **Files:** Modify `src/fonts/latin.js`, possibly `src/App.jsx`, `src/pages/Login/Login.jsx`.
- **Steps:**
  - [ ] Measure: from the T0.1/T4.3 build, record main CSS size and confirm whether Arabic `@font-face` rules are in it (`grep -c "IBM Plex Sans Arabic" dist/assets/*.css`).
  - [ ] Find which families/weights are referenced: `grep -rhoE "font-(family|weight)[^;]*" src --include=*.css` plus Tailwind `font-*` classes; remove weights with zero references (e.g. check Outfit 800, Inter 300).
  - [ ] If Arabic rules are already in the main CSS, drop the redundant dynamic import in `App.jsx` and its comment (font files still download only when glyphs are used, via `unicode-range`).
  - [ ] Spline (per Q11): either self-host the `.splinecode` file under `public/` and point `ROBOT_SCENE` at it, or skip the scene when `prefers-reduced-motion` or narrow viewport.
  - [ ] Verify the Arabic and English login + dashboard visually (screenshots before/after).
  - [ ] Commit: `perf(fonts): drop unused font weights`.
- **Depends on:** T4.3 (for clean before/after sizes). **Effort:** 4 h.

### Task T4.7: Move refresh token to an httpOnly cookie (F-06 part b)

- **Finding:** F-06. **Priority:** P3. **BLOCKED-BY Q4/Q12 (backend support).**
- **Files:** `src/lib/http.js` (`performRefresh`, interceptors, `withCredentials`), `src/store/authStore.js` (`login`, `logout`, token in memory), `src/lib/http.test.js`, `src/store/authStore.test.js`.
- **Steps (outline — finalise after the backend contract):**
  - [ ] Backend sets `Set-Cookie: refresh=…; HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth` on login/refresh and clears it on logout.
  - [ ] Frontend: stop writing `nexus_refresh`; `performRefresh` posts with `withCredentials: true` and no body; access token kept in a module variable + Zustand (not `localStorage`); on boot, call `/auth/refresh` once to obtain an access token.
  - [ ] Migration: on first load, delete any legacy `nexus_refresh`/`nexus_token` keys.
  - [ ] Tests: refresh without body; no token in `localStorage` after login.
- **Depends on:** backend; T1.7, T2.5 (same files). **Effort:** 2–3 d FE.
- **Acceptance:** `localStorage` holds no tokens; session survives reload via the cookie; logout clears the cookie.
- **Regression risk:** high (auth core) → dedicated release, tested on dev for a week.

---

## Phase 5 — RTL, accessibility, maintainability, cleanup

### Task T5.1: RTL-correct layout drawer and dates (F-16 part a)

- **Finding:** F-16. **Priority:** P2.
- **Root cause & evidence:** `AppLayout.jsx:~750-770` `<style>` block hard-codes `left: 0`, `translateX(-105%)`, `padding-left: 68px`; skip link `left: 8`; `ReportViewer.jsx:52` and `UserManagement.jsx:102` format dates with a fixed `'en-US'`. No stylesheet contains a `[dir=rtl]` rule.
- **Files:** Modify `AppLayout.jsx` (style block + skip link), `ReportViewer.jsx` (`formatDate`), `UserManagement.jsx`; Create `src/lib/locale.js` + test.
- **Interfaces — Produces:** `localeTag(lang: string|undefined): 'ar' | 'en-US'` — same mapping already used in `ReportList.jsx:242` and `Sessions.jsx:33` (those files are left unchanged).
- **Steps:**
  - [ ] Test: `localeTag('ar-SA') === 'ar'`, `localeTag('en') === 'en-US'`, `localeTag(undefined) === 'en-US'`.
  - [ ] Drawer: `inset-inline-start: 0` instead of `left: 0`; translate `${dir === 'rtl' ? '105%' : '-105%'}` (read `i18n.dir()`); `padding-inline-start: 68px`; skip link `insetInlineStart: 8`.
  - [ ] Replace the two `'en-US'` literals with `localeTag(i18n.language)`.
  - [ ] Manual: Arabic, viewport 390 px → drawer slides in from the right, overlay closes it, header text not covered by the menu button.
  - [ ] Commit: `fix(rtl): mirror the mobile drawer and localise report dates`.
- **Depends on:** T1.2 (AppLayout edits). **Effort:** 4 h.

### Task T5.2: Logical direction utilities (F-16 part b)

- **Finding:** F-16. **Priority:** P3.
- **Root cause:** 155 physical-direction Tailwind classes vs 20 logical; 50 inline `left/right/marginLeft/…` styles.
- **Files:** in batches by area (one commit each): Assessment + candidate dashboards; Reports; Admin/Sessions + Blueprint*; remaining pages.
- **Steps (per batch):**
  - [ ] Mechanical map: `ml-`→`ms-`, `mr-`→`me-`, `pl-`→`ps-`, `pr-`→`pe-`, `text-left`→`text-start`, `text-right`→`text-end`, `left-N`→`start-N`, `right-N`→`end-N` (Tailwind 4 supports all). **Do not** convert icons whose direction is semantic (chevrons, arrows) — review each diff hunk.
  - [ ] Inline styles: convert only layout offsets (`marginLeft`→`marginInlineStart`, etc.).
  - [ ] Screenshot both languages for each touched page (use `tests/ui-audit.mjs` after T1.1) and compare; English screenshots must be pixel-identical.
  - [ ] Commit: `fix(rtl): use logical spacing in <area>`.
- **Depends on:** all earlier tasks touching the same files merged. **Effort:** 1.5 d.
- **Acceptance:** English unchanged; Arabic spacing mirrors; `grep` counts recorded before/after.

### Task T5.3: Accessibility fixes (F-23)

- **Finding:** F-23. **Priority:** P3.
- **Root cause & evidence:** `ReportList.jsx` `CandidateReports` cards are clickable `Card`s with only `onClick`; `ReportViewer` TopBar PDF menu closes only on `onMouseLeave`; 13 native `alert`/`confirm` calls; `Login.jsx:23-26` updates `now` every second, re-rendering the whole form.
- **Files:** `ReportList.jsx`, `ReportViewer.jsx` (`TopBar`), `Login.jsx`; Create `src/components/common/useConfirm.jsx` (uses existing `components/ui/dialog.jsx`); the 13 confirm/alert sites (`AssessmentAgent`, `AssessmentManagement`, `BlueprintEditor`, `QuickBlueprintEdit`, `BlueprintList`, `SessionDetail` ×3, `CompletionScreen`, `CinematicAdminReport`, `BlueprintEndorsement`).
- **Interfaces — Produces:** `useConfirm(): { confirm(options: { title: string, body?: string, confirmLabel?: string, destructive?: boolean }): Promise<boolean>, ConfirmDialog: () => JSX.Element }`.
- **Steps:**
  - [ ] Cards: add `role="button"`, `tabIndex={0}`, `onKeyDown` Enter/Space → same action. Test: keyboard Enter navigates.
  - [ ] PDF menu: `aria-haspopup="menu"`, `aria-expanded`, close on `Escape` and outside click (pattern from `NotificationBell.jsx:56-64`). Test: Escape closes.
  - [ ] Login: move the clock into a `LiveClock` component inside `Login.jsx` so only it re-renders each second.
  - [ ] `useConfirm` + tests (resolves true/false; Escape → false); migrate confirm sites one file per commit; `alert` sites → `toast.error`.
  - [ ] Commit(s): `fix(a11y): keyboard-operable report cards and PDF menu`, `refactor(ui): replace window.confirm with dialog in <file>`.
- **Depends on:** T4.1, T4.4 (ReportViewer). **Effort:** 1.5 d.

### Task T5.4: Targeted maintainability (F-20)

- **Finding:** F-20. **Priority:** P3.
- **Root cause & evidence:** `AnimatedCounter` is duplicated verbatim in `Dashboard.jsx:~132-152` and `AnalyticsDashboard.jsx:~41-61`; mobile CSS in `AppLayout.jsx`'s style block targets inline-style strings (`main [style*="padding: 32px 40px"]`) and every `[class*="grid-cols-"]` element.
- **Files:** Create `src/components/common/AnimatedCounter.jsx`; Modify `Dashboard.jsx`, `AnalyticsDashboard.jsx`, `AppLayout.jsx` style block, and the pages whose root has `padding: 32px 40px` / `40px 48px` (find with `grep -rn "padding: '32px 40px'\|padding: '40px 48px'" src/pages`).
- **Steps:**
  - [ ] Move `AnimatedCounter` unchanged into the new file; import it in both dashboards; snapshot tests in `pages/__tests__/i18n-snapshots.test.jsx` must stay unchanged.
  - [ ] Add `className="page-pad"` to the page roots found by grep; change the media query selector to `main .page-pad`; keep the old attribute selectors for one release, then remove.
  - [ ] Do **not** split the oversized files now; record a split plan in README ("touch it → split the sub-component you touch into a sibling file").
  - [ ] Commit: `refactor(ui): share AnimatedCounter and use a class for mobile page padding`.
- **Depends on:** T5.1 (same style block). **Effort:** 4 h.

### Task T5.5: Dead code, hygiene and README (F-22)

- **Finding:** F-22. **Priority:** P3. DimensionPreview **BLOCKED-BY Q13**.
- **Files:** Delete `src/components/common/DimensionCard.jsx`, `src/components/common/Disclaimer.jsx`, `src/components/ui/liquid-glass.jsx`, `src/components/ui/spotlight.jsx`, `src/App.css`, `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/vite.svg`; Move `public/control-grid.demo.html` → `mockups/control-grid/index.html` (update the comment in `ControlGrid.jsx:6`); Modify `NotificationsCenter.jsx:3-4` (stale comment), `DimensionPreview.jsx:25-27`, `package.json` (remove `@fontsource-variable/geist`; move `shadcn` to `devDependencies`), `README.md`.
- **Steps:**
  - [ ] Re-verify each deletion right before deleting: `grep -rn "<Name>" src tests` returns only the file itself.
  - [ ] `npm uninstall @fontsource-variable/geist`; `npm install -D shadcn` (moves it; Docker `npm ci` installs devDependencies, so the CSS import still resolves). Verify `npm run build` and Docker build.
  - [ ] DimensionPreview per Q13: remove the button, or render it `disabled` with a "coming soon" title; delete the `console.log`.
  - [ ] README: replace the Vite template with: purpose, prerequisites (Node 24, backend at :8000), env vars (names only), scripts, project structure, how to add a page/service (from the audit's onboarding section), styling conventions, ui-audit env vars.
  - [ ] Commit: `chore: remove unused components, assets and deps`; `docs: replace template README with project guide`.
- **Depends on:** T4.6 (fonts), T3.2 (env docs). **Effort:** 4 h.
- **Acceptance:** build, lint, tests green; `/control-grid.demo.html` returns the SPA fallback (no longer the prototype) on dev.

---

# Part 4 — Master task checklist

- [ ] **T0.1** Baseline lint/test/build/audit — F-19 — P0
- [ ] **T0.2** CI runs tests — F-19 — P0
- [ ] **T1.1** Remove ui-audit credentials + rotation ticket — F-18, F-17 — P0
- [ ] **T1.2** Move nav config to `navConfig.js` — F-01 — P0
- [ ] **T1.3** `routeAccess.js` map + tests — F-01 — P0 (Q2)
- [ ] **T1.4** Enforce map in `AppRoutes` — F-01 — P0
- [ ] **T1.5** Role-based report audience — F-02 (+O-1) — P0 (Q1)
- [ ] **T1.6** Anonymous share viewer — F-03 — P0 (Q3)
- [ ] **T1.7** Logout revoke with token — F-05 — P1
- [ ] **T1.8** CSP report-only → enforce — F-06a — P2
- [ ] **T2.1** `errorDetail` helper — F-04 — P0
- [ ] **T2.2** Adopt helper, user-facing pages — F-04 — P0
- [ ] **T2.3** Adopt helper, admin pages — F-04 — P0
- [ ] **T2.4** Lint rule — F-04 — P0
- [ ] **T2.5** Transient `/auth/me` errors — F-07 — P1
- [ ] **T2.6** Language hydration — F-08 — P1
- [ ] **T2.7** Dev-plan isolation — F-09 — P1
- [ ] **T2.8** Completion polling cleanup — F-10 — P1
- [ ] **T2.9** Assessment shell robustness — F-11 — P1 (b: P3, Q6)
- [ ] **T2.10** Share page errors/clipboard — F-12 — P1
- [ ] **T3.1** Pipeline hardening — F-19 — P1
- [ ] **T3.2** Dev config + env files — F-17 — P2 (Q7, Q8)
- [ ] **T4.1** Reports API + PDF helper — F-21, F-24c — P2
- [ ] **T4.2** Concurrency helper — F-13 — P2
- [ ] **T4.3** Lazy dashboards — F-15 — P2
- [ ] **T4.4** ReportViewer memo/rAF — F-24a,b — P3
- [ ] **T4.5** Pagination — F-14 — P3 (Q9)
- [ ] **T4.6** Fonts/Spline — F-25 — P3 (Q11)
- [ ] **T4.7** httpOnly refresh cookie — F-06b — P3 (Q4, Q12)
- [ ] **T5.1** RTL drawer + dates — F-16a — P2
- [ ] **T5.2** Logical utilities — F-16b — P3
- [ ] **T5.3** Accessibility — F-23 — P3
- [ ] **T5.4** AnimatedCounter + page-pad — F-20 — P3
- [ ] **T5.5** Dead code + README — F-22 — P3 (Q13)

**Parallel lanes:** {T1.1, T1.7, T1.8, T2.1→T2.4, T2.6, T4.3} have no shared files and can run concurrently. **Must be sequential (shared files):** `AppRoutes.jsx`: T1.4 → T2.7. `ShareReport.jsx`: T2.2 → T1.6 → T2.10. `CompletionScreen.jsx`: T2.2 → T1.5 ↔ T2.8 → T4.1. `ReportViewer.jsx`: T2.2 → T1.5 → T4.1 → T4.4 → T5.1 → T5.3. `authStore.js`: T2.1 → T1.7 → T2.5 → T4.7. `AppLayout.jsx`: T1.2 → T5.1 → T5.4. `AssessmentShell.jsx`: T2.2 → T2.9.

---

# Part 5 — Phase summaries (objectives, DoD, verification)

| Phase | Objectives & deliverables | Duration | Definition of Done | Verification & regression checklist |
|---|---|---|---|---|
| 0 | Recorded baseline; tests gate CI | 0.5–1.5 d | CI runs lint+test+build on PRs and is green | `npm ci && npm run lint && npm test && npm run build` locally = CI result |
| 1 | No route reachable by a role that shouldn't; candidates only get their audience; share links work anonymously; logout revokes; credentials rotated; CSP report-only live | 5–6 d | T1.1–T1.8 merged; Q1–Q3 answered; backend confirms server-side role/audience checks | Role matrix walk (each role × each nav item + 5 forbidden URLs); private-window share test; logout Network check; no CSP reports on dev |
| 2 | No app-wide crash from API errors; session robustness; state/leak bugs fixed | 6–7 d | T2.1–T2.10 merged; lint rule active | 422 simulation on 3 pages; offline boot test; dev-plan switch scenario; completion unmount test; full candidate assessment on dev |
| 3 | Dev deploys gated by CI; safe rollback; supported Node; blocking vuln scan; clean env config | 1–1.5 d | T3.1–T3.2 merged; one dev + one prod deploy succeeded through the new pipeline | Invalid rollback tag rejected; Docker image boots; smoke test passes |
| 4 | Fewer round-trips, smaller candidate bundle, single reports API, (later) pagination and cookie auth | 5–7 d (+backend) | T4.1–T4.4, T4.6 merged; T4.5/T4.7 scheduled with backend | Bundle comparison vs T0.1; cohort concurrency in Network tab; PDF download from 6 screens |
| 5 | Arabic layout mirrors correctly; keyboard-operable controls; less duplication; no dead code; real README | 5–6 d | T5.1–T5.5 merged; EN screenshots unchanged | EN/AR screenshot diff per touched page; keyboard-only pass of Reports and the PDF menu |

---

# Part 6 — Dependency map

```
T0.1 ──► T0.2 ──┬─► (every PR is test-gated)
                ├─► T3.1
                └─► T2.1 ─┬─► T2.2 ─┬─► T1.6 (Q3) ─► T2.10
                          │         ├─► T1.5 (Q1) ─► T4.1 ─► T4.4 ─► T5.3
                          │         │        └─────► T4.2
                          │         ├─► T2.8 ─► T4.1
                          │         └─► T2.9 (Q5; b: Q6)
                          ├─► T2.3 ─► T2.4   (T2.2 also ─► T2.4)
                          └─► T2.5 ─► T4.7 (Q4, Q12)
T1.2 ─► T1.3 (Q2) ─► T1.4 ─► T2.7
T1.2 ─► T5.1 ─► T5.4
T1.7 ─► T4.7
T4.3 ─► T4.6 (Q11) ─► T5.5 (Q13) ◄─ T3.2 (Q7, Q8)
All Phase 1–4 tasks on a file ─► T5.2 for that file
Independent: T1.1, T1.8, T2.6, T4.3, T4.5 (Q9)
```

---

# Part 7 — Risk register

| ID | Area | Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|---|---|
| R1 | Security | Backend lacks role checks on some admin endpoints → T1.4 only hides UI | Unknown | Critical | Q2b: backend audit of role dependencies per router; frontend guard is defence-in-depth | Backend lead |
| R2 | Privacy | Candidates have already viewed admin-audience reports | Likely (tested behaviour) | High | Q1d: privacy/legal review of exposure; check access logs for candidate tokens on `audience/admin` | Product + DPO |
| R3 | Security | Committed admin credentials / old DB password still valid | Unknown | High | T1.1 rotation ticket before anything else | Ops |
| R4 | Security | Tokens in `localStorage` exfiltrated via XSS | Low today | High | T1.8 CSP now; T4.7 cookies later | FE + Backend |
| R5 | Deployment | Merge to `main` auto-deploys a regression to prod | Medium | High | `dev` branch first; small PRs; `rollback.yml` with previous `fe-<sha>` tag; T3.1 gates dev on CI | FE lead |
| R6 | Deployment | Node 24 base image changes build output | Low | Medium | Docker build + dev smoke before `main` | FE |
| R7 | Data integrity | T2.9 retry re-posts responses → duplicates | Medium if not idempotent | High | `responsesPostedFor` ref skips re-post; Q5 | FE + Backend |
| R8 | Data integrity | T2.7 unmount flush writes to wrong session | Low | Medium | Pending save captures its own `sessionId`; test pins it | FE |
| R9 | Access | T1.4 locks a role out of a page it legitimately used | Medium | Medium | Consistency test nav ⊆ map; product sign-off; fast revert | FE + Product |
| R10 | Availability | T1.5 candidates see "processing" forever if candidate reports aren't generated | Medium | Medium | Q1c; verify on dev; fallback message already exists | Backend |
| R11 | Availability | Enforcing CSP blocks Spline/API | Medium | Medium | Report-only for ≥1 week first | FE |
| R12 | Regression | Large mechanical F-04/F-16 diffs hide mistakes | Medium | Low–Medium | Rule-based replacements, lint rule, per-area commits, screenshot diffs | FE |

---

# Part 8 — Questions for backend / product (send before starting Phase 1)

| # | To | Question | Blocks |
|---|---|---|---|
| Q1 | Product + backend | (a) Which report audience may each role open: candidate, manager, assessor, governance, analytics, admin? (b) Does the backend enforce audience per role on `/reports/session/{id}/audience/{aud}` and `/reports/{id}/pdf`? (c) Is a candidate-audience report generated automatically on completion? (d) Were admin-audience reports shown to candidates by design, and does that need a privacy review? (e) What should managers see at `/reports` (O-1)? | T1.5 |
| Q2 | Product + backend | (a) Approve the route-to-role table in T1.3 (notably `/coach`, `/onboarding`, `/share`, `/norms`, `/role-fit`, insights pages for managers). (b) Do backend endpoints for every admin page enforce roles? | T1.3, T1.4 |
| Q3 | Backend | What does `GET /shares/resolve/{token}` return? Is there (or can there be) a token-authorized report endpoint, or can resolve embed the audience-filtered report? Does `/reports/{session_id}/{audience}` exist? | T1.6 |
| Q4 | Backend | After `/auth/logout`, what status does `/auth/refresh` return for the old refresh token? Which `/auth/me` statuses mean "account gone" (401/403/404)? | T1.7, T2.5 |
| Q5 | Backend | Are `POST /sessions/{id}/responses` and `/advance-module` idempotent? What does `PUT /resume` return on a non-paused session? | T2.9 |
| Q6 | Product | May in-progress answers be stored in the browser's `sessionStorage` (shared-device privacy)? | T2.9b |
| Q7 | Ops | Is Vercel still a deployment target? Is the Railway backend still in use? | T3.2 |
| Q8 | Product | Is Supabase planned? If not, may its build vars be removed? | T3.2 |
| Q9 | Backend | Pagination/filter contract for sessions, audit, reports, users, blueprints, notifications. | T4.5 |
| Q10 | Security | Is a git-history rewrite required for the committed credentials, or is rotation sufficient? | T1.1 (optional part) |
| Q11 | Product | May the Spline scene be self-hosted (licence), or disabled on mobile / reduced motion? | T4.6 |
| Q12 | Backend | Can auth move to an httpOnly refresh cookie (CORS/credentials for the Vercel/Railway setup if kept)? | T4.7 |
| Q13 | Product | DimensionPreview "Send for review": remove, or show disabled until the reviewer-queue endpoint exists? | T5.5 |

## Part 8a — Answers received 2026-10-27 (Q1–Q5) and what they change

Source: backend/product "PRD vs Code Answers" document. "Now" = current backend behaviour; "Expected" = PRD target. Where the backend has not yet shipped the Expected behaviour, the frontend change is UX / defence-in-depth only and the backend item below is still required.

### Decisions now fixed for the frontend

| Q | Answer (short) | Effect on frontend tasks |
|---|---|---|
| Q1a/c | candidate → `candidate`; assessor → `assessor`; manager → `hiring_manager`; governance → `admin`; analytics → **no individual reports**; admin → all. Candidate + admin reports are generated automatically on completion. | **T1.5 unblocked** — values in T1.5 updated. Analytics loses `/reports` access (T1.3). |
| Q1d | Showing the admin report to candidates was deliberate but breaks the PRD; needs a privacy review. | T1.5 is P0. Raise the privacy review with product/legal in parallel — not a code task. |
| Q1e | Manager should see only `hiring_manager` reports of their own candidates; the manager↔candidate link is not defined yet. | Frontend restricts the audience (T1.5); the candidate *list* is whatever the API returns. Filtering "own candidates" is backend-only (B-6). |
| Q2a | `/coach` → candidate + assessor; `/share` → admin + manager, never the admin audience; `/norms` → hide or admin/governance; `/role-fit` → add manager (read-only); `/onboarding` → product decides; manager insights → backend first. | **T1.3 unblocked** — map updated. `/norms` = admin + governance (chosen default). `/onboarding` stays admin-only until product decides (Q17). |
| Q2b | Reports, shares, outcomes list: any logged-in user today. Review queue and audit log: admin only today, governance expected. | Frontend must **not** open review queue / audit log to governance until B-2 ships, or governance gets 403s. |
| Q3 | Resolve returns only `session_id`, `audience`, `expires_at`; 404 invalid, 410 expired; no login. No token report endpoint exists; recommended new `/shares/resolve/{token}/report` and `/pdf`. `/reports/{session_id}/{audience}` does **not** exist. | **T1.6 = Option B**, still blocked on B-3 for the report itself. An interim fix (stop the `/login` redirect, show a clear message) can ship now — see T1.6. |
| Q4.1 | Old refresh token after logout → 401. | T1.7 acceptance check: expect 401. |
| Q4.2 | Deleted account → 401 `ACCOUNT_UNAVAILABLE`. Deactivated → 200 today, expected 403 `ACCOUNT_DEACTIVATED`. Expired → 401. 404 never used. | **T2.5:** sign out on 401, and on 403 only if the code is `ACCOUNT_DEACTIVATED`; 404 removed from the sign-out list. |
| Q5.1 | `/responses` re-post is safe (no duplicates), but returns `{"submitted": 0}`; after the last answer completes the session a retry returns 400 `SESSION_NOT_ACCEPTING_RESPONSES`. Concurrent duplicate requests can create duplicates (backend will fix — B-5). | **T2.9:** treat that 400 as "already completed" → re-fetch progress → completion screen. Don't rely on `submitted` count. Keep the single-flight guard (no double submit). |
| Q5.2 | `/advance-module` is **not** idempotent — each call advances one module; a blind retry skips a module. | **T2.9:** never blind-retry advance. On failure/timeout re-fetch `/progress`; advance again only if the module index has not moved. |
| Q5.3 | `PUT /resume` on a non-paused session → 400 `SESSION_RESUME_INVALID_STATE`. | **T2.9:** call resume only when status is `paused`; treat that 400 as non-fatal and continue. |

### Backend items the answers create (not frontend work — track with backend)

| # | Item | Needed by |
|---|---|---|
| B-1 | Enforce report audience per role on `/reports/session/{id}/audience/{aud}` and `/reports/{id}/pdf` | T1.5 (real security boundary) |
| B-2 | Role checks: reports, shares (admin/manager), outcomes list (admin/governance); open review queue + audit log to governance | T1.4, T1.3 governance entries |
| B-3 | `GET /shares/resolve/{token}/report` and `/pdf`, serving only the shared audience, never admin, audit-logged; refuse creating shares of the admin audience | T1.6, T2.10 |
| B-4 | `/auth/me` returns 403 `ACCOUNT_DEACTIVATED` for deactivated users (today they can still log in) | T2.5 (frontend is ready before this ships) |
| B-5 | Unique constraint on session + item for responses; retry after completion | T2.9 (frontend handles both cases anyway) |
| B-6 | Define manager ↔ candidate link; filter manager lists and insights | T1.5 manager list, manager insights |
| B-7 | Generate all 4 audiences (candidate, admin, assessor, hiring_manager) at completion (Q14) | Managers' reports; assessors no longer generate on demand |
| B-8 | Pagination contract per Q9 below (sessions, my sessions, reports, users, blueprints, notifications) | T4.5 |
| B-9 | httpOnly refresh cookie (Q12: "yes, it can") | T4.7 |

### Answers received 2026-10-28 (Q9, Q12, Q14)

**Q9: pagination / filter contract.** Use `limit`, `offset`, and `total` **in the body** everywhere. The Audit endpoint already works this way and is the reference implementation.

| List | Now | Expected |
|---|---|---|
| Sessions | Paginated (`page`, `size`), total in headers, only `include_voided` | `limit`/`offset`/`total`; filters `status`, `candidate`, `search` |
| My sessions | No pagination | `limit`/`offset`/`total` |
| Audit | ✅ Compliant; filters `action`, `severity`, `user_id`, `resource_type`, `since_hours` | (reference) |
| Reports | No pagination or filters | `limit`/`offset`/`total`; filters `audience`, `session`, `candidate`, `language` |
| Users | None; legacy `/auth/users` returns newest 100 only | `limit`/`offset`/`total`; filters `role`, `active`, `search` |
| Blueprints | No pagination; filters `status`, `job_family` | `limit`/`offset`/`total`; keep filters |
| Notifications | `limit` only (older ones unreachable); filters `unread_only`, `kind` | `limit`/`offset`/`total`; keep filters |

T4.5 can start with **Audit** (already compliant) and adopt the others as the backend ships them.

**Q12: httpOnly refresh cookie.** Yes, it can be done. T4.7 is unblocked once the backend ships it (B-9).

### Follow-up questions created by the answers

| # | To | Question | Blocks |
|---|---|---|---|
| Q14 | Backend | ~~Are `assessor` and `hiring_manager` reports generated automatically?~~ **Answered 2026-10-28:** not yet. Only candidate + admin are created at completion; the other two only when an admin/assessor generates them. Expected: all 4 at completion (backend item B-7). T1.5 ships anyway: assessors still generate on demand in `ReportViewer`, and managers see "not prepared yet" instead of a raw 404 until B-7. | T1.5 |
| Q16 | Product | Which audiences may a manager share — only `hiring_manager`? May admins share `candidate` / `assessor`? | T2.10 |
| Q15 | Backend | ~~Where is the error code in the response body?~~ **Answered from code (2026-10-28):** top-level `response.data.error_code`, already read by `translateError`, `BlueprintEditor`, `SessionDetail`, `ShareReport` and `CreateCandidate`. Backend only needs to confirm the new codes use the same field. | T2.5, T2.9 |
| Q17 | Product | `/onboarding`: who may open it? (Kept admin-only until answered.) | T1.3 |

---

# Part 9 — Traceability matrix

| Finding | Tasks | Acceptance criteria (summary) |
|---|---|---|
| F-01 Admin routes unguarded | T1.2, T1.3, T1.4 | Non-allowed roles get `/unauthorized` for every mapped path; every nav link works per role; map approved (Q2) |
| F-02 Candidates get admin audience | T1.5 | No candidate path requests `audience/admin`; URL tampering redirects; policy from Q1 |
| F-03 Share viewer broken | T1.6 | Anonymous valid link renders; expired/invalid handled; no `/login` redirect |
| F-04 Raw `detail` crash | T2.1, T2.2, T2.3, T2.4 | Zero raw accesses; lint rule active; 422 arrays render as text |
| F-05 Logout revoke without token | T1.7 | `Authorization` present; old refresh token rejected |
| F-06 Tokens in localStorage | T1.8, T4.7 | CSP enforced; later no tokens in `localStorage` |
| F-07 Logout on any `/auth/me` error | T2.5 | Network/5xx → retry screen, session kept; 401/403 → sign-out |
| F-08 Language hydration | T2.6 | New device adopts server language; explicit choice syncs |
| F-09 Dev-plan cross-session state | T2.7 | Pending save goes to original session; new session starts clean |
| F-10 Completion polling leak | T2.8 | No requests after unmount |
| F-11 Assessment fragility | T2.9 | Resume sent once; failed submit retryable without re-posting; (b) per Q6 |
| F-12 Share page silent failures | T2.10 | Errors and empty state shown; clipboard fallback on HTTP |
| F-13 Sequential requests | T4.2 | ≤6 concurrent; order and progress preserved |
| F-14 No pagination | T4.5 | First screens paginated server-side with backward-compatible adapter |
| F-15 Dashboards in one chunk | T4.3 | Separate chunks; candidates don't load recharts |
| F-16 RTL gaps | T5.1, T5.2 | Drawer mirrors; dates localised; logical utilities; EN screenshots unchanged |
| F-17 Temp proxy / env config / old creds | T1.1 (rotation), T3.2 | Configurable proxy/polling; unused env removed per Q7/Q8; rotation confirmed |
| F-18 Committed admin credentials | T1.1 | Env-only credentials; account rotated |
| F-19 CI gaps | T0.1, T0.2, T3.1 | Tests in CI; dev gated; tag validated; Node aligned; Trivy blocks criticals |
| F-20 Oversized files / styling | T5.4 | Shared AnimatedCounter; class-based mobile padding; split policy documented |
| F-21 API layer bypassed | T4.1 | Reports/PDF via `api/reports.js`; one download implementation |
| F-22 Dead code | T5.5 | Listed files removed; README real; prototype not served |
| F-23 Accessibility | T5.3 | Keyboard cards/menu; dialogs instead of `confirm`; clock isolated |
| F-24 ReportViewer inefficiencies | T4.1 (encoding, errors), T4.4 | Memoised derivations; rAF cancelled; domain encoded; failures toasted |
| F-25 Fonts / Spline | T4.6 | Unused weights removed; Arabic import decision; Spline per Q11 |

---

# Part 10 — Git strategy, commit boundaries, rollback

- **Branches (updated 2026-10-28 by the user):** branch from `origin/dev`, open the PR into `dev`, and the user reviews and merges it. Claude never merges. Original text: one short-lived branch per task (or tightly coupled pair), from `origin/main`: `fix/F04-error-detail`, `feat/F01-route-access`, `fix/F05-logout-revoke`, etc. No long-lived umbrella branch.
- **Flow:** PR → CI (lint + test + build) → review → merge to `dev` first when a dev-stack check is listed in the task (T1.4, T1.5, T1.6, T1.8, T2.9, T3.1) → verify on the dev stack → PR to `main`. Squash-merge so each task is one revertible commit on `main`.
- **Commit boundaries:** as listed in each task's final step. Rules: never mix a mechanical sweep (T2.2/T2.3/T5.2) with logic changes; test updates that encode a behaviour change go in the **same** commit as the change; workflow files one per commit.
- **Release grouping to `main`:** R1 = T0.2, T1.1, T1.2, T2.1–T2.4 · R2 = T1.3, T1.4, T1.7, T2.5, T2.6 · R3 = T1.5, T1.6, T2.7, T2.8, T2.10 · R4 = T2.9 alone (core candidate flow) · R5 = Phase 3 · R6+ = Phase 4/5 in small batches.
- **Rollback:** (1) `git revert <squash-sha>` + PR (auto-deploys); or (2) immediately via **Manual rollback** workflow with the previous `fe-<sha>` tag (after T3.1 the tag is validated). Never force-push `main`. Record the current prod tag before each release.

---

# Part 11 — Final verification & release checklist

**Per PR**
- [ ] `npm run lint` — 0 errors
- [ ] `npm test` — all pass, new tests included
- [ ] `npm run build` — exit 0; for perf tasks, `dist/assets` compared to baseline
- [ ] i18n parity test passes (new keys in en + ar)
- [ ] Manual check listed in the task done and noted in the PR

**Per release (on the dev stack)**
- [ ] **Authorization matrix:** for each role (candidate, assessor, manager, governance, analytics, admin): every nav item opens; 5 admin-only URLs → `/unauthorized`
- [ ] **Candidate flow:** start → consent → answer all modules → pause/resume once → complete → own-audience report → PDF
- [ ] **Errors:** force a 422 (invalid form submit) and a 500 (backend stopped) on Sessions, Assessment, Reports → messages, no blank app
- [ ] **Auth:** login, idle until access-token expiry (silent refresh), logout (header present), old refresh token rejected
- [ ] **Share:** create, open anonymously, revoke, open again (error), expired link
- [ ] **i18n/RTL:** switch to Arabic on desktop and 390 px mobile; drawer side; dates; reload keeps language; new device adopts server language
- [ ] **Deploy:** image built on Node 24, Trivy step passed, smoke test green, Discord notification received
- [ ] **Rollback drill (once):** redeploy the previous tag on dev via `rollback.yml`, confirm, redeploy current

**Production**
- [ ] Previous prod tag recorded
- [ ] Release PR merged → CD run green → smoke test green
- [ ] 15-minute watch: browser console errors and backend 4xx/5xx rates vs. previous day
- [ ] Release notes mention role-access changes (T1.4) and report-audience changes (T1.5)

---

# Part 12 — Practical execution sequence (lowest regression risk)

1. **Day 1:** send Q1–Q13; open the rotation ticket (T1.1 ops part); T0.1 baseline.
2. **Day 1–2:** T0.2 (tests in CI) → T1.1 code → T1.2 (pure move).
3. **Day 2–4 (parallel):** Dev A: T1.3 → T1.4 (to `dev`, role walk). Dev B: T2.1 → T2.2 → T2.3 → T2.4.
4. **Day 4–5:** T1.7, T2.5, T2.6 (auth/i18n, small, independent) → release R1/R2 to prod via `dev`.
5. **Day 6–8 (as Q1/Q3 arrive):** T1.5, T1.6, then T2.7, T2.8, T2.10 → release R3.
6. **Day 9–10:** T2.9 alone, full candidate run on dev → release R4.
7. **Day 10–11:** T3.1, T3.2, T1.8 (report-only) → release R5.
8. **Weeks 3–5:** T4.3, T4.1, T4.2, T4.4, T4.6; T1.8 switch to enforcing; schedule T4.5/T4.7 with backend.
9. **Weeks 5–7:** T5.1 → T5.4 → T5.3 → T5.2 (per-area) → T5.5.

Stop rule: if any release shows new console errors or a 4xx/5xx spike in the 15-minute watch, roll back with `rollback.yml` first, investigate second.
