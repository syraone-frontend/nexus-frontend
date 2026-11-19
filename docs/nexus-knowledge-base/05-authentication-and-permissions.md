# Authentication and Permissions

> **Verification status:** VERIFIED for frontend login, logout, token storage, refresh logic, role model and guards. Behaviour that depends on the backend (token lifetime, rotation, revocation, server-side role checks) is **UNVERIFIED**, because the backend source is not in this repository.

## Purpose

Document how users sign in, how the session and tokens are stored, restored, refreshed and cleared, how roles drive frontend access, and which security-relevant behaviours exist in the frontend, as opposed to those that must be enforced by the backend.

## Last verified date

2026-11-19. Branch `docs/nexus-knowledge-base-setup`, HEAD `ad577f6`. `src/` is unchanged since `e8614fe` (`git diff --stat e8614fe -- src` is empty). Analyzed in Task 5.

## Source files inspected

Read in full:

- `src/store/authStore.js` (108 lines)
- `src/hooks/useAuth.js` (16)
- `src/lib/http.js` (134)
- `src/lib/publicHttp.js` (7)
- `src/i18n/hydrate.js`
- `src/components/layout/ProtectedRoute.jsx`, `src/routes/routeAccess.js`, `src/lib/reportAudience.js` (re-read after Task 4)

Tests, cases listed and bodies read:

- `src/store/authStore.test.js`, `src/lib/http.test.js` (51-126), `src/pages/Login/Login.test.jsx` (56-102)
- `src/components/layout/ProtectedRoute.test.jsx`, `src/routes/__tests__/{AppRoutes.guard,routeAccess}.test.*`
- `src/pages/Reports/__tests__/ReportViewer.audience.test.jsx`, `src/pages/Dashboard/__tests__/DashboardRouter.test.jsx`

Read in part:

- `src/pages/Login/Login.jsx` (1-110, 171-250)
- `src/pages/Profile/Profile.jsx` (98-116, password change)
- `src/pages/Share/ShareReport.jsx` (278-296)
- `src/pages/Admin/BlueprintEditor/BlueprintApprovalPanel.jsx` (22, 49)
- `src/pages/Admin/SessionFormEditor/SessionFormEditor.jsx` (33-38)
- `src/pages/Dashboard/Dashboard.jsx` (470-480)
- `src/components/common/LanguageSwitcher.jsx` (1-30)
- `docker-nginx.conf` (20-58, the CSP header; read only)

Pattern scans over non-test `src/`:

- every `nexus_token` and `nexus_refresh` reference;
- every `localStorage` and `sessionStorage` `setItem`, `getItem`, `removeItem` and `clear`;
- `Authorization`; JWT decoding or `exp`; `withCredentials`;
- token in a URL, `WebSocket`, `EventSource`;
- `storage`, `visibilitychange` and `BroadcastChannel` listeners;
- `dangerouslySetInnerHTML` and `innerHTML`;
- every `/auth/*` endpoint;
- every `user?.role` check.

## Verified findings

### 1. Architecture overview. VERIFIED

```
Login.jsx ──login()──▶ authStore (Zustand) ──api.post/get──▶ lib/http.js (axios "api")
   ▲                       │  token: localStorage.nexus_token (read once at module load)
   │                       │  user:  from GET /auth/me (memory only)
useAuth() ◀────────────────┘  isAuthenticated = !!token
   │  effect: token && !user && !userLoadError → fetchUser()
   ▼
ProtectedRoute ──canAccess(user.role, routePath)──▶ routeAccess.ROUTE_ROLES
lib/http.js: request interceptor adds the Bearer header from localStorage;
             response interceptor does a 401 → single-flight /auth/refresh → one retry
lib/publicHttp.js: a separate axios client with no interceptors (shared-report links)
```

- The **only auth state holder** is `useAuthStore` (`authStore.js:24-106`), accessed through `useAuth()` (`useAuth.js:4-16`). There is no React Context.
- **Tokens live in `localStorage`** and are read directly by `lib/http.js` on every request. The store's `token` field is a copy taken at module load and on login; it is **not updated by a refresh** (see S6).
- `isAuthenticated` means only "an access token string exists" (`useAuth.js:15`). It is not decoded or checked for expiry anywhere: there is no JWT decoding, `exp` or `expires_in` in `src/`.
- Auth uses a **Bearer header only**. There are no cookies (`withCredentials` 0 matches), and no token in URLs, WebSockets or EventSource.

### 2. Authentication flow

#### 2.1 Login. VERIFIED (`Login.jsx:101-109`, `authStore.js:34-60`)

```mermaid
sequenceDiagram
  participant U as User
  participant L as Login.jsx
  participant S as authStore
  participant H as lib/http (api)
  participant B as Backend
  U->>L: submit email + password
  L->>S: login(email, password)
  S->>S: isLoading=true, error=null
  S->>H: POST /auth/login {email, password}
  H->>B: request (a stale Bearer header is attached if a token is still in storage)
  B-->>S: {access_token, refresh_token?}
  alt no access_token
    S->>S: throw "noToken", error set
  end
  S->>S: localStorage nexus_token (+ nexus_refresh if present); set token
  S->>H: GET /auth/me
  alt /auth/me ok
    S->>S: set user, isLoading=false
    S->>S: hydrateLanguageFromUser(user)
    L->>L: navigate(nextPath(?next=) or /dashboard)
  else /auth/me fails
    S->>S: remove both tokens, token=null, user=null, error=formatAuthError
    S-->>L: rethrow, so Login stays put and shows the store error
  end
```

- **Request body:** `{ email, password }` as JSON (`authStore.js:37`).
- **Response handling:** `access_token` is required (`:38-40`); `refresh_token` is optional (`:42-44`). Other response fields are ignored.
- **Error text** (`formatAuthError`, `:9-22`):
  1. a network error → `auth:errors.networkError`;
  2. otherwise **the server `detail`, if present, wins**;
  3. otherwise by status: 401 → `invalidCredentials`, 403 → `accountNotPermitted`, 404 → `loginEndpointNotFound`, 5xx → `serverError`;
  4. otherwise `err.message`.
- `Login.jsx` swallows the rejection (`:106-108`) and renders `error` from the store (`:172-176`). The submit button is disabled while `isLoading` (`:240`).
- **Redirect after login:** `nextPath()` (`Login.jsx:14-17`) accepts `?next=` only if it starts with `/` and not with `//` or `/\`; otherwise it uses `/dashboard`. This is tested in `Login.test.jsx:70-88`, including `//evil.example.com` and `https://…`.

#### 2.2 Loading the profile and restoring the session after a refresh. VERIFIED

1. When the module loads, `token: localStorage.getItem('nexus_token')` (`authStore.js:26`); `user` is `null`. The user object is **never stored**; it lives only in memory.
2. The first component that calls `useAuth()` runs the effect `token && !user && !userLoadError → fetchUser()` (`useAuth.js:7-13`). On a shell route that is the layout's `ProtectedRoute`, which shows a spinner until `user` is set (`ProtectedRoute.jsx:36-42`).
3. `fetchUser()` (`authStore.js:84-105`) calls `GET /auth/me` through `api`, so an expired access token is silently refreshed first (§3.4). Then:
   - **success:** set `user` and call `hydrateLanguageFromUser`;
   - **401, or 403 with `error_code === 'ACCOUNT_DEACTIVATED'`:** remove both tokens and set `token` and `user` to null. `ProtectedRoute` then redirects to `/login`;
   - **anything else** (network error, 5xx, any other 403): keep the session and set `userLoadError`. `ProtectedRoute` shows a Retry button (`ProtectedRoute.jsx:20-33`), and the effect does not refetch automatically.
4. `/` with a token redirects to `/dashboard` **before** `/auth/me` has answered (`AppRoutes.jsx:24`), because `isAuthenticated` is only `!!token`.

There is no de-duplication in `fetchUser`. Each mounted `useAuth()` consumer whose effect fires while `user` is null can call it. In practice only one guard is mounted while the user is loading, but in development `StrictMode` runs effects twice, so two `/auth/me` calls are expected there. That last point is PARTIALLY VERIFIED: inferred, not observed.

#### 2.3 Logout. VERIFIED (`authStore.js:62-82`)

```mermaid
sequenceDiagram
  participant UI as AppLayout Sign-out
  participant S as authStore.logout
  participant H as api
  participant B as Backend
  UI->>S: logout()
  S->>S: token = localStorage.nexus_token
  alt token present
    S->>H: POST /auth/logout (explicit Bearer header)
    par
      H->>B: revoke (best effort)
    and
      S->>S: 2000 ms timeout
    end
    Note over S: Promise.race; errors swallowed
  end
  S->>S: remove nexus_token and nexus_refresh; user=null, token=null
  S->>S: window.location.href = '/login' (full reload)
```

- It clears **only** `nexus_token` and `nexus_refresh`. `lang`, `nexus_lang_choice`, `nexus_theme`, `nexus-sidebar-collapsed` and `nx-workspace-name` survive logout (S5).
- The code comment says the server revoke "bumps token_version, killing the refresh token" (`:63-64`). That is a backend claim and is **UNVERIFIED**.
- The full reload resets every in-memory store and every pending page state.

### 3. Token management

#### 3.1 Storage locations. VERIFIED

| Key | Store | Written | Read | Removed |
|---|---|---|---|---|
| `nexus_token` (access) | `localStorage` | `authStore.js:41`; `http.js:80` | `authStore.js:26, 68`; `http.js:51`; `ShareReport.jsx:286` (presence check only) | `authStore.js:51, 78, 99`; `http.js:67` |
| `nexus_refresh` (refresh) | `localStorage` | `authStore.js:43`; `http.js:81` | `http.js:72, 108` | `authStore.js:52, 79, 100`; `http.js:68` |

These are the only token operations in non-test `src/`. Every removal clears **both** keys together, so clearing is consistent. Nothing calls `localStorage.clear()`.

#### 3.2 Request interceptor. VERIFIED (`http.js:50-56`)

Every request through `api` reads `localStorage.nexus_token` fresh and sets `Authorization: Bearer <token>`. If there is no token, no header is sent. Requests through `publicApi` (`publicHttp.js:7`) never carry the header. Requests with raw `fetch` (the 4 health checks, Task 3 C6) don't either.

#### 3.3 Refresh flow and the 401 response interceptor. VERIFIED (`http.js:64-132`)

```mermaid
flowchart TD
  E[api response error] --> A{status 401?}
  A -->|no| REJ[reject error]
  A -->|yes| AE{URL contains /auth/login, /auth/register or /auth/refresh?}
  AE -->|yes| REJ
  AE -->|no| RT{original._retry already set?}
  RT -->|yes| CLR[clearSession + hard redirect /login unless already there] --> REJ
  RT -->|no| SET[_retry = true] --> HR{nexus_refresh present?}
  HR -->|no| CLR
  HR -->|yes| SF[refreshAccessToken: reuse refreshInFlight or start performRefresh]
  SF --> PR[bare axios.post API_BASE_URL/auth/refresh with refresh_token]
  PR -->|ok, has access_token| ST[store new access token, and new refresh token if returned] --> RETRY["api(original): the interceptor attaches the new token"]
  PR -->|any error, including network| CLR2[clearSession + hard redirect /login] --> REJ
```

- **Single-flight:** the module-level `refreshInFlight` promise (`:64, 85-92`). Concurrent 401s that arrive while a refresh is pending all await the **same** promise, then each retries once. `.finally` resets it, so a 401 that arrives *after* the refresh has settled starts a new refresh. That works if the backend accepts the newly rotated refresh token; it is UNVERIFIED.
- **Loop prevention:** (1) `original._retry` allows one refresh per request, and a second 401 on the retry goes straight to `clearSession`. (2) The refresh call uses **bare `axios`**, not `api`, so its own 401 never re-enters the interceptor (`:74-78`). (3) The auth endpoints are excluded by substring match (`:100-103`).
- **Rotation:** the frontend stores a new `refresh_token` **if the response includes one** (`:81`). Whether the backend rotates tokens, and whether it detects reuse, is UNVERIFIED. The test mocks a rotated pair (`http.test.js:51-86`).
- **Renewal failure:** *any* failure of `performRefresh`, including a missing `access_token` in the response or a **network error**, clears both tokens and hard-redirects to `/login` (`:114-120`). No `?next=` is added.
- **The 2nd and 3rd redirect conditions only check `pathname !== '/login'`.** A failure while on `/` (where `RootGate` renders Login) still reloads to `/login`; that is harmless.
- **Expiry:** the code comment says "A short-lived access token expires every ~15 min" (`:59`). That is a backend claim and is UNVERIFIED. The frontend has **no proactive refresh**; it only reacts to a 401.

#### 3.4 How token clearing relates to the store. VERIFIED

`clearSession()` in `http.js` removes the storage keys but **does not update `authStore`**. Consistency depends on the hard redirect that follows (a full reload). `authStore.fetchUser` and `login` update both storage and the store.

### 4. Authorization and roles

#### 4.1 Roles. VERIFIED

- **Known roles** (`routeAccess.js:11-13`): `admin`, `assessor`, `manager`, `governance`, `analytics`, `candidate`. The legacy role `user` is mentioned in `routeAccess.js:85`, `reportAudience.js:24` and `users.js:35` (`isCandidateUser` treats `user` as a candidate).
- **Source:** `user.role` from the `GET /auth/me` response. It is not taken from the JWT, and it is not stored.
- **Fallback:** a missing, legacy or unknown role is treated as `candidate` by:
  - `canAccess` (`routeAccess.js:91`);
  - `reportAudience.policyFor` (`:25`);
  - `ROLE_NAV` (`AppLayout.jsx:927`);
  - `ROLE_DASHBOARDS` (`DashboardRouter.jsx:18`).

  One gap: `ProtectedRoute`'s unused `allowedRoles` branch compares the raw role with no fallback (`ProtectedRoute.jsx:45`).

#### 4.2 How `authStore`, `routeAccess` and `ProtectedRoute` relate. VERIFIED

`ProtectedRoute` reads `isAuthenticated`, `user`, `userLoadError` and `fetchUser` from `useAuth()`, then calls `canAccess(user.role, routePath)`. It checks in this order:

1. sign-in;
2. load error;
3. still loading;
4. `allowedRoles`;
5. `routePath`.

Full detail is in [04-routing-and-layouts.md §4.2](04-routing-and-layouts.md). `routeAccess.js:5-6` says: "This is UX and defence in depth only — the backend must still check roles on every endpoint."

#### 4.3 Role checks outside the router. VERIFIED (UI gating only)

| Where | Check | Effect |
|---|---|---|
| `ReportViewer.jsx:1256-1260` | `allowedAudiencesForRole` | Redirects a disallowed `:audience` before fetching |
| `ReportViewer.jsx:1277, 1306` | `audience === 'admin'`; role is admin or assessor | Shows governance and facet sections and raw scores; "generate" option |
| `ReportList.jsx:227, 277, 281, 374-376` | admin; staff list | Staff see `AdminReports`, candidates their own; generate button for admin and assessor |
| `BlueprintList.jsx:130` | admin or governance | Lifecycle actions (submit, approve, validate, deprecate, archive) |
| `BlueprintApprovalPanel.jsx:22, 49` | admin, governance or assessor | Renders the approval panel |
| `SessionFormEditor.jsx:37` | `role !== 'assessor'` | Item editing |
| `Sessions.jsx:64` | `canAccess(role, '/admin/qc')` | QC link |
| `Dashboard.jsx:474` | admin **or analytics** (`isAdmin`) | Loads platform stats. It is only reachable by admin through `DashboardRouter`, so the analytics branch is dead there. |
| `AppLayout.jsx:598-599` | `role === 'admin'` | Admin nav |
| `NotificationBell.jsx:34`, `CandidateDashboard.jsx:53`, `ManagerDashboard.jsx:22`, `NotificationsCenter.jsx:44`, `CompletionScreen.jsx:17` | `defaultAudienceForRole` | Which report link to build |

**None of these is a security boundary.** They hide UI; the backend must refuse the matching API calls. Whether it does is UNVERIFIED.

#### 4.4 Record-level authorization. VERIFIED absent in the frontend

No frontend code checks that a session, report, blueprint or reviewer assignment belongs to the current user. Routes such as `/assessment/:sessionId`, `/reports/:sessionId/:audience` and `/reviewer/blueprints/:id` rely on the API's answer. `BlueprintEndorsement.jsx:29-30` fetches the blueprint's reviewers and `/auth/me` to find "my reviewer" record, which is a UI lookup, not enforcement.

### 5. Protected routes and redirects. VERIFIED

Covered in detail in [04-routing-and-layouts.md §4 and §7.3](04-routing-and-layouts.md). The points that matter for auth:

- **Not signed in** → `<Navigate to="/login" replace />`. The current URL is **not** kept (`ProtectedRoute.jsx:16`).
- **Role denied** → `/unauthorized` (`:46, 49`).
- **`?next=`** is honoured by `Login` (safe paths only). The **only producer** is the shared-report sign-in prompt (`ShareReport.jsx:379`). The interceptor redirects and logout redirect go to a bare `/login`.
- **Signed-in user on `/login`**: the form is shown, with no redirect (`AppRoutes.jsx:89`).
- **Sign-in but no role check:** `/assessment/:sessionId` and `/reviewer/blueprints/:id`; `/dashboard`, `/profile`, `/settings`, `/notifications` and `/help` are open to any signed-in role.

### 6. Edge-case behaviour. VERIFIED from code unless marked

| Scenario | Frontend behaviour | Evidence |
|---|---|---|
| Invalid credentials | 401 on `/auth/login` is excluded from refresh; the server `detail` or "invalid credentials" text is shown; no navigation | `http.js:100-106`; `authStore.js:9-22, 56-58`; `Login.jsx:103-108` |
| Network failure during login | "network error" message; stays on login | `authStore.js:11-13` |
| Login ok but `/auth/me` fails | Tokens removed; error shown; stays on login. If `/auth/me` returns 401, the interceptor first tries a refresh, and a failed refresh hard-reloads to `/login` | `authStore.js:46-55`; `http.js:106-121` |
| `/auth/me` fails on a later load: network or 5xx | Session kept; Retry screen | `authStore.js:101-103`; `ProtectedRoute.jsx:20-33` |
| `/auth/me` 401 after refresh failed, or 403 `ACCOUNT_DEACTIVATED` | Tokens cleared → `/login` | `authStore.js:97-100` |
| Access token expires mid-session | The next API 401 → silent refresh → the request is retried once. A 401 on the retry → logged out. | `http.js:106-129` |
| Refresh token expired or rejected | `clearSession` → hard redirect `/login`; the original promise rejects; no `next` | `http.js:114-120` |
| **Network error during refresh** | Treated like a rejection: **logged out** | `http.js:114` (bare `catch`) |
| Multiple concurrent 401s | One shared `/auth/refresh`; each request retries once | `http.js:85-92` |
| Deactivated user, mid-session | Only detected by `fetchUser` (on the next full load). On other endpoints a 403 is not handled specially by the interceptor, so the page shows its own error. What the backend returns there is UNVERIFIED. | `authStore.js:96-97`; `http.js:95-131` |
| Logout while requests are in flight | Storage cleared, then a full reload, which aborts pending XHRs. A pending **refresh** that resolves after the cleanup but before unload would **write the tokens back** (S3; timing-dependent, UNVERIFIED at runtime). | `authStore.js:78-81`; `http.js:80-81` |
| Logout with an expired access token | `/auth/logout` is not an excluded auth endpoint, so a 401 triggers a refresh and a retry within the 2 s race. On timeout, local logout proceeds anyway. | `authStore.js:69-77`; `http.js:100-113` |
| Browser refresh with a valid session | Token from storage → spinner → `/auth/me` → page | §2.2 |
| Logout in another tab | No `storage` listener. This tab keeps its in-memory `user` until its next request carries no token → 401 → no refresh token → `clearSession` and redirect. | Scan: 0 `storage` listeners |
| **Another user logs in in another tab** | This tab still shows the old `user` (memory) while `api` sends the **new** user's token from shared `localStorage`. The identity is mixed until a reload (S4). | `http.js:51`; no `storage` listener |
| `/auth/register` (admin creating users) returns 401 | `/auth/register` is in the exclusion list, so there is **no refresh and no logout**; the admin sees an error even though a refresh would succeed (S7) | `http.js:102`; `UserManagement.jsx:134`; `CreateCandidate.jsx:110` |
| Password change | `POST /auth/me/password`; only a success message. Whether the backend revokes other sessions or tokens is UNVERIFIED. | `Profile.jsx:104-110` |

### 7. Security review (frontend)

#### 7.1 Confirmed security findings (VERIFIED from code)

| # | Severity | Finding | Evidence |
|---|---|---|---|
| S1 | Medium | **The access and refresh tokens are both in `localStorage`.** Any script running on the origin (XSS, a compromised dependency, a malicious extension with page access) can read the long-lived refresh token and mint access tokens until it expires or is revoked. | `authStore.js:41-43`; `http.js:80-81` |
| S2 | Medium | **The CSP is report-only.** `docker-nginx.conf:43, 49` sends `Content-Security-Policy-Report-Only`, so it blocks nothing today. Even when enforced, `script-src` allows the whole of `https://unpkg.com` (for Spline), which would weaken XSS protection. | `docker-nginx.conf:26-31, 43, 49` |
| S3 | Low | **A refresh can resurrect a session after logout.** `performRefresh` writes tokens unconditionally on success. If a refresh is in flight (for example the `/auth/logout` 401 path) and resolves after `logout` cleared storage but before the page unloads, the tokens are written back. Timing-dependent; not observed. | `authStore.js:73-81`; `http.js:76-81` |
| S4 | Low | **No cross-tab session sync.** A logout or a different login in another tab is not reflected until the next request or a reload, and the UI identity can differ from the token being sent. | No `storage` / `BroadcastChannel` listener |
| S5 | Low | **Logout leaves per-user preferences in storage.** `nexus_lang_choice` survives, and `hydrateLanguageFromUser` pushes a stored local choice **to the server** when it differs (`hydrate.js:32-35`). The next user on a shared browser can have their saved `preferred_language` overwritten. No credentials or PII are left. `nx-workspace-name` (workspace name) also survives. | `authStore.js:78-79`; `hydrate.js:23-35`; `OnboardingWizard.jsx:41, 62` |
| S6 | Low | The store's `token` is not updated by a refresh or by `clearSession`; it is kept in step only by a hard reload. This is not exploitable, but it is a source of drift (Task 3 C4). | `http.js:66-69, 80` |
| S7 | Low | `/auth/register` is excluded from the refresh path, so staff user creation fails after access-token expiry instead of refreshing. That it is an authenticated endpoint is inferred from its callers (admin and assessor pages). | `http.js:102` |
| S8 | Low | A network error during refresh logs the user out, the same as a rejected refresh token. | `http.js:114-120` |

**Positive controls (VERIFIED):**

- an open-redirect-safe `?next=` (tested);
- no `dangerouslySetInnerHTML` or `innerHTML` in non-test `src/`;
- no token in URLs or query strings;
- a separate `publicApi` with no credentials for public shared links;
- the shared-report viewer refuses `admin`-audience reports (`ShareReport.jsx:279-282`);
- the refresh is single-flight, and the retry limit is enforced;
- the refresh call is isolated from the interceptors;
- tokens are always cleared as a pair;
- logout attempts a server-side revoke with a timeout;
- a deactivated account is signed out on profile load;
- `frame-ancestors 'none'` and `object-src 'none'` are in the CSP, once it is enforced.

#### 7.2 Potential risks (not confirmed)

| # | Risk | Status |
|---|---|---|
| R1 | XSS impact is the full account takeover for the refresh-token lifetime (S1 combined with S2). How likely it is depends on whether any XSS vector exists, and none was found in this scan. | UNVERIFIED |
| R2 | If the backend does **not** rotate refresh tokens or detect reuse, a stolen refresh token stays valid until it expires | UNVERIFIED (backend) |
| R3 | If the backend does not enforce roles and record ownership on every endpoint, the frontend guards are bypassable by calling the API directly | UNVERIFIED (backend); the frontend says it relies on the backend (`routeAccess.js:5-6`, `reportAudience.js:12`) |
| R4 | If `/auth/logout` does not actually revoke the refresh token, a stolen token survives logout | UNVERIFIED (backend; the code comment claims `token_version`) |
| R5 | Third-party runtime content (Spline scene from `prod.spline.design`; the CSP allows unpkg and gstatic) increases the supply-chain surface on the login page | PARTIALLY VERIFIED (config) |

#### 7.3 Backend questions (cannot be verified from this repository)

1. What are the access and refresh token lifetimes? The code comment says ~15 min for the access token.
2. Does `/auth/refresh` rotate refresh tokens, detect reuse, and accept the new token immediately after a concurrent refresh?
3. Does `/auth/logout` revoke the refresh token (`token_version`, as the comment says)? Does a password change revoke the other sessions?
4. Is every endpoint protected by role checks **and** record ownership checks? This matters for sessions, reports and audiences, blueprints and reviewers, and shares.
5. Does `/auth/register` require auth and admin or assessor rights, and does it enforce the `candidate_limit` and quota server-side?
6. What does a deactivated user receive on ordinary endpoints (401, or 403 `ACCOUNT_DEACTIVATED`)?
7. Does the login endpoint rate-limit or lock out after failed attempts?

### 8. Tests

#### 8.1 What is covered. VERIFIED (case names and bodies read)

| File | Covers |
|---|---|
| `src/store/authStore.test.js` (13 cases) | token hydration from storage; login success and storing the refresh token; login error and rethrow; logout clears state and storage; server revoke; revoke 401 still logs out; revoke hang gives up after 2 s; no revoke without a token; `fetchUser` clears the session on 401; keeps the session on network error, 500 and other 403s; signs out on `ACCOUNT_DEACTIVATED`; clears the load error on success |
| `src/lib/http.test.js` (8) | base URL from env; Bearer header attached or absent; 401 → refresh → retry with a rotated pair; failed refresh clears both tokens; no refresh without a refresh token |
| `src/pages/Login/Login.test.jsx` (6) | the form renders; submit → `login` and `/dashboard`; `?next=` safe and unsafe cases; a rejection does not navigate; the error is displayed; the loading state |
| `src/components/layout/ProtectedRoute.test.jsx` (6) | redirect to `/login`; loading; `/unauthorized` on a role mismatch; renders when allowed; Retry on load failure |
| `src/routes/__tests__/routeAccess.test.js`, `AppRoutes.guard.test.jsx` | `canAccess` rules, the unknown and legacy role fallback, route and nav parity, the URL-typing guard |
| `ReportViewer.audience.test.jsx`, `DashboardRouter.test.jsx` | the audience guard per role; the role → dashboard mapping |

#### 8.2 Important gaps (no test found)

- **Concurrent 401s sharing one refresh** (single-flight). Only the single-request path is tested.
- **A 401 on the retried request** (the `_retry` loop guard) and a refresh response with no `access_token`.
- A **network error during refresh** (S8), and the redirect branch: tests run with `pathname === '/login'` to skip it (`http.test.js:89, 111`).
- The `/auth/register` and `/auth/login` exclusions (S7).
- Login where `/auth/me` fails after the token is stored (the clean-up at `authStore.js:50-54`).
- The `refreshInFlight` reset after settle; a second refresh after the first completes.
- Logout racing a pending refresh (S3); cross-tab behaviour (S4); cleanup of preferences on logout (S5).
- The store `token` drifting after a refresh (S6).
- `useAuth`'s auto-fetch effect and that it does not refetch after an error. This is covered only indirectly by mocking.

## Important code references

- `src/store/authStore.js:9-22` `formatAuthError`; `:26` token hydration; `:34-60` `login`; `:62-82` `logout`; `:84-105` `fetchUser`
- `src/hooks/useAuth.js:7-15`: auto-fetch effect; `isAuthenticated = !!token`
- `src/lib/http.js:50-56` request interceptor; `:64-92` single-flight refresh; `:95-132` 401 interceptor
- `src/lib/publicHttp.js:7`: an unauthenticated client
- `src/pages/Login/Login.jsx:14-17` `nextPath`; `:101-109` submit
- `src/components/layout/ProtectedRoute.jsx:15-52`; `src/routes/routeAccess.js:11-13, 87-92`
- `src/lib/reportAudience.js:15-33`; `src/pages/Reports/ReportViewer.jsx:1252-1262`
- `src/i18n/hydrate.js:20-36`: language hydration on login and `/auth/me`
- `docker-nginx.conf:26-31, 43, 49`: CSP (report-only)

## Practical debugging guide

| Symptom | Look at |
|---|---|
| "Logged out randomly" | The `http.js:114-128` branches: a refresh failure (including a network error), no `nexus_refresh` in storage, a 401 on the retry. Check the DevTools Network tab for `/auth/refresh`. |
| Infinite spinner after reload | `useAuth.js:10` effect conditions; `/auth/me` pending; `ProtectedRoute.jsx:36-42` |
| Retry screen after reload | `/auth/me` returned a network error, 5xx or non-deactivation 403 (`authStore.js:101-103`) |
| Login shows "invalid credentials" while the server says something else | `formatAuthError`: the server `detail` wins over the status mapping (`authStore.js:15-16`) |
| Login succeeds then bounces back | `/auth/me` failed after the token was stored (`authStore.js:50-54`) |
| After login, the wrong page | `nextPath` (`Login.jsx:14-17`); no `?next=` is added by guards or interceptors |
| `/unauthorized` for a valid user | `user.role` value from `/auth/me`; unknown → candidate (`routeAccess.js:91`); `ROUTE_ROLES` key spelling |
| Admin "create user" fails with 401 | The `/auth/register` exclusion (`http.js:102`) |
| Wrong language after another user logged out | `nexus_lang_choice` left in storage (`hydrate.js:23-35`) |
| Inspect state | DevTools → Application → Local Storage: `nexus_token`, `nexus_refresh`. Zustand: `useAuthStore.getState()`, which is not exposed globally; use React DevTools. |

## Dependencies and relationships

- Bootstrap, the store pattern, the API client: [03-application-architecture.md](03-application-architecture.md) (§5 API, §7 auth flow, C4, C8, P1)
- Route guards, the role table, redirects: [04-routing-and-layouts.md](04-routing-and-layouts.md) (§4, §7.3, §8)
- API endpoints in general: [08-api-integration.md](08-api-integration.md)
- Language hydration: [11-i18n-and-rtl.md](11-i18n-and-rtl.md)
- CSP and deploy config: [01-tech-stack.md](01-tech-stack.md)

**Consistency with earlier docs:** Task 3's P1 (refresh token in localStorage, potential) is restated here as the confirmed storage fact S1. The risk it creates is still conditional on XSS (R1). Task 3 C4 corresponds to S6, and C8 is restated in §5. No conflicts with the current source were found.

## Unresolved questions

- [ ] All backend questions in §7.3 (lifetimes, rotation and reuse detection, logout and password revocation, server-side role and ownership checks, `/auth/register` auth, the deactivated-user response, rate limiting).
- [ ] Is moving the refresh token to an `HttpOnly` cookie, or enforcing the CSP, planned (S1, S2)?
- [ ] Should a network error during refresh keep the session and allow a retry, instead of logging out (S8)?
- [ ] Is excluding `/auth/register` from refresh intentional (S7)?
- [ ] Should logout clear `nexus_lang_choice` and `nx-workspace-name` (S5), and should tabs sync through the `storage` event (S4)?
- [ ] Runtime checks not done: the S3 race, the double `/auth/me` under StrictMode, and the actual 403 payload for deactivated users.

## Verification status

| Section | Status | Last checked |
|---|---|---|
| Login, logout, `fetchUser`, session restoration | VERIFIED | 2026-11-19 |
| Token storage and all read, write and remove sites | VERIFIED | 2026-11-19 |
| Interceptors, single-flight refresh, retry and loop guards | VERIFIED (code); concurrent behaviour is not tested | 2026-11-19 |
| Role model, fallback, in-page role checks | VERIFIED | 2026-11-19 |
| Protected routes and redirects | VERIFIED (see 04) | 2026-11-19 |
| Edge cases (§6) | VERIFIED from code; S3 race and deactivated-user payload UNVERIFIED | 2026-11-19 |
| Confirmed security findings S1–S8 | VERIFIED | 2026-11-19 |
| Potential risks R1–R5 | UNVERIFIED / PARTIALLY VERIFIED as labelled | 2026-11-19 |
| Backend token lifetime, rotation, revocation, authorization | UNVERIFIED (no backend source) | — |
| Test coverage inventory | VERIFIED | 2026-11-19 |
