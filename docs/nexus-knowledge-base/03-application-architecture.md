# Application Architecture

> **Verification status:** VERIFIED for bootstrap, the provider and boundary layout, the HTTP client, the auth flow, the stores, error handling and the module dependency graph. PARTIALLY VERIFIED for app-wide data-flow conventions, which come from pattern counts plus a few representative files, not from reading every page. Items marked UNVERIFIED are called out where they appear.

## Purpose

Explain how the Nexus frontend starts up, how its parts are layered, how data and errors move between them, and how authentication and authorization are wired. This describes the **current** implementation; it does not propose a new architecture.

## Last verified date

2026-11-18. Branch `docs/nexus-knowledge-base-setup`, HEAD `6dff5d7`. `git diff e8614fe HEAD -- src` is empty, so `src/` is identical to the commit analyzed in Tasks 1 and 2. Analyzed in Task 3.

Line numbers below refer to this commit.

---

## 1. Executive summary

Nexus is a **client-rendered React 19 single-page app with no React Context providers**. Its architecture is deliberately thin.

- **Routing is the backbone.** One file (`src/routes/AppRoutes.jsx`) holds the whole route table, lazy-loads every page except Login, and wraps routes in a two-level guard. The first level checks that the user is signed in and their profile has loaded; the second checks the role against a deny-by-default table (`src/routes/routeAccess.js`).
- **Global state is small and lives in Zustand.** There are three stores: auth, toasts, and confirm dialogs. Everything else is local `useState` inside pages, the URL query string (filters), or `localStorage` (tokens and preferences).
- **There is no server-state layer** (no React Query or SWR, and no cache). Each page fetches its own data in `useEffect` and tracks `loading`, `error` and data by hand.
- **All authenticated HTTP goes through one axios instance** (`src/lib/http.js`). It attaches the JWT and silently refreshes it on a 401, with one shared refresh for concurrent failures. Requests are made either through resource modules in `src/api/` or directly from pages; both styles are common.
- **Errors are handled in layers:**
  - one root error boundary for render crashes;
  - a one-time automatic reload for failed lazy-chunk loads;
  - `translateError` and `errorDetail` to turn API errors into display text, enforced by an ESLint rule;
  - toasts or inline banners to show them.
- **The module graph has no import cycles:** 0 cycles across 191 non-test source files and 587 static import edges.

The main concerns are inconsistency, not structural flaws:

- two ways of calling the API;
- hand-written loading and error state in about 30 pages, with no caching or request cancellation;
- a single error boundary above the whole app shell;
- session state split between `localStorage` and Zustand, kept in sync by full-page redirects.

---

## 2. Application bootstrap (VERIFIED)

### Stage by stage

| # | Stage | What happens | Evidence |
|---|---|---|---|
| 1 | `index.html` | Static shell with `<div id="root">` and `<script type="module" src="/src/main.jsx">`. No external font or CDN dependency. | `index.html:11-12` |
| 2a | `main.jsx`: side-effect imports (run in import order) | 1. Latin fonts (`src/fonts/latin.js`). 2. Global CSS and Tailwind (`src/index.css`). 3. **i18next is initialized synchronously** with all translation JSON bundled in. The language comes from `localStorage.lang`, then the browser. | `src/main.jsx:3-5`, `src/i18n/index.js:50-71` |
| 2b | `main.jsx`: importing `App` | Loads the static import tree, including `AppRoutes`, `ProtectedRoute`, `useAuth` and `store/authStore.js`. **`authStore` reads `localStorage.nexus_token` while it loads**, so the store already knows whether a token exists before React renders. | `src/main.jsx:6`, `src/store/authStore.js:26` |
| 2c | `main.jsx`: chunk-failure recovery | Listens for `vite:preloadError` and reloads the page once. A 10-second `sessionStorage` guard (`preload-error-reload-at`) prevents a reload loop. | `src/main.jsx:16-23` |
| 2d | `main.jsx`: theme | `applyTheme(getStoredTheme())` sets the theme class **before** the first render, so the wrong theme never flashes. | `src/main.jsx:26` |
| 2e | `main.jsx`: render | `createRoot(#root).render(<StrictMode><App/></StrictMode>)` | `src/main.jsx:28-32` |
| 3 | `App.jsx` | `useEffect` on `i18n.language` sets `<html lang>` and `dir` (`rtl` for Arabic), and loads the Arabic fonts with a dynamic `import()` the first time Arabic is used. Then it renders `<AppRoutes/>`. | `src/App.jsx:8-20` |
| 4 | `AppRoutes.jsx` | `<BrowserRouter>` wraps `<ConfirmHost/>`, `<Toaster/>` and `<ErrorBoundary>`, which wraps `<Suspense fallback={<LoadingSpinner/>}>` and then `<Routes>`. | `src/routes/AppRoutes.jsx:82-166` |
| 5 | Guards | For a protected URL: no token sends the user to `/login`. A token but no user triggers `fetchUser()` (`GET /auth/me`) and shows a spinner. If the user fails to load for a non-auth reason, a retry screen appears. If the role is not allowed, the user goes to `/unauthorized`. Otherwise the page renders. | `src/components/layout/ProtectedRoute.jsx:15-52`, `src/hooks/useAuth.js:7-13` |

### Global configuration and providers

| Kind | What is set up | Where |
|---|---|---|
| React providers | **Only** `<StrictMode>` and `<BrowserRouter>`. There is no `I18nextProvider` (react-i18next uses the global instance registered by `initReactI18next`), no Context providers (0 files use `createContext` or `useContext`), and no query client. | `src/main.jsx:29`, `src/routes/AppRoutes.jsx:82`, `src/i18n/index.js:52` |
| Global singletons (loaded at import) | i18next instance; axios instance `api` with interceptors; Zustand stores; the `notificationsBus` subscriber set | `src/i18n/index.js`, `src/lib/http.js:42-132`, `src/store/*.js`, `src/lib/notificationsBus.js:14` |
| App-wide UI hosts | `ConfirmHost` and `Toaster`, placed **outside** the error boundary so they keep working even when the boundary is showing its error screen | `src/routes/AppRoutes.jsx:84-85` |

### Error and loading boundaries

| Boundary | Covers | Evidence |
|---|---|---|
| `ErrorBoundary` (the only one in the app) | All routes, including the `AppLayout` shell | `src/routes/AppRoutes.jsx:86-165`. It is the only `<ErrorBoundary` usage in non-test source. |
| Root `Suspense` | All lazy pages | `src/routes/AppRoutes.jsx:87` |
| `DashboardRouter` `Suspense` | The per-role dashboard chunk; the comment says it exists to "keep the sidebar on screen while the chunk loads" | `src/pages/Dashboard/DashboardRouter.jsx:19-24` |
| `SplineScene` `Suspense` | The 3D scene on the login page | `src/components/ui/spline-scene.jsx:6-15` |
| `ShareReport` `Suspense` | Present in `src/pages/Share/ShareReport.jsx` (not read in detail) | grep |
| `ProtectedRoute` spinner and retry screen | Waiting for `/auth/me` | `src/components/layout/ProtectedRoute.jsx:20-42` |

---

## 3. Component architecture (VERIFIED)

### Hierarchy

```
StrictMode
└─ App                         (lang/dir side effect)
   └─ AppRoutes
      └─ BrowserRouter
         ├─ ConfirmHost        (store-driven dialog)
         ├─ Toaster            (store-driven toasts)
         └─ ErrorBoundary
            └─ Suspense
               └─ Routes
                  ├─ /login, /unauthorized, /shared/:token, "/" (RootGate), *    ← unguarded
                  ├─ /assessment/:sessionId  → ProtectedRoute → AssessmentShell   ← full screen
                  ├─ /reviewer/blueprints/:id → ProtectedRoute → BlueprintEndorsement
                  └─ (layout route) ProtectedRoute → AppLayout
                        └─ <Outlet/> → guard(path) = ProtectedRoute(routePath) → Page
```

- **Layout route:** the parent `<Route>` has no `path`; its element is `<ProtectedRoute><AppLayout/></ProtectedRoute>` (`AppRoutes.jsx:100-104`). Its 43 child routes (`AppRoutes.jsx:105-148`) render inside `AppLayout`'s `<Outlet/>` (`src/components/layout/AppLayout.jsx:1278`). Because the layout stays mounted across navigations, persistent widgets such as `NotificationBell` (`AppLayout.jsx:1253`) keep their state.
- **Two guard levels:** the parent guard checks sign-in and user loading. Each child is wrapped by `guard(path, el)` (`AppRoutes.jsx:78`), which adds the role check through `canAccess`.
- **Role-polymorphic page:** `/dashboard` renders `DashboardRouter`, which picks one of six lazily loaded dashboards by `user.role` and falls back to the candidate dashboard (`DashboardRouter.jsx:7-18`).
- **AppLayout** (1,283 lines) owns the sidebar (built from `navConfig.js`: `ADMIN_NAV`, `ADMIN_BOTTOM`, `ROLE_NAV`), the top bar, the theme toggle, the language switcher, the notification bell, the optional `Starfield` background and logout (`AppLayout.jsx:4-10, 591-598, 694, 1067`).

### How pages are built

Pages are composed from four reuse tiers (see [02-folder-structure.md](02-folder-structure.md)):

1. `components/ui/`: domain-free primitives (Button, Card, Badge, Table, Dialog …)
2. `components/common/`: app-aware pieces (PageHeader, LoadingSpinner, EmptyState, StatusBadge …)
3. `components/filters/`: the declarative `FilterBar` together with `hooks/useFilters`
4. Page-local sub-components, hooks and `*Filters.js` files placed next to the page

For example, `src/pages/Admin/Sessions/Sessions.jsx:10-27` uses all four tiers in one page: `Button`, `PageHeader`, `LoadingSpinner`, `EmptyState`, `StatusBadge`, `FilterBar`, `useFilters`, and its own `sessionFilters.js`.

**Is organization by responsibility consistent?** Mostly yes; the folder tiers are followed. Exceptions noted in Task 2 and here:

- `useAssessmentNames`, a React hook, lives in `src/api/assessmentNames.js:33`.
- `GateReportPanel` is a shared panel placed under `pages/Admin/Blueprints/`.
- `AppLayout.jsx` holds many responsibilities in one file (see §11).

---

## 4. Data flow (PARTIALLY VERIFIED: conventions from counts plus representative files)

### Dominant pattern: the page owns its fetch

```
Page component
  useState(data), useState(loading), useState(error)
  useEffect / handler → api.get(...) or apiModule.fn(...)
        → lib/http (axios + JWT) → backend
  ← res.data → setData(...)       (or a light normalizer in src/api/)
  ← catch(err) → setError(translateError(err))  or  toast.error(...)
  render: loading ? <LoadingSpinner/> : error ? banner : data.length ? table : <EmptyState/>
  → props down to page-local sub-components
```

Evidence:

- **`Sessions.jsx`** keeps `sessions`, `loading` and `error` in local state (`:70-72`). Its load function sets loading, calls `api.get('/sessions/admin/all?include_voided=true')` and stores the result; on failure it calls `setError(translateError(err))` (`:197-205`).
- **How common this is:** 31 page files call `setError(` and 26 call `setLoading(`/`setIsLoading(`.
- **Cancellation:** 14 files guard async effects with a `let cancelled = false` flag, e.g. `Sessions.jsx:129-133` and `src/api/assessmentNames.js:37-41`. **No file uses `AbortController`.**
- **No caching or deduplication.** For example, `GET /sessions/admin/all?include_voided=true` is requested independently by `Sessions.jsx:200` and `src/api/assessmentNames.js:19`.

### Custom hooks in the data path

| Hook | Kind | What it does | Evidence |
|---|---|---|---|
| `useAuth` | Wraps a store | Reads the whole `authStore`; if there is a token but no user, it triggers `fetchUser()`; it derives `isAuthenticated = !!token` | `src/hooks/useAuth.js:4-15` |
| `useFilters` | URL state | Filter and sort values are stored in `searchParams`. It returns `values`, `set`, `reset` and `params`/`paramsKey` (server parameters only, used as a dependency for refetching) | `src/hooks/useFilters.js:16-77` |
| `useAssessmentNames` | Data-fetching hook | Fetches session-to-assessment-name pairs; failure leaves `{}` | `src/api/assessmentNames.js:33-44` |
| `useIntakeSession` | Feature hook | Wraps the `api/agentIntake` module and localizes its responses for the AgentIntake page | `src/pages/Admin/AgentIntake/useIntakeSession.js:1-4` (189 lines; logic not traced) |

### How data is shared between components

| Mechanism | Used for | Evidence |
|---|---|---|
| Props | Page to page-local sub-components | e.g. the `SessionFormEditor/*` sub-components (Task 2) |
| Zustand | Auth session, toasts, confirm dialog | `src/store/*.js` |
| URL query string | Filter and sort state that survives refresh and back/forward | `useFilters` (15 pages); direct `useSearchParams` also in `Sessions.jsx:65` and `QCDashboard.jsx` |
| Module-level pub/sub | `NotificationsCenter` tells the persistent `NotificationBell` to refetch | `src/lib/notificationsBus.js:14-29`, `NotificationBell.jsx:58-63` |
| `localStorage` | Tokens and preferences (see §6) | 19 non-test files |
| React Context | **Not used** | 0 files |

---

## 5. API communication (VERIFIED)

### Clients

| Client | Config | Used by |
|---|---|---|
| `api` (default export of `src/lib/http.js`) | `axios.create({ baseURL: API_BASE_URL, headers: JSON })` (`:42-47`); a request interceptor that adds the JWT (`:50-56`); a response interceptor that refreshes on 401 (`:95-132`) | 62 non-test files (verified by the import graph) |
| `publicApi` (`src/lib/publicHttp.js:7`) | Bare `axios.create({ baseURL })`; no auth and no 401 redirect, on purpose | Only `src/pages/Share/ShareReport.jsx` (public `/shared/:token`) |
| Bare `axios.post` | Used only for `/auth/refresh`, so the refresh call skips the interceptors and cannot recurse | `src/lib/http.js:76` |
| Native `fetch` | `${API_ROOT_URL}/health` health checks | `pages/Dashboard/Dashboard.jsx:498`, `GovernanceDashboard.jsx:35`, `ManagerDashboard.jsx:35`, `pages/Settings/Settings.jsx:54` |

`API_BASE_URL` comes from `import.meta.env.VITE_API_URL` and falls back to a hard-coded production URL when it is unset. `API_ROOT_URL` is that value with `/api/v1` removed (`src/lib/apiBase.js:3-4`).

### How requests are organized

- **Resource modules** in `src/api/` (9 modules, e.g. `sessions.js`, `users.js`, `reports.js`). Most are thin wrappers that return `res.data` (`src/api/sessions.js:8-56`).
- **Inline calls in pages:** 53 non-test files outside `src/api/` import `lib/http` directly (Task 2). Some files use both styles. `Sessions.jsx` imports helpers from `@/api/sessions`, `@/api/users`, `@/api/sessionForms` and `@/api/reports` (`:5-9`), yet also calls `api.get` and `api.post` inline for `/sessions/admin/all`, `/sessions/assign`, `/scoring/trigger/…` and `/reports/…` (`:157, 200, 217, 229, 239`).
- **Conclusion:** API access is **not consistently separated** from presentation. Any request may live in a page file.

### Token attachment and refresh

1. **Attach:** every `api` request reads `localStorage.nexus_token` and sets `Authorization: Bearer …` (`http.js:50-56`). The token is read **on every request**, so a refreshed token is picked up immediately.
2. **Refresh:** on a 401 from a non-auth endpoint, when the request has not been retried yet (`_retry`) and a `nexus_refresh` token exists, the interceptor calls `refreshAccessToken()`. Concurrent 401s share one in-flight promise (`refreshInFlight`, `http.js:64, 85-92`). The refresh does `POST {API_BASE_URL}/auth/refresh` with `{ refresh_token }`, stores the new access token (and the refresh token, if it was rotated), then **retries the original request** (`http.js:71-83, 106-113`).
3. **Failure:** if the refresh fails, or there is no refresh token, the interceptor runs `clearSession()` (removes both tokens) and sets `window.location.href = '/login'`, unless the user is already on `/login`. The error is still rejected to the caller (`http.js:114-130`).
4. **Auth endpoints** (`/auth/login`, `/auth/register`, `/auth/refresh`) are excluded, so a wrong password does not trigger a redirect (`http.js:100-103`).

### Response transformation

- **Usually none.** API functions return `res.data` as-is, and inline calls read `res.data` directly.
- **Shape normalizers exist where the backend's response shape changed:**
  - `usersFromResponse` accepts both the old array shape and the new `{users, pages}` shape, and `listUsers` pages through results up to 50 pages and deduplicates by `id` (`src/api/users.js:7-32`);
  - `fetchAssessmentNames` builds an id-to-name map (`src/api/assessmentNames.js:18-27`);
  - `withAssessmentNames` joins those names into report rows (`:58-64`);
  - `normalizeGovernance` in `src/lib/governance.js` (Task 2; not re-read).
- **Language parameter:** report calls append `?language=` built from the same expression, `normalizeLanguage(localStorage.getItem('lang') || i18n.language)`, which appears **11 times in 9 page files** (e.g. `Sessions.jsx:228, 234`, `ReportList.jsx:87, 241`, `ReportViewer.jsx:1297`, `ShareReport.jsx:290`). Similar helpers are in `src/api/agentIntake.js:7` and `useIntakeSession.js:11`.

---

## 6. State management (VERIFIED)

| Kind of state | Where it lives | Evidence |
|---|---|---|
| Auth session (user, token flag, login error, user-load error) | Zustand `authStore`, reached **only** through `useAuth` | `src/store/authStore.js:24-106`. `useAuthStore` is imported only by `src/hooks/useAuth.js`. |
| Tokens | `localStorage` keys `nexus_token` and `nexus_refresh`. These are the real source of truth; the store's `token` is a copy taken when the store loads and updated by `login` and `logout` only. | `authStore.js:26, 41-45, 78-80`; `http.js:51, 66-81` |
| Toasts | Zustand `toastStore`, written through the `toast.*` helpers (10 calling files), shown by `Toaster` | `src/store/toastStore.js:8-38`, `src/components/common/Toaster.jsx:13-14` |
| Confirm dialog | Zustand `confirmStore`. `confirmDialog()` returns a Promise that `ConfirmHost` resolves. One dialog at a time; a new request resolves the pending one with `false`. | `src/store/confirmStore.js:10-30`, `src/components/common/ConfirmHost.jsx:10-22` |
| Server data | Local `useState` in each page. No cache. | §4 |
| Filters, sort, tabs in lists | URL query string through `useFilters` (with an optional `prefix` so two filter bars can share a page) | `src/hooks/useFilters.js:16-77` |
| Form inputs and UI toggles | Local `useState` | e.g. `Login.jsx:43-46`, `Sessions.jsx:73-95` |
| Language | i18next plus `localStorage.lang` (detector cache) and `localStorage.nexus_lang_choice` (an explicit choice) | `src/i18n/index.js:64-68`, `src/i18n/hydrate.js:6, 20-35`, `LanguageSwitcher.jsx:15` |
| Theme | `localStorage.nexus_theme` plus the module-level `_theme` in `useTheme` | `src/hooks/useTheme.js:3, 11, 55` (internals PARTIALLY VERIFIED) |
| Sidebar collapsed | `localStorage` key `nexus-sidebar-collapsed` | `AppLayout.jsx` (grep) |
| Onboarding workspace name | `localStorage` key `nx-workspace-name` | `src/pages/Onboarding/OnboardingWizard.jsx:17, 25, 41, 62` |
| Chunk-reload guard | `sessionStorage` key `preload-error-reload-at` | `src/main.jsx:17-20` |

Zustand stores are reached in two ways: as hooks with selectors, e.g. `useToastStore((s) => s.toasts)` in `Toaster.jsx:13`, and imperatively through `getState()` (`toastStore.js:34-37`, `confirmStore.js:28`). **`useAuth` subscribes to the whole auth store with no selector** (`useAuth.js:5`), so its 26 consumers re-render on any auth-store change.

---

## 7. Authentication and authorization (VERIFIED)

### Login

1. `Login.jsx:100-108`: `handleSubmit` calls `await login(email, password)` (from `useAuth`), then `navigate(nextPath(location.search))`.
2. `authStore.login` (`authStore.js:34-60`):
   1. `POST /auth/login`. A missing `access_token` is treated as an error.
   2. The access token, and the refresh token if present, are written to `localStorage`, and `token` is set in the store.
   3. `GET /auth/me` loads the user into `user`, then `hydrateLanguageFromUser(user)` runs.
   4. If `/auth/me` fails, the tokens are removed and the login is treated as failed.
   5. Errors become localized text through `formatAuthError` (`:9-22`) and are stored in `error`; `Login.jsx:172-175` displays it.
3. `nextPath` honors `?next=` only for in-app paths. It rejects `//host` and `/\` to prevent open redirects, and defaults to `/dashboard` (`Login.jsx:12-16`). The only place that builds a `?next=` link is `ShareReport.jsx:379`.

### Starting a session on page load

- The store reads `nexus_token` while it loads (`authStore.js:26`), and `isAuthenticated = !!token` (`useAuth.js:15`).
- The first component that calls `useAuth` while there is a token but no user (and no previous load error) calls `fetchUser()` (`useAuth.js:7-13`).
- `fetchUser` (`authStore.js:84-105`):
  - **ends the session only for definitive answers**: a 401 (after the interceptor has already tried a refresh), or a 403 with `error_code === 'ACCOUNT_DEACTIVATED'`;
  - **keeps the session for network errors and 5xx**, sets `userLoadError`, and lets `ProtectedRoute` show a Retry button.
- `hydrateLanguageFromUser` (`src/i18n/hydrate.js:20-35`): if the user never chose a language locally, the app adopts the server's `preferred_language`. If the local choice differs from the server's, the app pushes the local choice to the server with `PATCH /auth/me/language` (`src/api/userPreferences.js:19-24`, which fails silently).

### Protected routes

`ProtectedRoute({ children, allowedRoles, routePath })` (`src/components/layout/ProtectedRoute.jsx:11-53`) checks, in order:

1. No token → `<Navigate to="/login" replace/>`. **The original URL is not passed along as `?next=`.**
2. No user and a `userLoadError` → error screen with a Retry button.
3. No user yet → spinner.
4. `allowedRoles` set and the role not in it → `/unauthorized`. **No route passes `allowedRoles`** (0 usages).
5. `routePath` set and `!canAccess(role, routePath)` → `/unauthorized`.
6. Otherwise, render `children`.

Unguarded routes: `/login`, `/unauthorized`, `/shared/:token` (public; uses `publicApi`), `/` (`RootGate`: redirects signed-in users to `/dashboard`, otherwise shows `Login`) and `*` (`AppRoutes.jsx:89-90, 152, 161-162`).

**Authentication only, with no role check:** `/assessment/:sessionId` and `/reviewer/blueprints/:id` are wrapped in `ProtectedRoute` without a `routePath` (`AppRoutes.jsx:93-97, 155-159`). Their `ROUTE_ROLES` entries are `null` (any signed-in user), so the outcome is the same.

**`/login` does not redirect a user who is already signed in.** `Login.jsx` reads only `login`, `isLoading` and `error` from `useAuth` (`:48`); the redirect exists only at `/` through `RootGate`.

### Role-based access

- `ROUTE_ROLES` (`src/routes/routeAccess.js:21-81`) maps each exact route-pattern string to a list of roles, or to `null` for any signed-in user.
- `canAccess` (`:87-92`) **denies paths that are not in the table**, and treats a missing, legacy (`user`) or unknown role as `candidate`.
- The roles are `admin`, `assessor`, `manager`, `governance`, `analytics` (`STAFF`) and `candidate` (`:11-13`).
- The file says this is "UX and defence in depth only — the backend must still check roles on every endpoint" (`:5-6`).
- Other places that depend on the role: the sidebar uses `ROLE_NAV[role] || ROLE_NAV.candidate` (`AppLayout.jsx:579, 598, 927`); `DashboardRouter` chooses the dashboard (`:18`); `src/lib/reportAudience.js` controls which report audience a role sees (Task 2); and `Sessions.jsx:26` imports `canAccess` directly.

### Logout and token expiry

- **Logout** (`authStore.js:62-82`): sends a best-effort `POST /auth/logout`, passing the token explicitly and waiting at most 2 s (`LOGOUT_REVOKE_TIMEOUT_MS`). Then it removes both tokens, clears the store, and does a **full-page navigation** to `/login`.
- **Expiry is handled reactively.** The client never decodes the token or schedules a refresh; it reacts to a 401 (§5). A comment says access tokens last about 15 minutes (`http.js:59`). That is a statement about the backend, UNVERIFIED here.

---

## 8. Error handling and notifications (VERIFIED)

| Mechanism | Scope | How it works | Evidence |
|---|---|---|---|
| `ErrorBoundary` | Render-time crashes anywhere under the routes | A class component with `getDerivedStateFromError`. It shows a fallback with "Try again" (resets state) and "Reload". Chunk-load errors (matching `/preload|dynamically imported module|importing a module|chunk/i`) show a friendly message and only "Reload". `componentDidCatch` logs only in DEV, with a comment that monitoring such as Sentry could be added later. For non-chunk errors it shows the raw `error.message`. | `src/components/common/ErrorBoundary.jsx:16-93` |
| Chunk preload recovery | Lazy route JS and CSS | One automatic reload per 10 s, then the error reaches the boundary | `src/main.jsx:16-23` |
| `translateError(err)` | API error → one localized string | Network error → `errors:NETWORK_ERROR`. Otherwise `error_code` → `errors:<code>`, then the server `detail`/`message`, then `errors:STATUS.<status>`, then `err.message`, then `errors:GENERIC_ERROR`. | `src/lib/http.js:15-40`; called in 38 files |
| `errorDetail(err)` | API error → string or null | Safely flattens FastAPI's `detail` when it is a string, an array of `{msg}` objects, or an object | `src/lib/errorDetail.js:15-35` |
| ESLint guard | The whole codebase | `no-restricted-syntax` bans reading `response.data.detail` directly | `eslint.config.js:22-27` (Task 1) |
| `fieldErrors(err)` | Form validation | Maps a 422 response's `detail[].loc[1]` to `{field: msg}` and strips Pydantic's "Value error, " prefix | `src/lib/fieldErrors.js:13-27`; **only one consumer**: `pages/Candidates/CreateCandidate.jsx` |
| `formatAuthError` | Login only | Status-specific auth messages | `src/store/authStore.js:9-22` |
| Toasts | Transient feedback | `toast.success/error/info/warning(msg)` pushes onto the store; entries auto-dismiss after 4.5 s by default; `Toaster` renders them fixed at the top-right | `src/store/toastStore.js:6-38`, `Toaster.jsx:17` |
| Inline error state | Page-level failures | `setError(translateError(err))` and a banner in the page | 31 page files |
| `confirmDialog()` | Destructive confirmations | `await confirmDialog(msg, { destructive })` resolves to true or false; closing the dialog counts as Cancel | `src/store/confirmStore.js:26-30`, `ConfirmHost.jsx:14`; 8 consumer files. **Exception:** `Sessions.jsx` uses its own inline confirm modal (`:94, 601-649`). |
| Deliberately silent failures | Non-critical calls | Language sync, assessment-name lookup and Arabic font loading swallow their errors | `src/api/userPreferences.js:22-24`, `src/api/assessmentNames.js:40`, `src/App.jsx:16` |

**How errors propagate:**

- **API errors** are rejected from axios. A 401 is first intercepted and may be retried or end in a redirect. The calling page catches the error, converts it with `translateError` or `errorDetail`, and shows it inline or as a toast.
- **Uncaught render errors** go up to the single root `ErrorBoundary`, which replaces the whole route tree (including the sidebar) but leaves the toast and confirm hosts in place.
- **Async errors that nobody catches** (in effects or event handlers) are **not** caught by the boundary. There is no global `unhandledrejection` handler; none was found in `main.jsx` or `App.jsx`.

---

## 9. Architecture patterns (VERIFIED unless noted)

| Pattern | In simple terms | Where | Why it helps | Limitations or inconsistencies |
|---|---|---|---|---|
| Route-based code splitting | Each page's code downloads only when it is first opened | `AppRoutes.jsx:29-74` (46 `lazy()` calls); per-role dashboards in `DashboardRouter.jsx:7-14`; Spline in `spline-scene.jsx:2` | Smaller first download; a candidate never downloads admin charts | The root `Suspense` sits above `AppLayout`; see §11 C10 |
| Layout route with `<Outlet/>` | One shell wraps many pages | `AppRoutes.jsx:100-104`, `AppLayout.jsx:1278` | The shell and its widgets persist between pages | The shell file is very large (1,283 lines) |
| Route guard plus a config-driven access table (RBAC) | A wrapper checks sign-in, then looks the URL up in a role table | `ProtectedRoute.jsx`, `routeAccess.js` | Deny by default: a route someone forgets to register is blocked | Client-side only, by design. The `allowedRoles` option is unused. |
| Central HTTP client with interceptors | Every request passes through one configured object | `src/lib/http.js:42-132` | Tokens and 401 handling live in one place | Bypassed by `publicApi` (on purpose) and by raw `fetch` health checks |
| Single-flight token refresh | Many failing requests share one refresh call | `http.js:64, 85-92` | Avoids a burst of parallel refresh calls | Retries each request at most once (`_retry`) |
| Facade hook over a store | Components call `useAuth()`, never the store directly | `src/hooks/useAuth.js` | One place to add side effects (auto `fetchUser`) | Subscribes to the whole store with no selector |
| Imperative API plus a host component | Call `toast.error()` or `await confirmDialog()` from anywhere; one mounted host draws the UI | `toastStore.js`, `confirmStore.js`, `Toaster.jsx`, `ConfirmHost.jsx`, mounted at `AppRoutes.jsx:84-85` | Works from non-React code; replaces `window.confirm` (0 uses remain) | `Sessions.jsx` keeps its own modal |
| URL as state | Filter and sort values live in the query string | `src/hooks/useFilters.js` | Shareable links; back/forward and refresh keep the filters | `defaults` must be a stable reference (documented at `:8-9`) |
| Schema-driven filter UI | A page declares a filter schema; `FilterBar` renders the controls | `components/filters/FilterBar.jsx` + page `*Filters.js` (Task 2) | One consistent toolbar across 15 pages | PARTIALLY VERIFIED: `FilterBar` internals were not read in Task 3 |
| Resource API modules | Endpoint functions grouped by backend resource | `src/api/*.js` | Reuse; one place to change an endpoint | **Partial adoption:** 53 files call `lib/http` inline |
| Adapters for backend shape changes | Small functions accept old and new response shapes | `usersFromResponse` (`src/api/users.js:7`), `normalizeGovernance` (`src/lib/governance.js`), `errorDetail` | Protect the UI from backend drift | Applied case by case |
| Module-level pub/sub | A tiny event bus between components that never re-mount together | `src/lib/notificationsBus.js` | Keeps the bell in sync without global state | Only for notifications |
| Error boundary (class + HOC) | Catches render crashes; `withTranslation` gives the class a `t` prop | `ErrorBoundary.jsx:10, 96` | Translated fallback screen | Only one boundary, at the root |

**Not used (verified absent):** React Context (0 files), React Query/SWR/Redux (not in `package.json`), `AbortController` (0 files), service classes or dependency injection.

### Module dependencies

Static, non-test imports, checked with a graph script (method at the end of this file):

```
pages/*  ──→ components/{ui,common,filters,layout}, hooks/*, api/*, lib/*, store/*, routes/routeAccess, i18n
components/layout/ProtectedRoute ──→ hooks/useAuth, routes/routeAccess
routes/AppRoutes ──→ components/layout/*, components/common/*, hooks/useAuth, pages/Login (eager), pages/* (lazy)
hooks/useAuth ──→ store/authStore ──→ lib/http, i18n/index, i18n/hydrate, lib/errorDetail
i18n/hydrate ──→ api/userPreferences ──→ lib/http ──→ i18n/index, lib/errorDetail, lib/apiBase
api/* ──→ lib/http
```

- **No circular dependencies.** There are 0 strongly connected components across 191 non-test source files and 587 static import edges. Dynamic `import()` calls were excluded because they cannot form a cycle while modules load.
- **Layering exceptions** (allowed, but worth knowing):
  - `lib/http.js` (the transport layer) depends on `i18n` for `translateError` (`http.js:3`);
  - `i18n/hydrate.js` depends on `api/userPreferences.js` (`hydrate.js:2`);
  - a page imports route config (`Sessions.jsx:26` imports `canAccess`).
- **Hub module:** `lib/http.js` has 62 non-test importers plus 29 test importers (Task 2). The README warns that about 40 tests mock it with a fixed factory, so adding a named export to it breaks those tests (`README.md`, "Conventions"). That count is PARTIALLY VERIFIED: the import graph shows 29 test files.

---

## 10. Mermaid diagrams (each reflects verified code)

### 10.1 Startup and rendering flow

```mermaid
flowchart TD
  A["index.html<br/>div#root + script /src/main.jsx"] --> B["main.jsx imports"]
  B --> B1["fonts/latin.js"]
  B --> B2["index.css (Tailwind v4)"]
  B --> B3["i18n/index.js<br/>i18next.init (sync, bundled JSON)"]
  B --> B4["App.jsx → AppRoutes → … → store/authStore<br/>token = localStorage.nexus_token"]
  B --> C["addEventListener vite:preloadError<br/>(reload once / 10s)"]
  C --> D["applyTheme(getStoredTheme())"]
  D --> E["createRoot(#root).render(StrictMode → App)"]
  E --> F["App: useEffect → html lang/dir,<br/>lazy fonts/arabic if ar"]
  F --> G["AppRoutes: BrowserRouter"]
  G --> H1["ConfirmHost"]
  G --> H2["Toaster"]
  G --> I["ErrorBoundary → Suspense(LoadingSpinner) → Routes"]
  I --> J{"matched route"}
  J -->|"/login, /shared/:token, /, *"| K["unguarded page"]
  J -->|"protected"| L["ProtectedRoute → (AppLayout → Outlet) → guard → lazy Page"]
```

### 10.2 Component and layout hierarchy

```mermaid
flowchart TD
  R["Routes"] --> P1["/login → Login (eager)"]
  R --> P2["/shared/:token → SharedReportViewer (publicApi)"]
  R --> P3["/ → RootGate → Navigate /dashboard | Login"]
  R --> P4["/assessment/:sessionId → ProtectedRoute → AssessmentShell (no layout)"]
  R --> P5["/reviewer/blueprints/:id → ProtectedRoute → BlueprintEndorsement"]
  R --> LR["layout route: ProtectedRoute → AppLayout"]
  LR --> SB["Sidebar (navConfig: ADMIN_NAV / ROLE_NAV)"]
  LR --> TB["Top bar: NotificationBell, LanguageSwitcher, theme, logout"]
  LR --> O["Outlet"]
  O --> G["guard(path) = ProtectedRoute routePath"]
  G --> DR["/dashboard → DashboardRouter → Suspense → per-role dashboard"]
  G --> PG["other pages (43 child routes)"]
  PG --> UI["components/ui (Button, Card, Table…)"]
  PG --> CM["components/common (PageHeader, EmptyState, LoadingSpinner…)"]
  PG --> FB["components/filters/FilterBar + hooks/useFilters"]
  PG --> LOC["page-local sub-components / *Filters.js / hooks"]
```

### 10.3 Data flow from page to API and back

```mermaid
sequenceDiagram
  participant Pg as Page (useState data/loading/error)
  participant Mod as src/api/* module (optional)
  participant H as lib/http api (axios)
  participant BE as Backend /api/v1
  Pg->>Pg: setLoading(true)
  alt via resource module
    Pg->>Mod: e.g. listUsers()
    Mod->>H: api.get('/admin/users', {page})
  else inline call
    Pg->>H: api.get('/sessions/admin/all?include_voided=true')
  end
  H->>H: request interceptor: Authorization = Bearer localStorage.nexus_token
  H->>BE: HTTP request
  BE-->>H: response
  alt 2xx
    H-->>Mod: res
    Mod-->>Pg: res.data (optionally normalized)
    Pg->>Pg: setData(...) (skipped if cancelled flag set)
  else error
    H-->>Pg: rejected error (after 401 handling, see 10.4)
    Pg->>Pg: setError(translateError(err)) or toast.error(...)
  end
  Pg->>Pg: setLoading(false) → render spinner / banner / EmptyState / data
```

### 10.4 Authentication and protected-route flow

```mermaid
flowchart TD
  S["Visit protected URL"] --> T{"token in store?<br/>(from localStorage at load)"}
  T -->|no| LGN["Navigate /login (no ?next=)"]
  T -->|yes| U{"user loaded?"}
  U -->|"no, no error"| FU["useAuth effect → fetchUser → GET /auth/me<br/>ProtectedRoute shows spinner"]
  FU -->|200| SETU["set user + hydrateLanguageFromUser"]
  FU -->|"401 or 403 ACCOUNT_DEACTIVATED"| CLR["clear tokens + store → isAuthenticated false → /login"]
  FU -->|"network / 5xx"| ERR["userLoadError → Retry screen"]
  SETU --> RC{"routePath given?"}
  U -->|yes| RC
  RC -->|no| OK["render children"]
  RC -->|yes| CA{"canAccess(role, routePath)<br/>unknown path → deny<br/>unknown role → candidate"}
  CA -->|allowed| OK
  CA -->|denied| UNA["Navigate /unauthorized"]

  subgraph HTTP["Any api request returns 401 (non-auth endpoint)"]
    R1{"_retry not set and nexus_refresh exists?"} -->|yes| R2["single-flight POST /auth/refresh (bare axios)"]
    R2 -->|ok| R3["store new tokens → retry original request"]
    R2 -->|fail| R4["clearSession → window.location.href = /login"]
    R1 -->|no| R4
  end

  subgraph LOGIN["Login page submit"]
    L1["authStore.login: POST /auth/login"] --> L2["save nexus_token / nexus_refresh"]
    L2 --> L3["GET /auth/me → set user"]
    L3 --> L4["navigate(nextPath(?next=) or /dashboard)"]
  end
  LOGOUT["logout: POST /auth/logout (≤2s) → remove tokens → window.location.href=/login"]
```

### 10.5 State management relationships

```mermaid
flowchart LR
  subgraph Browser_Storage["Browser storage"]
    LS1["localStorage nexus_token / nexus_refresh"]
    LS2["localStorage lang / nexus_lang_choice"]
    LS3["localStorage nexus_theme, nexus-sidebar-collapsed, nx-workspace-name"]
    SS["sessionStorage preload-error-reload-at"]
  end
  subgraph Zustand
    AS["authStore (user, token, error, userLoadError)"]
    TS["toastStore (toasts)"]
    CS["confirmStore (request)"]
  end
  URL["URL search params"]
  LOCAL["Page useState (server data, loading, error, form fields)"]
  BUS["notificationsBus (module Set)"]

  LS1 -- "read at import" --> AS
  AS -- "login/logout write" --> LS1
  HTTP["lib/http interceptors"] -- "read per request / write on refresh / clear" --> LS1
  UA["useAuth()"] --> AS
  PR["ProtectedRoute, AppLayout, pages (26 files)"] --> UA
  PAGES["Pages"] -- "toast.*()" --> TS --> TO["Toaster"]
  PAGES -- "await confirmDialog()" --> CS --> CH["ConfirmHost"]
  PAGES --> LOCAL
  PAGES -- "useFilters()" --> URL
  I18N["i18next"] <--> LS2
  HYD["hydrateLanguageFromUser"] --> I18N
  AS -- "after /auth/me" --> HYD
  NC["NotificationsCenter"] -- "notificationsChanged()" --> BUS --> NB["NotificationBell (in AppLayout)"]
```

---

## 11. Architecture quality assessment

### Strengths (VERIFIED)

1. **Deny-by-default authorization**, kept in one table with a role fallback (`routeAccess.js:87-92`). The two guard levels separate "signed in" from "allowed".
2. **Robust session handling:** a single-flight silent refresh (`http.js:64-92`), a refresh call that cannot recurse (it uses bare axios), `fetchUser` that does not log the user out on network errors or 5xx and shows a Retry screen instead (`authStore.js:91-103`, `ProtectedRoute.jsx:20-33`), and a logout that cannot hang (`authStore.js:69-76`).
3. **Error normalization enforced by tooling:** `errorDetail` and `translateError`, plus an ESLint rule that bans the crash-prone `response.data.detail` read.
4. **Recovery from stale deploys:** a one-time reload on `vite:preloadError` (`main.jsx:16-23`), the boundary's chunk-error handling, and the nginx `no-cache` policy for `index.html` (Task 1).
5. **Imperative toast and confirm APIs** decouple pages from dialog markup. `window.confirm`/`alert` have been fully replaced (0 uses).
6. **URL-synced filters** (`useFilters`), so filter state can be shared and survives navigation.
7. **Code splitting** per route and per role.
8. **A clean dependency graph** with no import cycles, and a single entry point for auth (`useAuth`).
9. **A minimal global state footprint:** 3 small stores and no Context, which keeps the app easy to reason about.

### Confirmed issues

| ID | Issue | Evidence | Why it may be a problem | Severity |
|---|---|---|---|---|
| C1 | **Two ways to reach the API.** Calls are split between `src/api/*` and inline `api.*` in pages, sometimes in the same file. | 53 non-test files outside `src/api/` import `lib/http` (Task 2); `Sessions.jsx:5-9` vs `:157, 200, 217, 229, 239` | An endpoint change means searching page files, endpoint logic is duplicated, and there is no single place to put response normalization | Medium |
| C2 | **No server-state layer:** every page hand-writes loading and error state, there is no caching or deduplication, and no request cancellation. | `setError(` in 31 page files and `setLoading(` in 26; `AbortController` in 0 files; cancel flags in only 14 files; the same endpoint is fetched in `Sessions.jsx:200` and `api/assessmentNames.js:19` | Boilerplate and inconsistency between pages; repeated network calls; possible stale-response races where there is no cancel flag | Medium |
| C3 | **A single root error boundary above the app shell, with no reset on navigation.** | `AppRoutes.jsx:86-165`; the only `<ErrorBoundary` usage; state clears only through `handleReset` or reload (`ErrorBoundary.jsx:27-33`) | A crash in one page replaces the sidebar and navigation; the user has to click Try again or Reload | Medium |
| C4 | **Session state is split** between `localStorage` (the real source) and `authStore.token` (a copy taken at load), and kept consistent through full-page redirects (`window.location.href`) from the HTTP layer and the store. | `authStore.js:26, 81`; `http.js:117, 127`; the token key strings are repeated in `http.js`, `authStore.js` and `ShareReport.jsx:286` | Works today (a full reload re-creates the store, and only `!!token` is read), but it couples the transport layer to navigation, makes in-app logout flows harder to test, and spreads the storage-key strings | Low |
| C5 | The same language-resolution expression is copied 11 times. | `normalizeLanguage(localStorage.getItem('lang') \|\| i18n.language)` in 9 page files, plus variants in `api/agentIntake.js:7` and `useIntakeSession.js:11` | Changing how the report language is chosen means editing 11 places | Low |
| C6 | The health check uses raw `fetch`, copied in 4 files. | `Dashboard.jsx:498`, `GovernanceDashboard.jsx:35`, `ManagerDashboard.jsx:35`, `Settings.jsx:54` | Bypasses the shared client and error handling; duplicated code | Low |
| C7 | Inconsistent confirm pattern. | `Sessions.jsx:94, 601-649` has its own modal; 8 other files use `confirmDialog` | Different look and behavior for the same kind of interaction | Low |
| C8 | Auth UX gaps: the destination is lost on redirect, `/login` does not bounce users who are already signed in, and the `allowedRoles` prop is dead. | `ProtectedRoute.jsx:16` (no `next`); `Login.jsx:48`; 0 usages of `allowedRoles=` | After signing in, the user lands on `/dashboard` instead of the deep link they opened; unused API surface | Low |
| C9 | `useAuth` subscribes to the whole store. | `useAuth.js:5` (no selector); 26 consumer files | Every auth-store change (e.g. `isLoading` during login) re-renders every consumer. A small cost today. | Low |

### Potential concerns (not confirmed as problems)

| ID | Concern | Evidence | Why it may matter | Severity | Status |
|---|---|---|---|---|---|
| P1 | The access **and refresh** tokens are stored in `localStorage` | `authStore.js:41-44`, `http.js:80-81` | Any successful XSS can read a long-lived refresh token. The nginx CSP is report-only (Task 1). The real risk depends on the backend's refresh lifetime and rotation. | Medium | PARTIALLY VERIFIED (frontend side only) |
| P2 | The root `Suspense` sits above `AppLayout`, so a lazy page loading inside the layout *may* show the full-screen fallback instead of keeping the sidebar | `AppRoutes.jsx:87`; the comment at `DashboardRouter.jsx:19` suggests the authors saw this for dashboards | A brief loss of the shell during navigation | Low | UNVERIFIED: depends on react-router v7 transition behavior at runtime; not observed |
| P3 | `lib/http.js` is a hub that mixes transport with i18n error translation, and many tests mock it with a fixed factory | `http.js:3, 15-40`; README "Conventions"; 29 test importers | Adding exports breaks mocks (the README says so). The module is hard to change. | Low | PARTIALLY VERIFIED |
| P4 | `AppLayout.jsx` has many responsibilities (sidebar, top bar, navigation filtering, theme, starfield, logout) in 1,283 lines | `AppLayout.jsx:1-10, 567-627, 694, 1067, 1253` | Harder to review and test. **No refactor is recommended on size alone**; read it fully in phase 04 first. | Low | PARTIALLY VERIFIED |
| P5 | `<html dir>` is set in a `useEffect`, i.e. after the first paint | `App.jsx:8-18` | An Arabic user might briefly see an LTR layout on load | Low | UNVERIFIED (not observed) |
| P6 | Bilingual UI copy is hard-coded in a hook instead of the locale JSON | `useIntakeSession.js` (`OPENING`, `SUGGESTIONS` constants) | Bypasses the en/ar parity tests in `src/i18n/__tests__/` | Low | VERIFIED (presence); phase 11 should decide whether it matters |
| P7 | No global handler for unhandled promise rejections, and no error monitoring | Not found in `main.jsx` or `App.jsx`; `ErrorBoundary.jsx:21-24` logs only in DEV | Production errors are invisible to the team | Low | VERIFIED absent |
| P8 | The `ErrorBoundary` fallback shows raw `error.message` to users | `ErrorBoundary.jsx:46-48` | May expose internal messages, which are not localized | Low | VERIFIED |

### Areas that need deeper investigation

- The internals of `AppLayout.jsx` (navigation filtering vs `routeAccess`, and the theme logic): phase 04.
- How the 31 or so pages with inline loading and error state differ (any race conditions?): phases 08 and 09.
- Refresh-token lifetime, rotation and revocation on the backend: phase 05, if the backend is available.
- The internals of `useTheme`, `FilterBar` and `useIntakeSession`: phases 09 and 10.

---

## 12. Verified findings (summary)

- VERIFIED: The bootstrap order is index.html, then main.jsx (fonts, CSS, i18n init, store loads token, preload-error handler, theme), then App (lang/dir), then AppRoutes.
- VERIFIED: The only React providers are StrictMode and BrowserRouter. There is no Context, and there is a single ErrorBoundary and a root Suspense.
- VERIFIED: There are two guard levels: ProtectedRoute for sign-in and user loading, and `guard(path)` for `canAccess`. Unknown paths are denied, and unknown roles are treated as candidate.
- VERIFIED: The axios client attaches the JWT from localStorage on every request and refreshes it once on a 401, sharing one refresh call. On failure it clears the session and does a hard redirect to `/login`.
- VERIFIED: The login flow is `/auth/login`, then saving the tokens, then `/auth/me`, then language hydration, then navigating to a safe `?next=` path. `fetchUser` keeps the session on network errors and 5xx.
- VERIFIED: There are 3 Zustand stores; auth is reached only through `useAuth`. Server data lives in page `useState`. Filters live in the URL. Preferences live in localStorage.
- VERIFIED: Errors pass through `translateError`/`errorDetail` and are shown inline or as toasts; confirmations go through `confirmDialog` (except in `Sessions.jsx`).
- VERIFIED: There are 0 static import cycles.
- PARTIALLY VERIFIED: The app-wide data-flow conventions, inferred from counts and representative files.

## 13. Unresolved questions

- [ ] Should all API calls move behind `src/api/`, and should a server-state library (React Query or SWR) be introduced? This is a product and engineering decision; phases 08 and 09 will gather more evidence first.
- [ ] Is there a backend refresh-token lifetime or rotation policy that makes storing it in `localStorage` acceptable? (phase 05)
- [ ] Does the root `Suspense` really hide the sidebar during lazy navigation (P2)? This needs a runtime check.
- [ ] Should `ProtectedRoute` pass the original URL as `?next=`, and should `/login` redirect users who are already signed in? (product decision)
- [ ] Is `ProtectedRoute`'s `allowedRoles` prop kept on purpose for future use?
- [ ] Is error monitoring (the Sentry hook mentioned in `ErrorBoundary.jsx:21`) planned?
- [ ] Why does `Sessions.jsx` keep a custom confirm modal instead of `confirmDialog`? It might need custom content; check in phase 07.

## 14. Source files inspected

Read in full:

- `src/routes/AppRoutes.jsx`, `src/routes/routeAccess.js`
- `src/components/layout/ProtectedRoute.jsx`
- `src/lib/http.js`, `src/lib/errorDetail.js`, `src/lib/fieldErrors.js`, `src/lib/notificationsBus.js`
- `src/store/authStore.js`, `src/store/toastStore.js`, `src/store/confirmStore.js`
- `src/hooks/useAuth.js`, `src/hooks/useFilters.js`
- `src/i18n/hydrate.js`
- `src/api/userPreferences.js`, `src/api/sessions.js`, `src/api/users.js`, `src/api/assessmentNames.js`
- `src/components/common/ErrorBoundary.jsx`, `Toaster.jsx`, `ConfirmHost.jsx`, `LoadingSpinner.jsx`
- `src/pages/Dashboard/DashboardRouter.jsx`

Read in part:

- `src/main.jsx`, `src/App.jsx`, `src/i18n/index.js`, `src/lib/apiBase.js`, `src/lib/publicHttp.js`: re-checked against Task 1
- `src/pages/Login/Login.jsx` (lines 1-110, plus grep for the error display)
- `src/pages/Admin/Sessions/Sessions.jsx` (imports, state, data loading and confirm lines, via grep)
- `src/components/layout/AppLayout.jsx` (imports, auth, navigation, Outlet and widget lines, via grep)
- `src/components/common/NotificationBell.jsx` (imports, polling, bus)
- `src/pages/Admin/AgentIntake/useIntakeSession.js` (lines 1-60)
- `src/pages/Share/ShareReport.jsx` (lines 275-295)

Pattern scans (grep over non-test `src/`):

- `createContext/useContext`, `useSearchParams`, `AbortController`, cancel flags
- `translateError`, `errorDetail`, `fieldErrors`, `toast.*`, `confirmDialog`, `window.confirm/alert`
- `localStorage` keys, `allowedRoles=`, `useAuthStore`, raw `fetch(`, `publicApi`, `useAuth()`, `setInterval`, `<Suspense`, `<ErrorBoundary`, `window.location.href =`, `setError(`, `setLoading(`

Import-cycle analysis: a read-only Node script in the session scratchpad, not in the repo. It parsed the static `import … from`, `export … from` and bare `import '…'` statements in the 191 non-test `.js`/`.jsx`/`.mjs` files under `src/`, resolved `@/` and relative paths, and ran Tarjan's algorithm for strongly connected components. It found 587 edges and 0 cycles. As a sanity check, it counts 62 importers of `lib/http.js`, which matches Task 2.

Not inspected: the remaining page files, `FilterBar.jsx`, `useTheme.js` internals, `governance.js`, `reportAudience.js`, `navConfig.js` and the backend.

---

## Important code references

- `src/main.jsx:3-6, 16-23, 26, 28-32`: bootstrap
- `src/routes/AppRoutes.jsx:78, 82-87, 100-104, 152-162`: guard, provider and boundary layout, layout route, unguarded routes
- `src/components/layout/ProtectedRoute.jsx:15-52`: guard sequence
- `src/routes/routeAccess.js:21-92`: role table and `canAccess`
- `src/lib/http.js:15-40, 50-56, 64-92, 95-132`: `translateError`, JWT attach, single-flight refresh, 401 handling
- `src/store/authStore.js:26, 34-60, 62-82, 84-105`: token load, login, logout, fetchUser
- `src/hooks/useAuth.js:5-15`: facade and auto-fetch
- `src/hooks/useFilters.js:16-77`: URL state
- `src/store/confirmStore.js:26-30`, `src/store/toastStore.js:33-38`: imperative APIs
- `src/components/common/ErrorBoundary.jsx:16-48`: boundary and chunk detection

## Dependencies and relationships

- Stack and config: [01-tech-stack.md](01-tech-stack.md)
- Folder layout and import counts: [02-folder-structure.md](02-folder-structure.md)
- Route table, AppLayout and nav in depth: [04-routing-and-layouts.md](04-routing-and-layouts.md)
- Roles, tokens and permissions in depth: [05-authentication-and-permissions.md](05-authentication-and-permissions.md)
- Endpoint inventory and the `src/api` vs inline question: [08-api-integration.md](08-api-integration.md)
- Stores, URL state and caching: [09-state-management.md](09-state-management.md)
- `dir`/RTL and hard-coded strings: [11-i18n-and-rtl.md](11-i18n-and-rtl.md)
- Quality follow-ups C1–C9 and P1–P8: [14-code-quality.md](14-code-quality.md)

## Verification status

| Section | Status | Last checked |
|---|---|---|
| 2. Bootstrap | VERIFIED | 2026-11-18 |
| 3. Component architecture | VERIFIED (AppLayout internals PARTIALLY VERIFIED) | 2026-11-18 |
| 4. Data flow | PARTIALLY VERIFIED (counts plus samples) | 2026-11-18 |
| 5. API communication | VERIFIED | 2026-11-18 |
| 6. State management | VERIFIED (useTheme internals PARTIALLY VERIFIED) | 2026-11-18 |
| 7. Auth flow | VERIFIED (backend token lifetime UNVERIFIED) | 2026-11-18 |
| 8. Error handling | VERIFIED | 2026-11-18 |
| 9. Patterns and dependencies | VERIFIED (FilterBar PARTIALLY VERIFIED) | 2026-11-18 |
| 10. Diagrams | VERIFIED against the cited code | 2026-11-18 |
| 11. Quality assessment | Confirmed issues VERIFIED; potential concerns labeled individually | 2026-11-18 |
