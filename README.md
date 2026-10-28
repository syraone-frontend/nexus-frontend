# NEXUS Frontend

The web app for the NEXUS assessment platform: candidates take assessments, and staff (admin, assessor, manager, governance, analytics) build blueprints, assign sessions and read reports. English and Arabic (RTL).

**Stack:** React 19 · Vite 8 · react-router 7 · Zustand · axios · i18next · Tailwind 4 + shadcn · Vitest + Testing Library.

## Getting started

**Prerequisites:** Node **24** (the version CI and the Docker image use; Node 20.14 cannot run the tests) and the NEXUS backend running locally on `http://localhost:8000`.

```bash
npm ci
cp .env.example .env.local   # then adjust values
npm run dev                  # http://localhost:5173
```

### Environment variables

| Name | Used by | Purpose |
|---|---|---|
| `VITE_API_URL` | app (build time) | Backend API base, e.g. `http://localhost:8000/api/v1` or a relative `/api/v1` |
| `VITE_DEV_PROXY_TARGET` | `npm run dev` only | Where the dev server proxies `/api` (default `http://127.0.0.1:8000`) |
| `VITE_DEV_POLLING` | `npm run dev` only | `1` = polling file watcher, for hosts that hit the inotify limit (ENOSPC) |
| `NEXUS_AUDIT_EMAIL`, `NEXUS_AUDIT_PASSWORD` | `tests/ui-audit.mjs` | Login for the live UI audit script (required) |
| `NEXUS_AUDIT_BASE_URL`, `CHROME_PATH`, `NEXUS_AUDIT_SHOTS` | `tests/ui-audit.mjs` | Optional target URL, Chrome binary and screenshot folder |

Never commit real values. `.env` and `.env.*` are git-ignored, except `.env.example` and `.env.production`.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with HMR |
| `npm test` | Unit tests (Vitest, jsdom) |
| `npm run test:watch` | Tests in watch mode |
| `npm run lint` | ESLint |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the built `dist/` |

## Project structure

```
src/
  api/          backend calls grouped by resource (reports.js, sessionReport.js, …)
  components/   shared UI: layout/ (AppLayout, ProtectedRoute, navConfig), common/, ui/ (shadcn)
  hooks/        useAuth, useFilters, useTheme, …
  i18n/         i18next setup + locales/{en,ar}/*.json
  lib/          framework-free helpers: http client, errorDetail, reportAudience, mapWithConcurrency, …
  pages/        one folder per screen, with its tests in __tests__/
  routes/       AppRoutes (router) and routeAccess (route → allowed roles)
  store/        Zustand stores (auth, toasts)
  utils/        formatting helpers (dates, digits)
mockups/        static design prototypes (not deployed)
tests/          ui-audit.mjs (live browser audit with puppeteer-core)
```

## Conventions

- **Every user-visible string goes through i18next**, with the key added to **both** `locales/en` and `locales/ar`. A coverage test checks parity.
- **Layout must work in RTL.** Prefer logical CSS (`ms-`/`me-`, `ps-`/`pe-`, `start-`/`end-`, `inset-inline-*`) over `left`/`right`.
- **Show API errors with `errorDetail(err)` or `translateError(err)`.** Never render `err.response.data.detail` directly: FastAPI returns arrays or objects there, and rendering them crashes the page. A lint rule enforces this.
- **Access control in the UI:**
  - `src/routes/routeAccess.js` decides which roles may open each route. Add new routes there, or they are denied.
  - `src/lib/reportAudience.js` decides which report audience each role sees.
  - Both are defence in depth only: the backend must check too.
- **Put new helpers in their own module, not in `lib/http.js`.** About 40 tests mock `@/lib/http` with a fixed factory, so a new named export there breaks them.
- **For many requests, use `mapWithConcurrency`** instead of `await` inside a loop.
- **Report PDFs go through `src/api/reports.js`** (`downloadReportPdf`, `fetchReportPdf`, `saveBlob`).

### Adding a page

1. Create `src/pages/<Area>/<Page>.jsx`, with tests in `src/pages/<Area>/__tests__/`.
2. Add a lazy route in `src/routes/AppRoutes.jsx`, wrapped with `guard('<path>', …)`.
3. Add the path and its allowed roles to `ROUTE_ROLES` in `src/routes/routeAccess.js`.
4. If it belongs in the sidebar, add it to `src/components/layout/navConfig.js`. A test checks that every sidebar link is allowed for its role.
5. Add the strings in `en` and `ar`.

### Large files

Several pages are very large (e.g. `ReportViewer.jsx`, `Dashboard.jsx`). Don't split them in one go. When you change a sub-component, move it into a sibling file in the same PR.

## CI/CD

- **`ci.yml`:** lint, tests and build, on every PR into `main` or `dev`.
- **`cd-dev.yml`:** on push to `dev`, runs CI, then builds the Docker image, scans it with Trivy (any fixable CRITICAL fails the deploy) and deploys the dev stack.
- **`cd.yml`:** the same for `main` → production (gated by the `ENABLE_CD` repo variable).
- **`rollback.yml`:** manual redeploy of an earlier image tag (`fe-<sha>` / `fe-dev-<sha>`).

Branch from `dev`, open a PR into `dev`, and promote `dev` to `main` once it's verified on the dev stack.

## Live UI audit

```bash
NEXUS_AUDIT_EMAIL=… NEXUS_AUDIT_PASSWORD=… node tests/ui-audit.mjs
```

It walks the main screens in a real Chrome and saves screenshots. Use a test account, and never commit its credentials.
