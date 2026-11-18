# Routing and Layouts

> **Verification status:** VERIFIED for route structure, access rules, layout composition and navigation configuration. Loading behaviour is PARTIALLY VERIFIED: it is derived from React Router and React source and semantics, and was not observed at runtime.

## Purpose

Explain how URLs map to pages, how the app shell (sidebar and topbar) wraps pages, how navigation is configured per role, how access rules block URLs, and what the user sees while pages load, redirect or fail to match.

## Last verified date

2026-11-18. Branch `docs/nexus-knowledge-base-setup`, HEAD `b809519`. `src/` is unchanged since `e8614fe` (Task 1). Analyzed in Task 4.

## Source files inspected

Read in full:

- `src/routes/AppRoutes.jsx` (168 lines): the route tree, lazy imports, `RootGate`, `guard()`
- `src/routes/routeAccess.js` (92 lines): `ROUTE_ROLES`, `canAccess`
- `src/components/layout/ProtectedRoute.jsx` (53 lines): authentication and role guard
- `src/components/layout/navConfig.js` (106 lines): `ADMIN_NAV`, `ADMIN_BOTTOM`, `ROLE_NAV`
- `src/pages/Dashboard/DashboardRouter.jsx` (25 lines): role-to-dashboard mapping
- `src/pages/NotFound/NotFound.jsx`, `src/pages/Unauthorized/Unauthorized.jsx`, `src/components/common/LoadingSpinner.jsx`
- `src/lib/reportAudience.js`: the report-audience policy used by an in-page guard
- `src/App.jsx`, `src/main.jsx`
- `src/routes/__tests__/AppRoutes.guard.test.jsx`, `src/routes/__tests__/routeAccess.test.js`

Read in part:

- `src/components/layout/AppLayout.jsx` (1,283 lines). Lines 276-330 (`NavGroup`), 560-1000 (`findLabelKey`, `AppLayout` state, responsive CSS, sidebar), 1040-1283 (user area, topbar, `<main>`, `Outlet`).
- `src/pages/Reports/ReportViewer.jsx:1250-1262` (audience guard)
- `src/pages/Admin/BlueprintList/BlueprintList.jsx:125-268` (actions that navigate)
- `src/pages/Reports/ReportList.jsx:115-130` (empty-state action)
- `src/pages/Login/Login.jsx:1-40` (`nextPath`)
- `src/pages/Share/ShareReport.jsx:370-385` (the only producer of `?next=`)
- `src/components/common/NotificationBell.jsx:150-175`
- `node_modules/react-router/dist/development/chunk-QFMPRPBF.mjs:10054-10084`, the installed `BrowserRouter` 7.14.0. Read only, to confirm transition behaviour.
- Test names in `src/components/layout/AppLayout.test.jsx`, `AppLayout.rtl.test.jsx`, `ProtectedRoute.test.jsx`

Pattern scans over non-test `src/`:

- `<Navigate`, `navigate('/…')`, `window.location.*`
- `useNavigate`, `useParams` and `useSearchParams` counts
- data routers, `ScrollRestoration`, `useBlocker`, scroll resets
- in-app links to every route path
- `next=`

## Verified findings

### 1. Architecture overview

**VERIFIED:** Routing is **declarative** React Router 7.14.0: `<BrowserRouter>` + `<Routes>` + `<Route>` in one file, `src/routes/AppRoutes.jsx`. There is no data router: no `createBrowserRouter`, `RouterProvider`, loaders, `useNavigation` or `useBlocker`, 0 matches.

```
main.jsx ─ StrictMode ─ App (sets <html lang/dir>) ─ AppRoutes
  BrowserRouter
  ├─ ConfirmHost, Toaster                 (outside the boundary, always mounted)
  └─ ErrorBoundary
     └─ Suspense fallback=<LoadingSpinner/>   (root boundary)
        └─ Routes
           ├─ public:      /login, /unauthorized, /shared/:token, /, *
           ├─ auth-only:   /assessment/:sessionId, /reviewer/blueprints/:id   (no shell)
           └─ layout route (pathless): <ProtectedRoute><AppLayout/></ProtectedRoute>
                └─ 44 child routes, each guard(path, <Page/>) = <ProtectedRoute routePath=path>
```

- `AppRoutes.jsx:82-166`: the router, the hosts, the boundary, `Suspense` and `Routes`.
- `AppRoutes.jsx:100-104`: the single **pathless layout route**. Its element is `ProtectedRoute` (no props) wrapping `AppLayout`, and `AppLayout` renders the child route through `<Outlet />` (`AppLayout.jsx:1278`).
- `AppRoutes.jsx:78`: `guard(path, element)` wraps each child in `<ProtectedRoute routePath={path}>`, which is the per-route role check.

So access is checked at **two levels** inside the shell: (1) the layout's `ProtectedRoute` checks sign-in and user loading, and (2) each child's `ProtectedRoute routePath` checks the role against `ROUTE_ROLES`.

### 2. Route table

**VERIFIED** from `AppRoutes.jsx:89-162` and `routeAccess.js:21-81`. There are 51 `<Route path>` entries plus 1 pathless layout route. "Shell" means the page renders inside `AppLayout` (sidebar and topbar).

#### Outside the shell

| Path | Page component | Guard | Shell | Loading | Line |
|---|---|---|---|---|---|
| `/login` | `Login` | none (public) | no | **eager** | 89 |
| `/unauthorized` | `Unauthorized` | none (public) | no | lazy | 90 |
| `/assessment/:sessionId` | `AssessmentShell` | `ProtectedRoute` (sign-in only) | no (full screen) | lazy | 93-97 |
| `/shared/:token` | `SharedReportViewer` (named export of `ShareReport.jsx`) | none (public) | no | lazy | 152 |
| `/reviewer/blueprints/:id` | `BlueprintEndorsement` | `ProtectedRoute` (sign-in only) | no | lazy | 155-159 |
| `/` | `RootGate`: signed in → `<Navigate to="/dashboard">`; otherwise renders `Login` | none | no | eager | 22-26, 161 |
| `*` | `NotFound` | none | no | lazy | 162 |

#### Inside the shell (`guard(path, …)`, role checked against `ROUTE_ROLES`)

| Path | Page component (`src/pages/…`) | Allowed roles | Line |
|---|---|---|---|
| `/dashboard` | `Dashboard/DashboardRouter` | any signed-in user | 105 |
| `/assessments` | `Dashboard/CandidateDashboard` | candidate, admin | 106 |
| `/admin/item-banks` | `Admin/ItemBankUpload/ItemBankUpload` | admin | 107 |
| `/admin/item-explorer` | `Admin/ItemExplorer/ItemExplorer` | admin | 108 |
| `/admin/forms` | `Admin/FormBuilder/FormBuilder` | admin | 109 |
| `/admin/sessions` | `Admin/Sessions/Sessions` | admin, assessor | 110 |
| `/admin/sessions/:sessionId` | `Admin/Sessions/SessionDetail` | admin, assessor | 111 |
| `/admin/session-forms/:id` | `Admin/SessionFormEditor/SessionFormEditor` | admin, assessor | 112 |
| `/admin/assessments` | `Admin/AssessmentManagement/AssessmentManagement` | admin | 113 |
| `/admin/assessment-agent` | `Admin/AssessmentAgent/AssessmentAgent` | admin | 114 |
| `/admin/governance` | `Admin/Governance/Governance` | admin, governance | 115 |
| `/admin/scoring` | `Admin/ScoringDashboard/ScoringDashboard` | admin | 116 |
| `/admin/qc` | `Admin/QCDashboard/QCDashboard` | admin, assessor | 117 |
| `/admin/context-form` | `Admin/ContextForm/ContextForm` | admin | 118 |
| `/admin/blueprints` | `Admin/BlueprintList/BlueprintList` | admin, assessor, manager, governance | 119 |
| `/admin/blueprints/:id/history` | `Admin/BlueprintHistory/BlueprintHistory` | admin, assessor, manager, governance | 120 |
| `/admin/blueprints/:id/advanced` | `Admin/BlueprintEditor/BlueprintEditor` | admin, assessor, manager, governance | 121 |
| `/admin/blueprints/:id` | `Admin/BlueprintEditor/QuickBlueprintEdit` | admin, assessor, manager, governance | 122 |
| `/reports` | `Reports/ReportList` | admin, assessor, manager, governance, candidate (**not** analytics) | 123 |
| `/reports/:sessionId/:audience` | `Reports/ReportViewer` (plus an in-page audience guard, §4.5) | same as `/reports` | 124 |
| `/admin/analytics` | `Analytics/AnalyticsDashboard` | admin, analytics | 125 |
| `/admin/domain6` | `Admin/DomainSixCompute/DomainSixCompute` | admin | 126 |
| `/admin/role-fit` | `Admin/RoleFitCompute/RoleFitCompute` | admin | 127 |
| `/admin/users` | `Admin/UserManagement/UserManagement` | admin | 128 |
| `/candidates` | `Candidates/CreateCandidate` | admin, assessor | 129 |
| `/settings` | `Settings/Settings` | any signed-in user | 130 |
| `/profile` | `Profile/Profile` | any signed-in user | 131 |
| `/coach` | `Coach/AICoach` | candidate, assessor, admin | 132 |
| `/admin/control-grid` | `ControlGrid/ControlGrid` | admin | 133 |
| `/admin/agent-intake` | `Admin/AgentIntake/AgentIntake` | admin, assessor | 134 |
| `/role-fit/:sessionId/:blueprintId` | `Reports/RoleFitSection` | admin, governance, manager | 135 |
| `/help` | `Help/HelpCenter` | any signed-in user | 136 |
| `/norms` | `Norms/NormsViewer` | admin, governance | 137 |
| `/notifications` | `Notifications/NotificationsCenter` | any signed-in user | 138 |
| `/onboarding` | `Onboarding/OnboardingWizard` | admin | 139 |
| `/compare` | `Compare/CompareCandidates` | admin, assessor | 140 |
| `/interview-guide` and `/interview-guide/:sessionId` | `InterviewGuide/InterviewGuide` (same component) | admin, assessor | 141-142 |
| `/dev-plan` and `/dev-plan/:sessionId` | `DevPlan/DevelopmentPlan` (same component) | admin, assessor | 143-144 |
| `/cohort` | `Cohort/CohortAnalytics` | admin, assessor | 145 |
| `/share` and `/share/:sessionId` | `Share/ShareReport` (same component) | admin, manager | 146-147 |
| `/admin/audit` | `Admin/AuditTrail/AuditTrail` | admin | 148 |

**VERIFIED, summary counts:**

- 44 routes inside the shell, 7 outside.
- 5 shell routes are open to any signed-in user (`ROUTE_ROLES` value `null`): `/dashboard`, `/profile`, `/settings`, `/notifications`, `/help`. Two routes outside the shell need sign-in but have no role check: `/assessment/:sessionId` and `/reviewer/blueprints/:id`.
- 4 routes are fully public: `/login`, `/unauthorized`, `/shared/:token`, `*`. `/` is public for anonymous visitors.
- `ROUTE_ROLES` has **46 keys**: the 44 guarded shell paths plus `/assessment/:sessionId` and `/reviewer/blueprints/:id`. Those two keys are never consulted, because their routes use `ProtectedRoute` without `routePath` (`AppRoutes.jsx:94, 156`). Both values are `null`, so behaviour is the same, but the entries are dead configuration (issue R6).

#### Route matching

**VERIFIED (React Router semantics, declarative mode):** React Router 6/7 ranks routes by specificity, so the order of `<Route>` elements does not matter. `/admin/blueprints/:id/history`, `/admin/blueprints/:id/advanced` and `/admin/blueprints/:id` therefore coexist without conflict (`AppRoutes.jsx:120-122`). There are no index routes and no nested `<Routes>`. The only nesting is the pathless layout route. Any URL with no match, for example `/admin` or `/reports/123` (one segment), falls through to `*` → `NotFound`.

### 3. Eager compared with lazy loading

**VERIFIED** (`AppRoutes.jsx:1-74`):

- **Eager** (in the main bundle): `Login` (`:12`, commented "critical for first paint"), `RootGate`, `AppLayout`, `ProtectedRoute`, `LoadingSpinner`, `ErrorBoundary`, `ConfirmHost`, `Toaster`, and through `AppLayout` also `navConfig`, `NotificationBell`, `LanguageSwitcher`, `Starfield` and `useTheme`.
- **Lazy**: 46 `React.lazy()` constants (`:29-74`), one chunk per page module. `SharedReportViewer` reuses the `ShareReport` chunk through `.then(m => ({ default: m.SharedReportViewer }))` (`:72`).
- **Second-level lazy loading:** `DashboardRouter` lazy-loads one of 6 role dashboards (`DashboardRouter.jsx:7-14`) behind its own `Suspense` (`:21-23`). Per its comment, this is so "a candidate never downloads the admin dashboard (recharts, framer-motion)".
- **Chunk-load failure recovery:** `main.jsx:9-23` listens for `vite:preloadError` and reloads the page once. A `sessionStorage` key `preload-error-reload-at` stops it reloading again within 10 s; after that the error reaches the root `ErrorBoundary`.

### 4. Route permissions

#### 4.1 `canAccess(role, path)`, `routeAccess.js:87-92`. VERIFIED

1. If `path` is not a key of `ROUTE_ROLES`, return **false** (default-deny).
2. If the value is `null`, any signed-in user is allowed.
3. Otherwise check the role. A role outside `KNOWN_ROLES` (`admin`, `assessor`, `manager`, `governance`, `analytics`, `candidate`, `:11-13`) is **treated as `candidate`**. That covers a missing role, the legacy `user` role, and any unexpected string.

The key is the **route pattern** (for example `/admin/blueprints/:id`), not the concrete URL. `guard()` passes the same literal string that is used as the `path=` prop, so the two must be kept in sync by hand. The file header says so (`routeAccess.js:4`), and `routeAccess.test.js:10-23, 86-89` enforces it with a hard-coded list of every protected path.

#### 4.2 `ProtectedRoute` decision order, `ProtectedRoute.jsx:11-53`. VERIFIED

| Condition | Result |
|---|---|
| `!isAuthenticated` (no token in the store) | `<Navigate to="/login" replace />` (`:15-17`). **The current URL is not kept**, so there is no `?next=`. |
| `!user && userLoadError` | An inline "load failed" message with a Retry button that calls `fetchUser()` (`:20-33`) |
| `!user` (still loading) | A full-screen centred `LoadingSpinner` (`:36-42`) |
| `allowedRoles` given and the role is not in it | `<Navigate to="/unauthorized" replace />` (`:45-47`). **The prop is never passed anywhere.** |
| `routePath` given and `!canAccess(role, routePath)` | `<Navigate to="/unauthorized" replace />` (`:48-50`) |
| otherwise | renders `children` |

Inside the shell, the layout-level `ProtectedRoute` has already waited for `user`, so the inner `guard()` instance only performs the role check.

#### 4.3 Hiding a nav item compared with blocking the URL. VERIFIED

- **The sidebar does not call `canAccess`.** It renders a fixed list per role from `navConfig.js` (§6). Nothing filters it at runtime.
- **The URL block is the router guard.** Typing a URL the role may not open → `/unauthorized`, whether or not the item is in the sidebar. `AppRoutes.guard.test.jsx:27-51` tests this: a candidate typing `/admin/users`, analytics opening `/reports`, a manager opening `/candidates`.
- **Consistency is enforced by a test**, not at runtime. `routeAccess.test.js:91-98` asserts that every sidebar link for each role passes `canAccess`, and that every link in `ADMIN_NAV` and `ADMIN_BOTTOM` passes for admin.
- `routeAccess.js:5-6` states that this is "UX and defence in depth only — the backend must still check roles". Backend enforcement is not verifiable from this repo.

#### 4.4 Routes that need sign-in but have no explicit role restriction. VERIFIED

`/dashboard`, `/profile`, `/settings`, `/notifications`, `/help` (`null` in `ROUTE_ROLES`), plus `/assessment/:sessionId` and `/reviewer/blueprints/:id` (no `routePath` at all). For the last two, the comment at `AppRoutes.jsx:154` says "any authenticated user can be a reviewer". Whether a specific user may open a specific session or blueprint is left to the page or the backend; it is UNVERIFIED here.

#### 4.5 In-page guards beyond the router. VERIFIED

- `ReportViewer.jsx:1252-1262` checks the `:audience` param against `allowedAudiencesForRole` (`lib/reportAudience.js:15-33`):
  - no allowed audiences (analytics) → `/unauthorized`;
  - an audience the role may not open → `<Navigate replace>` to the role's default audience.

  It runs before the page fetches anything.
- `BlueprintList.jsx:130` (`canManageLifecycle`, admin and governance) hides lifecycle actions. That is in-page action gating, not routing.

#### 4.6 How unauthorized access looks to the user. VERIFIED

`/unauthorized` is rendered **outside the shell** (`AppRoutes.jsx:90`) as a full-screen card (`Unauthorized.jsx:8-14`) with one "go home" link to `/dashboard`. `replace` is used, so Back does not return to the forbidden URL. The page shows no reason and no "sign in as someone else" option.

### 5. Layout architecture (`AppLayout.jsx`)

#### 5.1 Responsibilities. VERIFIED

`AppLayout` (`:590-1283`) is the authenticated shell. It renders:

1. a root flex container whose classes depend on theme and route (`app-ds`, `zedny-theme`, `deep-space`) (`:692`), plus `<Starfield/>` in dark mode outside report routes (`:694`);
2. a scoped `<style>` block with the responsive rules (`:697-734`);
3. a mobile overlay (`:736-747`) and a skip-to-content link (`:749-769`);
4. **the sidebar** `<aside class="app-sidebar">` (`:771-1102`), containing:
   - the logo link to `/dashboard` (`:800-848`);
   - the fold button (`:850-877`);
   - the `<nav>` of role items (`:892-943`);
   - the admin-only bottom links (`:945-975`);
   - the user card linking to `/profile`, and a Sign-out button that calls `logout` (`:977-1100`);
5. **`<main>`** (`:1105-1280`), containing the sticky **topbar** `<header class="app-topbar">` (`:1130-1256`) with:
   - the mobile menu button;
   - the current page label (`findLabelKey`);
   - the user name and a presence dot;
   - `LanguageSwitcher`, `NotificationBell` and `ThemeToggle`;
6. `<div id="main-content">` wrapping **`<Outlet />`** (`:1259-1279`).

There are no separate `Sidebar`, `Header` or `Topbar` components. All of these are inline in this one file, together with the local `NavGroup`, `NavLink`, `NavIcon`, `ThemeToggle` and icon components (`:16-560`).

**Route-specific layout switches**, keyed on `location.pathname` (VERIFIED):

- `isReportRoute = pathname.startsWith('/reports/')` (`:600`): no `app-ds` class, no starfield, different padding and height.
- `isIntakeRoute = pathname === '/admin/agent-intake'` (`:606`): a viewport-locked `<main>` (`height: 100vh; overflow: hidden`, `:1124`) and zero padding (`:1271`).

#### 5.2 What persists across navigation. VERIFIED (structure) / PARTIALLY VERIFIED (React reconciliation, not runtime-tested)

- Navigating **between two shell routes** keeps the same pathless layout route matched, so `ProtectedRoute` and `AppLayout` **stay mounted**. Only the `Outlet` content changes. The sidebar, the topbar, `NotificationBell` and their state persist.
- The page component **remounts** when the matched child route changes to a different page component.
- **Same component under two routes** (`/interview-guide` ↔ `/interview-guide/:sessionId`, `/dev-plan` ↔ `/dev-plan/:sessionId`, `/share` ↔ `/share/:sessionId`), or a param change on one route (`/admin/blueprints/1` → `/admin/blueprints/2`): React may keep the same instance, so pages must react to `useParams` changes. **UNVERIFIED at runtime** (concern P5).
- Navigating **out of the shell**, to `/assessment/:id`, `/reviewer/…`, `/unauthorized`, `/shared/…` or a 404, **unmounts `AppLayout`**. Coming back re-creates it. `collapsedPref` is restored from `localStorage`; `openGroups` is recomputed.

#### 5.3 Layout state. VERIFIED

| State | Source | Lines | Persistence |
|---|---|---|---|
| `collapsedPref` | `localStorage['nexus-sidebar-collapsed']` (`'1'` or `'0'`) | 631-633, 646-649 | Across reloads |
| `isNarrow` | `matchMedia('(max-width: 960px)')` plus a `change` listener | 634-644 | Live |
| `collapsed` (effective) | `collapsedPref && !isNarrow` | 645 | Derived |
| `mobileNavOpen` | `useState(false)`; reset to false on every `pathname` change | 653-657 | Per mount |
| Body scroll lock | `document.body.style.overflow = 'hidden'` while the drawer is open; restored on cleanup | 659-664 | Effect |
| `openGroups` (a `Set` of group codes) | Initialized on mount: for **admin only**, opens the group that contains the current path | 616-626, 666-680 | Per mount |
| `role` | `user?.role \|\| 'candidate'` | 597 | From `authStore` |
| Theme | `useTheme()` → `isDark` | 595-596 | `localStorage['nexus_theme']` (Task 3) |

### 6. Sidebar and navigation (`navConfig.js`)

#### 6.1 Configuration shape. VERIFIED

- Items are `{ type?: 'link' | 'group', labelKey, path?, code?, muted?, children? }`.
- `labelKey` resolves at render time to `admin:appLayout.nav.<labelKey>` (`navConfig.js:4-6`; `AppLayout.jsx:285, 683`). Icons are chosen by `labelKey` in `NavIcon` (`AppLayout.jsx:90`).
- **`ADMIN_NAV`** (`:9-54`) has 4 numbered links and 3 groups:
  - links (codes `01`–`04`): Create assessment, Sessions, Dashboard, Reports;
  - `05` Insights: Compare, Interview guide, Dev plan, Cohort;
  - `06` Advanced (`muted`), 12 items: blueprints, QC, scoring, analytics, coach, control grid, users, candidates, audit, and the context, domain 6 and role-fit overrides;
  - `07` Reference (`muted`): Norms, Help.
- **`ADMIN_BOTTOM`** (`:56-60`): Notifications, Settings, Profile.
- **`ROLE_NAV`** (`:62-106`) is a flat list per role:

| Role | Sidebar items |
|---|---|
| candidate | Dashboard, Assessments (`/assessments`), Reports, Profile |
| assessor | Dashboard, Create assessment, Assessments (`/admin/blueprints`), Sessions, Candidates, Reports, Insights group (Compare, Interview guide, Dev plan, Cohort), Profile |
| manager | Dashboard, Reports, Assessments (`/admin/blueprints`), Profile |
| governance | Dashboard, Assessments (`/admin/blueprints`), Governance, Profile |
| analytics | Dashboard, Analytics, Profile |
| admin | `ADMIN_NAV` plus `ADMIN_BOTTOM` (`AppLayout.jsx:907-975`) |

- **Role selection** (`AppLayout.jsx:598, 907, 927`): `isAdmin = role === 'admin'` → `ADMIN_NAV`; otherwise `ROLE_NAV[role] || ROLE_NAV.candidate`. An unknown or legacy role gets the candidate menu, which is consistent with `canAccess`.
- "Assessments" means **different pages for different roles**: `/assessments` for candidates, `/admin/blueprints` for staff.

#### 6.2 Routes with no sidebar entry. PARTIALLY VERIFIED (static string search; links built at runtime could be missed)

- **Admin:**
  - `/admin/item-banks` and `/admin/forms` are linked only from the admin dashboard quick actions (`Dashboard.jsx:1098-1099`);
  - `/admin/governance` is linked from `GovernanceDashboard.jsx:121`;
  - `/admin/item-explorer`, `/admin/assessments`, `/admin/assessment-agent` (hidden on purpose, `navConfig.js:52-53`), `/onboarding` and `/share` have **no in-app link found**.
- **Non-admin roles:** no sidebar link to `/settings`, `/help` or `/notifications`, although all are allowed. `/notifications` is reachable through `NotificationBell` (`NotificationBell.jsx:169`), and `/help` from `OnboardingWizard.jsx:186`, an admin-only page.
  - `/coach` is allowed for candidate and assessor but is in neither of their menus.
  - `/share` is allowed for manager, but no link to it was found.
- **No in-app link found:** `/reviewer/blueprints/:id` and `/role-fit/:sessionId/:blueprintId`. These are probably reached from e-mails or notifications; UNVERIFIED.

#### 6.3 Active item detection. VERIFIED

- A link is active when `pathname === item.path`, an **exact string match** (`AppLayout.jsx:488, 434`). The active link gets `aria-current="page"` and a pressed style.
- A group header is highlighted when any child matches exactly (`:284`).
- **Consequence:** detail routes highlight nothing. For example `/admin/sessions/123`, `/admin/blueprints/7`, `/reports/1/admin`, `/interview-guide/9`, and also a trailing-slash URL.
- The topbar label, `findLabelKey` (`:565-585`), uses the same exact match. **For non-admin roles it does not search group children** (`:579-580`, `items.find` on the top level only). On `/compare` the assessor's Insights item is highlighted, but the topbar shows the default label (`appLayout.defaultPageLabel`).
- Links are plain `<Link>` from `react-router-dom` in a local component named `NavLink`. It is not React Router's `NavLink`, and it does not use `useMatch` or `useResolvedPath`.

#### 6.4 Collapse and expand. VERIFIED

- On desktop, the fold button (`:850-877`, `aria-expanded`) toggles the rail between **248 px and 88 px** (`:775`), with a CSS width transition, and persists the choice to `localStorage`.
- In the collapsed rail, labels and codes are hidden and links show icons only with a `title` tooltip. A group becomes an icon button that **expands the rail and opens that group** (`expandAndOpenGroup`, `:676-680`; `NavGroup` `:290-313`).
- Groups toggle with `aria-expanded` and `aria-controls` (`:343-344`).

#### 6.5 Responsive behaviour. VERIFIED (CSS and code); visual result UNVERIFIED

| Viewport | Behaviour | Evidence |
|---|---|---|
| > 960 px (desktop) | Sticky full-height sidebar (`position: sticky; height: 100vh`), collapsible rail, menu button hidden | `:771-787, 733` |
| ≤ 960 px (tablet and mobile) | The sidebar becomes a **fixed slide-in drawer**: `translateX(-105%)`, or `+105%` in RTL so it slides from the reading start. The fold button is hidden and the collapse preference is ignored. A fixed 44 px menu button appears. A blurred overlay closes the drawer on click. Body scroll is locked. Page padding drops to 20 px, and grid and glass-card columns are forced to 1. | `:698-720, 736-747, 1144-1182, 645, 659-664` |
| ≤ 600 px (small phones) | The topbar hides the page label, the user name and the presence dot | `:721-731` |

- There is **no separate tablet breakpoint**: 960 px is the only drawer threshold.
- The drawer closes automatically on route change (`:657`).
- **No Escape-key handling and no focus trap** were found in `AppLayout.jsx`; a search for `Escape`, `keydown` and `focus(` found nothing (concern P4).
- RTL drawer direction and the class-based selector are covered by `AppLayout.rtl.test.jsx:29-66`.

#### 6.6 Navigation-related hooks and components. VERIFIED

`useLocation` is used in `AppLayout` and `Login`. 19 non-test files use `useNavigate` for imperative navigation after actions; 12 use `useParams`; 3 use `useSearchParams` (`useFilters`, Task 3). Two non-router redirects exist: `window.location.href = '/login'` in `lib/http.js:117, 127` (refresh failure) and in `authStore.js:81` (logout). They are full page reloads.

### 7. Loading and navigation behaviour

#### 7.1 Suspense boundaries. VERIFIED

| Boundary | Location | Fallback | Covers |
|---|---|---|---|
| Root | `AppRoutes.jsx:87-164`, **above** `Routes` and therefore above `AppLayout` | `<LoadingSpinner />` (`py-20` block, not full-screen centred) | Every lazy page |
| Dashboard | `DashboardRouter.jsx:21-23`, **inside** the shell | `<LoadingSpinner />` | The role dashboard chunk only |
| `ProtectedRoute` (not Suspense) | `ProtectedRoute.jsx:36-42` | Full-screen centred `LoadingSpinner` | Waiting for `/auth/me` |

There is no `Suspense` around `<Outlet />` in `AppLayout`.

#### 7.2 Does the shell stay visible while a lazy page loads? PARTIALLY VERIFIED

This is the answer to the Task 3 open question P2. It is derived from library source and React semantics and was not observed in a browser.

- **In-app navigation (link or `navigate()`) keeps the shell, with no spinner.** The installed `BrowserRouter` wraps every location update in `React.startTransition`, unless the prop `unstable_useTransitions === false` is passed, and it is not (`node_modules/react-router/dist/development/chunk-QFMPRPBF.mjs:10069-10079`). When an update inside a transition suspends on an already-visible boundary, React **keeps showing the previous screen** instead of the fallback. So the old page, sidebar included, stays on screen until the new chunk arrives, and then switches.
  - There is **no pending indicator**: declarative mode has no `useNavigation`, and the app adds none. On a slow network a click can appear to do nothing.
  - `useLocation()` keeps returning the old path until the new chunk arrives, so the active highlight also updates late.
- **First load or hard refresh of a shell URL: the shell is hidden.** The initial render is not a transition. When the user finishes loading (a Zustand update, not a transition) and the lazy page suspends, the nearest boundary is the root one **above** `AppLayout`. The sequence is:
  1. a full-screen spinner from `ProtectedRoute`;
  2. the root spinner, with no sidebar;
  3. the shell and the page.
- **`/dashboard` is a partial exception.** Once the `DashboardRouter` chunk is loaded, the role-specific dashboard suspends on the **newly mounted** local boundary. React shows the fallback of a new boundary even inside a transition, so the shell with a spinner is visible. This matches the comment at `DashboardRouter.jsx:19`.

**Discrepancy note:** [03-application-architecture.md](03-application-architecture.md) lists P2 ("root Suspense may hide the sidebar") as UNVERIFIED. The finding above narrows it: hidden on first load and refresh, kept during in-app navigation. That file was not edited in this task (it is outside the files Task 4 may change), so this file holds the refined finding.

#### 7.3 Redirects. VERIFIED

| Trigger | Redirect | Where |
|---|---|---|
| `/` while signed in | `/dashboard` (replace) | `AppRoutes.jsx:24` |
| `/` while anonymous | renders `Login` at `/`, with no redirect | `AppRoutes.jsx:25` |
| `/login` while signed in | **no redirect**: the login form is shown | `AppRoutes.jsx:89` |
| Protected URL while anonymous | `/login` (replace), **deep link lost** | `ProtectedRoute.jsx:16` |
| Role not allowed | `/unauthorized` (replace) | `ProtectedRoute.jsx:46, 49` |
| Report audience not allowed | the role's default audience, or `/unauthorized` | `ReportViewer.jsx:1258-1260` |
| After login | `?next=` if it is a safe in-app path, otherwise `/dashboard` | `Login.jsx:12-16` (Task 3) |
| Refresh-token failure or logout | `window.location.href = '/login'` (full reload, no `next`) | `http.js:117, 127`; `authStore.js:81` |

**Deep links:** the only code that produces `?next=` is the sign-in prompt on the public shared-report viewer (`ShareReport.jsx:379`, `next=/shared/<token>`). A signed-out user opening any protected bookmark lands on `/dashboard` after login.

#### 7.4 Wildcard and not-found. VERIFIED

`*` → `NotFound` (`AppRoutes.jsx:162`) is rendered **outside the shell**, for signed-in and anonymous users alike. It is a full-screen "404" with a link to `/dashboard`, and for anonymous users that link then redirects to `/login`. There are no nested catch-alls, so an unknown sub-path such as `/admin/foo` gets the same bare 404 with no sidebar.

#### 7.5 Navigation-related error handling. VERIFIED

- A render error in any page, or a chunk that still fails after the one automatic reload, hits the **single root `ErrorBoundary`** (`AppRoutes.jsx:86`). That boundary sits above the shell, so the sidebar disappears too, and it does not reset on navigation (Task 3, C3).
- There are no route-level `errorElement`s, because they are not available in declarative mode.
- No scroll reset on navigation was found: there is no `ScrollRestoration` and no `window.scrollTo` in the layout or router. The window is the scroll container, because the sidebar is sticky and `<main>` is not a scroller. A page opened after scrolling may therefore start part-way down. This is UNVERIFIED at runtime (P6).

### 8. Role-based dashboard navigation. VERIFIED

- Every role lands on **`/dashboard`**: from `RootGate`, the default after login (`nextPath`), the logo link, and the links on the 404 and unauthorized pages.
- **The source of truth for which dashboard is shown is `ROLE_DASHBOARDS` in `src/pages/Dashboard/DashboardRouter.jsx:7-14`:**

| Role | Dashboard module |
|---|---|
| admin | `Dashboard.jsx` |
| candidate | `CandidateDashboardHome.jsx` |
| assessor | `AssessorDashboard.jsx` |
| manager | `ManagerDashboard.jsx` |
| governance | `GovernanceDashboard.jsx` |
| analytics | `AnalyticsDashboardMini.jsx` |

- **A missing or unexpected role** falls back to `ROLE_DASHBOARDS.candidate` (`:18`). That gives the candidate home, the same fallback as `canAccess` (`routeAccess.js:91`), `ROLE_NAV` (`AppLayout.jsx:927`), `reportAudience` (`reportAudience.js:25`) and the role badge (`AppLayout.jsx:689`, which shows the raw role string as its fallback label).
- **The role model is spread over four per-role tables** that must be kept in step by hand: `ROUTE_ROLES`, `ROLE_NAV`/`ADMIN_NAV`, `ROLE_DASHBOARDS` and `reportAudience.POLICY`. Only the routes ↔ nav pair is cross-checked by a test (concern P1).
- The `/dashboard` route itself is `null` (any signed-in user), so there is no redirect per role. The URL is the same for everyone and the component switches.
- `/assessments` (`CandidateDashboard`) is a different page from the candidate's `/dashboard` (`CandidateDashboardHome`).

### 9. Confirmed issues (VERIFIED from code)

| # | Severity | Issue | Evidence |
|---|---|---|---|
| R1 | Medium | **In-app actions lead to `/unauthorized` for roles allowed on the source page.** `BlueprintList` (allowed for manager and governance) always shows **"+ New blueprint"** → `/admin/agent-intake`, and the **Assign** row action (approved or validated rows) → `/admin/sessions`. Both are admin and assessor only, and neither control is role-gated. | `BlueprintList.jsx:155-164, 245-246, 265`; `routeAccess.js:36-37` |
| R2 | Low | `ReportList` empty-state action "Go to Assessments" → `/assessments` (candidate and admin only) is shown to assessor, manager and governance as well. | `ReportList.jsx:120-126`; `routeAccess.js:33` |
| R3 | Low | **The deep link is lost on the way to login.** `ProtectedRoute` redirects to `/login` without `?next=`, and so do the hard redirects in `http.js` and `authStore`. `/login` does not redirect signed-in users. (Same as Task 3 C8.) | `ProtectedRoute.jsx:16`; `AppRoutes.jsx:89`; `http.js:117, 127` |
| R4 | Low | Active-link and topbar-label matching is an exact `pathname` comparison. Detail and parameterised routes highlight nothing. For non-admin roles, `findLabelKey` ignores group children, so the assessor's Insights pages show the default topbar label. | `AppLayout.jsx:284, 434, 488, 565-585` |
| R5 | Low | `/unauthorized` and `*` render outside the shell, so a signed-in user loses the sidebar and gets only a "go to dashboard" link. | `AppRoutes.jsx:90, 162` |
| R6 | Low | **Dead configuration:** the `ROUTE_ROLES` keys `/assessment/:sessionId` and `/reviewer/blueprints/:id` are never consulted, and the `allowedRoles` prop of `ProtectedRoute` is never passed. The comment at `AppRoutes.jsx:154` mentions an "admin-only wrapper" that no longer exists. | `AppRoutes.jsx:94, 154-156`; `routeAccess.js:27-28`; `ProtectedRoute.jsx:9, 45` |
| R7 | Low | Allowed routes with no navigation path for that role: `/settings`, `/help` and `/coach` for non-admins; `/share` for managers; several admin pages (§6.2). | `navConfig.js:62-106` |
| R8 | Low | The route path is written twice per route, once in `path=` and once in `guard('…')`, and again in `ROUTE_ROLES`. A typo in either `guard` string denies the route (fail-safe), and only the hard-coded list in a test catches drift. | `AppRoutes.jsx:105-148`; `routeAccess.test.js:10-23` |

### 10. Potential concerns (not confirmed as defects)

| # | Concern | Status |
|---|---|---|
| P1 | Four separate per-role tables (`ROUTE_ROLES`, nav, `ROLE_DASHBOARDS`, `reportAudience`); only routes ↔ nav is cross-tested | VERIFIED structure; risk is a judgement |
| P2 | During in-app navigation to an unloaded chunk there is no visual feedback (the transition keeps the old page) | PARTIALLY VERIFIED (§7.2) |
| P3 | On first load or refresh the root `Suspense` hides the shell until the page chunk arrives (a three-step loading sequence) | PARTIALLY VERIFIED (§7.2) |
| P4 | The mobile drawer has no Escape-to-close and no focus trap; the skip link targets `#main-content` | VERIFIED absent; the accessibility impact is UNVERIFIED |
| P5 | The same component on two routes, or param-only changes, may keep stale page state if a page does not react to `useParams` | UNVERIFIED |
| P6 | No scroll reset on route change | UNVERIFIED at runtime |
| P7 | All layout markup and nav components (1,283 lines) live in one file. Responsive overrides use attribute selectors on inline styles (`main [style*="padding: 32px 40px"]`, `:714-715`), which break silently if a page changes its padding value. | VERIFIED code; maintainability judgement |
| P8 | `/assessment/:sessionId` and `/reviewer/blueprints/:id` rely entirely on the page or backend for per-record authorization | UNVERIFIED (backend not available) |

## Important code references

- `src/routes/AppRoutes.jsx:22-26`: `RootGate`
- `src/routes/AppRoutes.jsx:29-74`: 46 lazy page imports
- `src/routes/AppRoutes.jsx:78`: `guard()`
- `src/routes/AppRoutes.jsx:82-166`: the router tree; layout route at `:100-149`
- `src/routes/routeAccess.js:11-19`: role groups; `:21-81` `ROUTE_ROLES`; `:87-92` `canAccess`
- `src/components/layout/ProtectedRoute.jsx:15-52`: guard decision order
- `src/components/layout/navConfig.js:9-54, 56-60, 62-106`: `ADMIN_NAV`, `ADMIN_BOTTOM`, `ROLE_NAV`
- `src/components/layout/AppLayout.jsx:281` `NavGroup`, `:486` `NavLink`, `:565` `findLabelKey`, `:590` `AppLayout`, `:616-680` layout state, `:697-734` responsive CSS, `:771` sidebar, `:1105` main, `:1130` topbar, `:1278` `Outlet`
- `src/pages/Dashboard/DashboardRouter.jsx:7-18`: role → dashboard
- `src/pages/Reports/ReportViewer.jsx:1252-1262`: audience guard; `src/lib/reportAudience.js:15-33` policy
- `src/main.jsx:9-23`: chunk-error reload
- `src/routes/__tests__/routeAccess.test.js:86-98`: the route and nav parity tests

## Practical guide: where to look

| Task | Files to touch or read |
|---|---|
| **Add a new page** | (1) Create it under `src/pages/<Area>/`. (2) Add a `lazy()` import and a `<Route path="/x" element={guard('/x', <X/>)} />` inside the layout route in `AppRoutes.jsx`. (3) Add `'/x': [...roles] \| null` to `ROUTE_ROLES`; **without it the route is denied to everyone**. (4) Add `'/x'` to `APP_ROUTE_PATHS` in `routeAccess.test.js`. (5) Optionally add a sidebar item in `navConfig.js` with a `labelKey`, plus translations under `admin:appLayout.nav.*` in **both** `en` and `ar`, and an icon case in `NavIcon` (`AppLayout.jsx:90`). |
| A full-screen page without the shell | Put the `<Route>` outside the layout route and wrap it in `<ProtectedRoute routePath="/x">`, so the role is actually checked (the existing two routes omit `routePath`). |
| Change who can open a page | `routeAccess.js` (`ROUTE_ROLES`), then the matching `ROLE_NAV` entries, then `routeAccess.test.js`. For reports also check `lib/reportAudience.js`. |
| Change a role's landing dashboard | `ROLE_DASHBOARDS` in `pages/Dashboard/DashboardRouter.jsx` |
| Change sidebar items or order | `navConfig.js`. The parity test fails if you add a link the role cannot open. |
| A link is not highlighted | Exact match in `AppLayout.jsx:434, 488`. Parameterised paths never match. |
| The topbar shows the default title | `findLabelKey` (`AppLayout.jsx:565-585`): the path is not in that role's nav, or it is in a non-admin group |
| Responsive or drawer bugs | `AppLayout.jsx:697-747` (scoped CSS; 960 and 600 px), `:634-664` (state), `AppLayout.rtl.test.jsx` |
| "I keep getting /unauthorized" | The `ProtectedRoute` order (§4.2), then `canAccess` (unknown role → candidate; a path missing from `ROUTE_ROLES` → deny), then the `guard('…')` string spelling, then the in-page guards (`ReportViewer`) |
| Infinite spinner after login | `ProtectedRoute.jsx:36-42` (`user` never set), `authStore.fetchUser` (Task 3) |
| A blank or crashed screen after a deploy | `main.jsx:9-23` (`vite:preloadError`), the root `ErrorBoundary` |
| Login redirect target | `Login.jsx:12-16` (`nextPath`), `ProtectedRoute.jsx:16` |

## Dependencies and relationships

- Bootstrap, providers, boundaries and the auth store: [03-application-architecture.md](03-application-architecture.md)
- Folder locations and the route → page file map: [02-folder-structure.md](02-folder-structure.md)
- Role semantics, token handling and backend enforcement: [05-authentication-and-permissions.md](05-authentication-and-permissions.md) (phase 05)
- What each page does: [06-features-inventory.md](06-features-inventory.md)
- Nav label translations and RTL drawer details: [11-i18n-and-rtl.md](11-i18n-and-rtl.md)
- Chunk sizes and loading performance: [13-performance-audit.md](13-performance-audit.md)

```mermaid
flowchart TD
  URL[URL change] --> R{Routes match}
  R -->|/login, /unauthorized, /shared/:token, *| PUB[Public page, no shell]
  R -->|/| RG{RootGate: signed in?}
  RG -->|yes| D[/dashboard/]
  RG -->|no| LOGIN[Login]
  R -->|/assessment/:id, /reviewer/blueprints/:id| PA[ProtectedRoute, sign-in only] --> FS[Full-screen page]
  R -->|shell route| L1[ProtectedRoute: signed in? user loaded?]
  L1 -->|no token| TOLOGIN[Navigate /login]
  L1 -->|loading| SPIN[Full-screen spinner]
  L1 -->|load error| RETRY[Retry screen]
  L1 -->|ok| LAYOUT[AppLayout: sidebar + topbar]
  LAYOUT --> OUT[Outlet]
  OUT --> L2{guard: canAccess role, path}
  L2 -->|denied or unknown path| UNAUTH[Navigate /unauthorized]
  L2 -->|allowed| PAGE[Lazy page]
```

```mermaid
sequenceDiagram
  participant U as User
  participant BR as BrowserRouter
  participant R as React
  participant S as Root Suspense
  U->>BR: click Link to an unloaded page
  BR->>R: startTransition(setLocation)
  R->>R: render new route, lazy page suspends
  Note over R,S: transition: keep current screen (shell + old page), no fallback
  R-->>U: new page and shell once the chunk resolves
  Note over U,S: hard refresh instead: no transition, so the root fallback replaces the whole tree (no shell)
```

## Unresolved questions

- [ ] Should managers and governance see "+ New blueprint" and **Assign** on `BlueprintList`, or should those controls be role-gated (R1)? Or should those routes open to them?
- [ ] Should `ProtectedRoute` keep the deep link as `?next=`, and should `/login` redirect signed-in users (R3)?
- [ ] Should `/unauthorized` and `*` render inside the shell for signed-in users (R5)?
- [ ] Should non-admin roles get sidebar entries for Settings, Help and Coach? Is `/share` meant to be reachable for managers (R7)?
- [ ] Are `/admin/item-explorer`, `/admin/assessments`, `/admin/assessment-agent` and `/onboarding` still in use, or are they leftovers?
- [ ] How do users reach `/reviewer/blueprints/:id` and `/role-fit/:sessionId/:blueprintId` (e-mail, notification)? Does the backend enforce per-record access there?
- [ ] Runtime check: confirm the §7.2 loading behaviour (shell kept during in-app navigation, hidden on refresh), whether scroll position carries over between pages, and whether same-component route switches keep stale state.
- [ ] Should the per-role tables (routes, nav, dashboards, report audiences) be derived from one role model or cross-tested (P1)?

## Verification status

| Section | Status | Last checked |
|---|---|---|
| Route table, hierarchy, eager and lazy split | VERIFIED | 2026-11-18 |
| `ROUTE_ROLES` / `canAccess` / `ProtectedRoute` behaviour | VERIFIED | 2026-11-18 |
| Nav config, role menus, active detection, collapse | VERIFIED | 2026-11-18 |
| Responsive behaviour | VERIFIED (code); visual UNVERIFIED | 2026-11-18 |
| Layout persistence across navigation | VERIFIED (structure); same-component reuse UNVERIFIED | 2026-11-18 |
| Suspense or loading visibility (§7.2) | PARTIALLY VERIFIED (library source and React semantics; no runtime check) | 2026-11-18 |
| Redirects, 404, unauthorized handling | VERIFIED | 2026-11-18 |
| Role → dashboard mapping and fallback | VERIFIED | 2026-11-18 |
| Routes without nav links (§6.2) | PARTIALLY VERIFIED (static string search) | 2026-11-18 |
| Confirmed issues R1–R8 | VERIFIED | 2026-11-18 |
| Potential concerns P1–P8 | As labelled per row | 2026-11-18 |
