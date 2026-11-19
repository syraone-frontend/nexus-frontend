# Nexus Knowledge Base — Index

> Entry point for all Nexus frontend analysis. Read this file first in every new analysis session.

**Last updated:** 2026-11-19 (Task 5)
**Repository branch at last update:** `docs/nexus-knowledge-base-setup` (HEAD `ad577f6`). Its `src/` is identical to `dev` and to `e8614fe` (Task 1), so Task 1 findings still apply.

## How to use this knowledge base

1. Read this index to see which phases are done and what remains open.
2. Open only the topic files relevant to the current task.
3. Check each finding against the current source code before relying on it. The source code is the source of truth; these files are a verified cache of it.
4. After you finish a phase, update the topic file, then update the tables below.

## Status labels

| Label | Meaning |
|---|---|
| VERIFIED | Confirmed directly from source code. |
| PARTIALLY VERIFIED | Some implementation details are confirmed; others are not. |
| UNVERIFIED | Not confirmed yet. |
| OUTDATED | Conflicts with the current source code. Needs re-investigation. |

## Phase tracker

| # | File | Topic | Status | Last verified | Phase completed |
|---|---|---|---|---|---|
| 00 | [00-project-overview.md](00-project-overview.md) | Project overview | PARTIALLY VERIFIED | 2026-11-18 | Discovery done (Task 1); roles and workflows still open |
| 01 | [01-tech-stack.md](01-tech-stack.md) | Tech stack | VERIFIED | 2026-11-18 | Yes (Task 1) |
| 02 | [02-folder-structure.md](02-folder-structure.md) | Folder structure | VERIFIED | 2026-11-18 | Yes (Task 2) |
| 03 | [03-application-architecture.md](03-application-architecture.md) | Application architecture | VERIFIED (data-flow conventions PARTIALLY VERIFIED) | 2026-11-18 | Yes (Task 3) |
| 04 | [04-routing-and-layouts.md](04-routing-and-layouts.md) | Routing and layouts | VERIFIED (loading visibility PARTIALLY VERIFIED) | 2026-11-18 | Yes (Task 4) |
| 05 | [05-authentication-and-permissions.md](05-authentication-and-permissions.md) | Authentication and permissions | VERIFIED (frontend); backend behaviour UNVERIFIED | 2026-11-19 | Yes (Task 5) |
| 06 | [06-features-inventory.md](06-features-inventory.md) | Features inventory | UNVERIFIED | — | No |
| 07 | [07-feature-deep-dives.md](07-feature-deep-dives.md) | Feature deep dives | UNVERIFIED | — | No |
| 08 | [08-api-integration.md](08-api-integration.md) | API integration | UNVERIFIED | — | No |
| 09 | [09-state-management.md](09-state-management.md) | State management | UNVERIFIED | — | No |
| 10 | [10-ui-and-design-system.md](10-ui-and-design-system.md) | UI and design system | UNVERIFIED | — | No |
| 11 | [11-i18n-and-rtl.md](11-i18n-and-rtl.md) | i18n and RTL | UNVERIFIED | — | No |
| 12 | [12-testing-strategy.md](12-testing-strategy.md) | Testing strategy | UNVERIFIED | — | No |
| 13 | [13-performance-audit.md](13-performance-audit.md) | Performance audit | UNVERIFIED | — | No |
| 14 | [14-code-quality.md](14-code-quality.md) | Code quality | UNVERIFIED | — | No |
| 15 | [15-learning-roadmap.md](15-learning-roadmap.md) | Learning roadmap | UNVERIFIED | — | No |

## Completed phases log

| Date | Phase | Files updated | Summary |
|---|---|---|---|
| 2026-11-18 | Task 0 — Knowledge base setup | All files in this folder, root `CLAUDE.md` | Created the documentation structure. No application analysis was done yet. |
| 2026-11-18 | Task 1 — Discovery and tech stack | `00-project-overview.md`, `01-tech-stack.md`, `INDEX.md` | Inventoried every dependency with installed versions and import evidence. Documented the Vite, Tailwind v4, ESLint, Vitest, Docker, nginx and CI/CD config. No feature or business-logic analysis. |
| 2026-11-18 | Task 2 — Folder structure and code organization | `02-folder-structure.md`, `INDEX.md` | Mapped every folder in the repo and `src/`, built an import graph (exports and dependents per module), mapped each route to its page file, documented test placement, and wrote a "where do I change X" guide. No business-logic analysis. |
| 2026-11-18 | Task 3 — Application architecture | `03-application-architecture.md`, `INDEX.md` | Traced bootstrap, the provider and boundary layout, the component hierarchy, data flow, the axios client and token refresh, the auth and RBAC flow, error handling and the stores. Ran an import-cycle check (0 cycles). Added 5 Mermaid diagrams and a quality assessment (9 confirmed issues, 8 potential concerns). Read-only; no source changes. |
| 2026-11-18 | Task 4 — Routing and layouts | `04-routing-and-layouts.md`, `INDEX.md` | Built the full route table (51 routes plus a pathless layout route; 46 lazy pages) with roles per route. Documented the two-level guard, the `AppLayout` shell and its state, the per-role nav config, exact-match active detection, collapse and responsive behaviour, Suspense and transition loading, redirects, 404 and unauthorized handling, and role → dashboard mapping. 8 confirmed issues (R1–R8) and 8 potential concerns. Read-only; no source changes. |
| 2026-11-19 | Task 5 — Authentication and permissions | `05-authentication-and-permissions.md`, `INDEX.md` | Traced login, `/auth/me` restoration, logout and revoke, every token read, write and remove, the request and 401 interceptors, the single-flight refresh and loop guards, the role model and fallback, in-page role checks, and edge cases. Frontend security review: 8 confirmed findings (S1–S8), 5 potential risks, 7 backend questions. Inventoried the auth tests and their gaps. Read-only; no source changes. |

## Key verified findings (summary)

- JavaScript and JSX only (239 `.jsx`, 111 `.js`, no TypeScript). Runs on Node 24 (CI and Docker) with npm.
- React 19.2.4, Vite 8.0.7, react-router-dom 7.14.0 (`BrowserRouter`), Zustand 5 (3 stores), axios 1.14 (an authenticated client and a public client), i18next 26 (en and ar, 9 namespaces).
- Tailwind CSS 4.2.2 configured in CSS only (`src/index.css`), with shadcn (style `base-nova`) on top of `@base-ui/react`.
- Vitest 4 with jsdom, configured inside `vite.config.js`. There are 158 test files. Puppeteer is used for a separate live UI audit.
- Production: `cssCodeSplit: false`, a two-stage Docker build (nginx), blue-green deploy to a VM through GitHub Actions, gated by `ENABLE_CD`.
- No direct import found for `@fontsource-variable/geist`, which looks unused. `VITE_SUPABASE_*` is baked into the build but never read in `src/`.

Full details are in [01-tech-stack.md](01-tech-stack.md).

**Folder structure (Task 2):**

- `src/` has 14 folders. There is no `layouts/`, `services/`, `context/` or `styles/`. Their roles are filled by `components/layout/`, `api/` + `lib/http.js`, Zustand `store/`, and `index.css` + 12 co-located CSS files.
- `src/pages/` (215 files) has one folder per area. Page-only helpers (`*Filters.js`, sub-components, hooks, CSS) sit beside the page. `src/routes/AppRoutes.jsx` maps every URL to a page file (46 lazy imports + eager `Login`).
- Shared UI: `components/ui/` (shadcn primitives), `components/common/` (app-aware shared pieces), `components/layout/` (shell, sidebar config, route guard), `components/filters/` (`FilterBar`), `components/assessment/` (question renderers).
- `src/lib/http.js` is the most imported module (62 source files). Only 22 files use `src/api/`; 53 non-test files outside `src/api/` call `lib/http` directly.
- `store/authStore.js` is reached only through `hooks/useAuth.js`. Toasts and confirm dialogs are store-driven, rendered by hosts mounted in `AppRoutes.jsx`.
- 158 test files: 143 in `__tests__/` folders, 15 co-located.
- `src/assets/` is empty; `components/common/OmissionChip.jsx` and `public/icons.svg` are unreferenced.

Full details are in [02-folder-structure.md](02-folder-structure.md).

**Application architecture (Task 3):**

- The only React providers are `StrictMode` and `BrowserRouter`; **no React Context** (0 files). i18next and the Zustand stores are singletons created when their modules load. `authStore` reads `localStorage.nexus_token` at load time.
- `AppRoutes.jsx` sets up `BrowserRouter`, then `ConfirmHost` and `Toaster` (outside the boundary), then a **single** `ErrorBoundary`, then a root `Suspense`, then `Routes`. There are two guard levels: `ProtectedRoute` (sign-in and user loading), then `guard(path)` (`canAccess`, deny-by-default).
- **No server-state layer:** pages fetch in `useEffect` with hand-written loading and error state (`setError` in 31 page files). There is no cache and no `AbortController`; cancel flags appear in 14 files.
- The axios `api` attaches the JWT from localStorage on every request. A 401 triggers one shared silent refresh through bare axios and a single retry; if that fails, it clears the tokens and hard-redirects to `/login`.
- Login: `/auth/login`, store the tokens, `/auth/me`, language hydration, then a safe `?next=`. `fetchUser` keeps the session on network errors and 5xx (Retry screen).
- Errors go through `translateError`/`errorDetail` (lint-enforced) and appear inline or as a toast; confirmations use the promise-based `confirmDialog()`.
- **0 static import cycles** (191 files, 587 edges).
- Main concerns: two ways of calling the API (C1); no server-state layer (C2); a single root boundary above the shell (C3); tokens, including the refresh token, in localStorage (P1, potential).

Full details are in [03-application-architecture.md](03-application-architecture.md).

**Routing and layouts (Task 4):**

- Declarative React Router 7.14 in one file (`AppRoutes.jsx`): 7 routes outside the shell, 44 inside one pathless layout route (`ProtectedRoute` → `AppLayout` → `Outlet`), each wrapped in `guard(path)`. `Login` is eager; 46 pages are lazy; `DashboardRouter` lazy-loads 6 role dashboards behind a local `Suspense`.
- `ROUTE_ROLES` (46 keys) plus `canAccess`: default-deny on unknown paths; unknown, missing or legacy roles count as `candidate`. 5 shell routes are open to any signed-in user; 2 full-screen routes need sign-in but have no role check.
- The sidebar is **not** filtered by `canAccess`. It is a fixed list per role in `navConfig.js` (`ADMIN_NAV`, `ADMIN_BOTTOM`, `ROLE_NAV`), kept consistent with the routes by `routeAccess.test.js`. Active detection is an exact `pathname` match.
- `AppLayout` (1,283 lines) holds the sidebar, topbar and nav components inline. The collapsed rail (248 ↔ 88 px) persists in `localStorage`; at ≤ 960 px it becomes an RTL-aware drawer; at ≤ 600 px the topbar is trimmed.
- `BrowserRouter` wraps navigation in `startTransition`, so in-app navigation keeps the shell and old page visible (no spinner, no pending indicator). On first load or refresh the root `Suspense` above `AppLayout` hides the shell. This refines Task 3 P2. PARTIALLY VERIFIED: not runtime-tested.
- Role → dashboard: `ROLE_DASHBOARDS` in `DashboardRouter.jsx`, with a candidate fallback. The role model lives in four separate tables.
- Main issues: `BlueprintList` shows "New blueprint" and "Assign" to managers and governance, which leads to `/unauthorized` (R1); the deep link is lost on the way to login (R3); 404 and unauthorized pages render without the shell (R5).

Full details are in [04-routing-and-layouts.md](04-routing-and-layouts.md).

**Authentication and permissions (Task 5):**

- JWT Bearer auth only: no cookies, and no token in URLs. `nexus_token` and `nexus_refresh` are in `localStorage`, always cleared as a pair (5 write sites, 4 clear sites). `user` is memory-only, from `GET /auth/me`. `isAuthenticated = !!token`, with no expiry decoding.
- Restore: the token is read at module load; the `useAuth` effect calls `fetchUser`. A 401 or `ACCOUNT_DEACTIVATED` ends the session; a network error or 5xx keeps it, with a Retry screen.
- 401 → one shared `/auth/refresh` (bare axios) → one retry per request (`_retry`). Any refresh failure, **including a network error**, clears the tokens and hard-reloads to `/login`. `/auth/login`, `/auth/register` and `/auth/refresh` are excluded.
- Roles come from `/auth/me` `user.role`; unknown or legacy roles count as `candidate` everywhere. Page-level role checks only hide UI; there is no record-level authorization in the frontend.
- Security: tokens in `localStorage` (S1); the CSP is **report-only** and allows unpkg (S2); a refresh can rewrite the tokens after logout (S3, a race); no cross-tab sync (S4); `nexus_lang_choice` survives logout and can overwrite the next user's server language (S5). Backend rotation, revocation and authorization are UNVERIFIED.

Full details are in [05-authentication-and-permissions.md](05-authentication-and-permissions.md).

## Source files inspected (cumulative)

- `package.json`, `package-lock.json`: Task 1, 2026-11-18
- `vite.config.js`, `jsconfig.json`, `eslint.config.js`, `components.json`, `index.html`, `vercel.json`: Task 1
- `Dockerfile`, `docker-nginx.conf`, `.dockerignore`, `.gitignore`: Task 1
- `.env.example` (full). `.env`, `.env.development`, `.env.production`: **variable names only**. Task 1
- `.github/workflows/ci.yml`, `build-deploy.yml` (full); `cd.yml`, `cd-dev.yml`, `rollback.yml` (headers): Task 1
- `README.md`: Task 1
- `src/main.jsx`, `src/App.jsx`, `src/index.css` (lines 1-60), `src/i18n/index.js`, `src/fonts/latin.js`, `src/fonts/arabic.js`: Task 1
- `src/lib/http.js` (lines 1-50), `src/lib/publicHttp.js`, `src/lib/apiBase.js`, `src/lib/utils.js`: Task 1
- `src/store/authStore.js`, `confirmStore.js`, `toastStore.js` (headers only): Task 1
- `src/components/ui/spline-scene.jsx`, `src/test/setup.js`: Task 1
- An import scan over `src/` and `tests/` for every dependency: Task 1
- Full directory listing of the repo root, `src/`, `public/`, `mockups/`, `tests/`, `docs/`, `.github/`: Task 2, 2026-11-18
- An import graph of every `.js`/`.jsx`/`.css` file under `src/` (exports, external imports, dependents): Task 2
- `src/routes/AppRoutes.jsx` (full), `src/components/layout/ProtectedRoute.jsx` (full): Task 2
- `src/lib/http.js`, `src/store/authStore.js`, `src/hooks/useAuth.js`, `src/components/layout/AppLayout.jsx` (structure only): Task 2
- `src/pages/Reports/admin/DimensionProfileChart.jsx` (imports and render style), `tests/ui-audit.mjs` (header), `.dockerignore`, `README.md` "Project structure" and "Conventions": Task 2
- Full: `src/routes/AppRoutes.jsx`, `src/routes/routeAccess.js`, `src/components/layout/ProtectedRoute.jsx`, `src/lib/http.js`, `src/lib/errorDetail.js`, `src/lib/fieldErrors.js`, `src/lib/notificationsBus.js`, `src/store/{authStore,toastStore,confirmStore}.js`, `src/hooks/{useAuth,useFilters}.js`, `src/i18n/hydrate.js`, `src/api/{userPreferences,sessions,users,assessmentNames}.js`, `src/components/common/{ErrorBoundary,Toaster,ConfirmHost,LoadingSpinner}.jsx`, `src/pages/Dashboard/DashboardRouter.jsx`: Task 3, 2026-11-18
- Partial: `src/pages/Login/Login.jsx` (lines 1-110), `src/pages/Admin/Sessions/Sessions.jsx`, `src/components/layout/AppLayout.jsx`, `src/components/common/NotificationBell.jsx` (grep of key lines), `src/pages/Admin/AgentIntake/useIntakeSession.js` (lines 1-60), `src/pages/Share/ShareReport.jsx` (lines 275-295): Task 3
- Pattern scans over non-test `src/` (Context, AbortController, error helpers, toast/confirm, localStorage keys, raw fetch, Suspense, ErrorBoundary) and a static import-cycle analysis: Task 3
- Full: `src/routes/AppRoutes.jsx`, `src/routes/routeAccess.js`, `src/components/layout/ProtectedRoute.jsx`, `src/components/layout/navConfig.js`, `src/pages/Dashboard/DashboardRouter.jsx`, `src/pages/NotFound/NotFound.jsx`, `src/pages/Unauthorized/Unauthorized.jsx`, `src/components/common/LoadingSpinner.jsx`, `src/lib/reportAudience.js`, `src/routes/__tests__/{AppRoutes.guard,routeAccess}.test.*`: Task 4, 2026-11-18
- Partial: `src/components/layout/AppLayout.jsx` (lines 276-330, 560-1283), `src/pages/Reports/ReportViewer.jsx` (1250-1262), `src/pages/Admin/BlueprintList/BlueprintList.jsx` (125-268), `src/pages/Reports/ReportList.jsx` (115-130), `src/pages/Share/ShareReport.jsx` (370-385), `src/components/common/NotificationBell.jsx` (150-175), layout test names; `node_modules/react-router` `BrowserRouter` source (read-only): Task 4
- Scans: redirects and `navigate()` targets, router hooks, in-app links per route path, `next=` producers, scroll handling: Task 4
- Full: `src/store/authStore.js`, `src/hooks/useAuth.js`, `src/lib/http.js`, `src/lib/publicHttp.js`, `src/i18n/hydrate.js`, `src/store/authStore.test.js`, `src/lib/http.test.js`: Task 5, 2026-11-19
- Partial: `src/pages/Login/Login.jsx` (1-110, 171-250), `Login.test.jsx` (56-102), `Profile.jsx` (98-116), `ShareReport.jsx` (278-296), `BlueprintApprovalPanel.jsx`, `SessionFormEditor.jsx` (33-38), `Dashboard.jsx` (470-480), `LanguageSwitcher.jsx`, `docker-nginx.conf` (20-58, CSP): Task 5
- Scans: token keys, all browser storage writes, `Authorization`, JWT and `exp`, cookies, token-in-URL, cross-tab listeners, HTML-injection sinks, `/auth/*` endpoints, `user.role` checks: Task 5

<!-- Format: - `path` — phase(s) that inspected it — date -->

## Pre-existing documentation (not yet reviewed)

These files existed before the knowledge base was created. They have not been read or checked against the source code. Review them during the relevant phase, and do not treat them as verified until then.

- ~~`README.md`~~: reviewed in Task 1. Its stack and CI claims match the source code.
- `docs/backend/blueprint-assessor-approval.md` — likely relevant to phases 07 and 08.
- `docs/superpowers/plans/2026-10-26-nexus-audit-remediation-plan.md` — likely relevant to phases 13 and 14.

## Open questions (cross-cutting)

- [ ] Which features should be prioritized for the deep dives in phase 07?
- [ ] Is the backend repository available for checking API contracts, or is analysis limited to the frontend?
- [ ] Supabase env vars are baked into the prod build and committed in `.env.production`, but `src/` never uses them. Are they a leftover? (Task 1)
- [ ] Do `npm run lint` and `npm test` pass today? They were not run. (Task 1)
- [ ] Is Vercel still a deploy target alongside Docker and the VM? (Task 1)
- [ ] Should API calls be moved from pages into `src/api/`? 53 files call `lib/http` directly, and there is no written rule. (Task 2, phase 08)
- [ ] Are `components/common/OmissionChip.jsx`, `public/icons.svg` and the empty `src/assets/` leftovers to remove? (Task 2, phase 14)
- [ ] Is `tests/ui-audit.mjs` stale? Its header mentions a landing page and GSAP, but the landing page was retired and GSAP is not a dependency. (Task 2, phase 12)
- [ ] Should a server-state library (React Query or SWR) and a single API layer be adopted? Today pages hand-write fetch, loading and error state with no cache or cancellation. (Task 3, phases 08 and 09)
- [ ] Is storing the refresh token in `localStorage` acceptable, given the backend's refresh lifetime and rotation? (Task 3; confirmed as S1 in Task 5, still open because it depends on the backend and on enforcing the CSP)
- [ ] ~~Does the root `Suspense` above `AppLayout` hide the sidebar during lazy navigation?~~ Partly answered in Task 4 from source: no during in-app navigation (transition), yes on first load or refresh. It still needs a runtime check. (Task 3 → Task 4 §7.2)
- [ ] Should `ProtectedRoute` preserve the deep link (`?next=`), and should `/login` redirect users who are already signed in? (Task 3)
- [ ] Is error monitoring planned? Today `ErrorBoundary` logs only in DEV. (Task 3)
- [ ] Should `BlueprintList` hide "New blueprint" and "Assign" from managers and governance, or should `/admin/agent-intake` and `/admin/sessions` open to them? (Task 4, R1)
- [ ] Should `/unauthorized` and 404 render inside the shell for signed-in users? Should non-admins get Settings, Help and Coach links? (Task 4, R5/R7)
- [ ] Are `/admin/item-explorer`, `/admin/assessments`, `/admin/assessment-agent` and `/onboarding` still used? There is no in-app link to them. (Task 4)
- [ ] Should the four per-role tables (`ROUTE_ROLES`, nav, `ROLE_DASHBOARDS`, `reportAudience`) be unified or cross-tested? (Task 4, phase 05)
- [ ] Backend (not verifiable here): token lifetimes; refresh rotation and reuse detection; whether logout and password change revoke tokens; per-endpoint role **and** record-ownership checks; `/auth/register` auth; the deactivated-user response; login rate limiting. (Task 5 §7.3)
- [ ] When will the CSP move from `Report-Only` to enforced, and can `https://unpkg.com` be narrowed? (Task 5, S2)
- [ ] Should a network error during refresh keep the session (S8)? Is excluding `/auth/register` from refresh intentional (S7)? Should logout clear `nexus_lang_choice` (S5)? (Task 5)
- [ ] The README "Project structure" section misses `confirmStore`, `constants/`, `fonts/`, `assets/`, `test/` and `src/__tests__/`. Update it? (Task 2)

Topic-specific questions live in the "Unresolved questions" section of each topic file.
