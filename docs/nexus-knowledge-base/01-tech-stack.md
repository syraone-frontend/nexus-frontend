# Tech Stack

> **Verification status:** VERIFIED for the dependency inventory and build configuration. PARTIALLY VERIFIED for how deeply some packages are used (see the per-row labels).

## Purpose

List the frameworks, libraries, build tools and runtime versions the frontend uses, with versions confirmed from `package.json`, `package-lock.json` and the config files. Each package's usage is proven by the source files that import it.

## Last verified date

2026-11-18. Branch `dev`, HEAD `e8614fe`. Analyzed in Task 1.

## Source files inspected

- `package.json`: declared dependencies and scripts
- `package-lock.json`: installed versions (lockfileVersion 3)
- `vite.config.js`: dev server, build, aliases and Vitest config
- `jsconfig.json`: path alias for editors
- `eslint.config.js`: lint rules
- `components.json`: shadcn CLI config
- `index.html`: HTML entry
- `src/main.jsx`, `src/App.jsx`: JS entry and root component
- `src/index.css` (first 60 of 921 lines): Tailwind entry and theme tokens
- `src/fonts/latin.js`, `src/fonts/arabic.js`: font loading
- `src/i18n/index.js`: i18next init
- `src/lib/http.js` (first 50 lines), `src/lib/publicHttp.js`, `src/lib/apiBase.js`, `src/lib/utils.js`
- `src/store/authStore.js`, `confirmStore.js`, `toastStore.js` (headers only)
- `src/components/ui/spline-scene.jsx`
- `src/test/setup.js`: Vitest setup
- `Dockerfile`, `docker-nginx.conf`, `.dockerignore`, `vercel.json`
- `.github/workflows/ci.yml`, `build-deploy.yml`, and the first lines of `cd.yml`, `cd-dev.yml`, `rollback.yml`
- `.gitignore`, `.env.example`. For `.env`, `.env.development` and `.env.production`, only variable **names** were read, never values.
- `README.md`
- An import scan over `src/` and `tests/` for every dependency (the method is described at the end of this file)

## Verified findings

### Language: JavaScript only (VERIFIED)

- `src/` has 239 `.jsx` files, 111 `.js`, 18 `.json`, 13 `.css` and 1 `.snap`. There are **no** `.ts` or `.tsx` files.
- There is no `tsconfig.json`. `jsconfig.json` exists only to tell editors about the `@/*` path alias.
- `components.json` sets `"tsx": false`.
- `@types/react` and `@types/react-dom` are installed, but nothing compiles TypeScript. They most likely give editors autocomplete for React. That is an inference, not a verified fact.

### Runtime and package manager (VERIFIED)

- **npm**: `package-lock.json` is the only lockfile, and CI runs `npm ci`.
- **Node 24** in CI (`.github/workflows/ci.yml:25`) and in the Docker build image (`Dockerfile:2`, `node:24-alpine`). `package.json` has no `engines` field and there is no `.nvmrc`. `README.md` says Node 24 is required.
- `package.json` sets `"type": "module"`, so the project uses ES modules everywhere.

### Dependency inventory

"Files" counts the source files under `src/` and `tests/` that import the package, test files included. Versions are the installed versions from `package-lock.json`.

#### 1. Core framework

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| react | 19.2.4 | UI library | VERIFIED | `src/main.jsx:1`, `src/App.jsx:1` |
| react-dom | 19.2.4 | Renders React into the DOM | VERIFIED | `src/main.jsx:2` (`createRoot`) |

#### 2. Build tools

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| vite | 8.0.7 (declared `^8.0.4`) | Dev server and bundler | VERIFIED | `vite.config.js`, `package.json` scripts |
| @vitejs/plugin-react | 6.0.1 | JSX transform and Fast Refresh for React in Vite | VERIFIED | `vite.config.js:5,13` |
| @tailwindcss/vite | 4.2.2 | Runs Tailwind as a Vite plugin | VERIFIED | `vite.config.js:6,13` |

#### 3. Routing

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| react-router-dom | 7.14.0 | Client-side routing | VERIFIED (118 files) | `src/routes/AppRoutes.jsx:2` uses `BrowserRouter`, `Routes`, `Route`, `Navigate`. The file contains 46 `lazy(` calls. Details are deferred to phase 04. |

#### 4. State management

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| zustand | 5.0.12 | Global stores | VERIFIED (3 stores) | `src/store/authStore.js:1`, `src/store/confirmStore.js:1`, `src/store/toastStore.js:1` |

There is no server-state cache library such as React Query or SWR in `package.json`. How data fetching is cached is deferred to phase 09.

#### 5. API communication

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| axios | 1.14.0 | HTTP client | VERIFIED | Authenticated client: `src/lib/http.js:42` (`axios.create`) with a JWT request interceptor at `src/lib/http.js:49-50`. Public client: `src/lib/publicHttp.js:7`, with no interceptors. |

#### 6. UI libraries

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| @base-ui/react | 1.3.0 | Headless UI primitives behind the shadcn components | VERIFIED (7 files) | `src/components/ui/badge.jsx`, `button.jsx`, `dialog.jsx`, `input.jsx`, and others |
| shadcn | 4.2.0 | shadcn CLI plus its Tailwind CSS preset | VERIFIED (CSS only) | `src/index.css:3` `@import "shadcn/tailwind.css"`. CLI settings are in `components.json` (style `base-nova`, aliases `@/components/ui` and `@/lib/utils`). |
| lucide-react | 1.7.0 | Icon set | VERIFIED (9 files) | e.g. `src/components/common/LanguageSwitcher.jsx`, `src/components/filters/SearchFilter.jsx`. The low count suggests other icon sources may exist (UNVERIFIED, phase 10). |
| class-variance-authority | 0.7.1 | Variant-based className builder | VERIFIED (3 files) | `src/components/ui/badge.jsx`, `button.jsx`, `tabs.jsx` |
| @splinetool/react-spline | 4.1.0 | Embeds a 3D Spline scene | VERIFIED | Lazy-loaded in `src/components/ui/spline-scene.jsx:2`. Its only consumer is `src/pages/Login/Login.jsx`. |
| @splinetool/runtime | 1.12.81 | Spline rendering engine | VERIFIED (indirectly) | No direct import. It is a required peer dependency of `@splinetool/react-spline` (according to its `package.json`), so it is needed. |

The shadcn components in `src/components/ui/` are `badge`, `button`, `card`, `dialog`, `input`, `label`, `select`, `separator`, `table` and `tabs`, plus the custom `spline-scene`. All of them are imported from outside `ui/`. The most used are `card` (33 imports), `button` (32) and `badge` (20).

#### 7. Styling

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| tailwindcss | 4.2.2 | Utility CSS framework (v4, CSS-first config) | VERIFIED | `src/index.css:1` `@import "tailwindcss"` |
| tailwind-merge | 3.5.0 | Resolves conflicting Tailwind classes | VERIFIED | `src/lib/utils.js:2` (`cn()` helper) |
| clsx | 2.1.1 | Builds conditional className strings | VERIFIED | `src/lib/utils.js:1` |
| @fontsource/inter, ibm-plex-sans, ibm-plex-mono, instrument-serif, outfit, jetbrains-mono | 5.2.7 to 5.2.8 | Self-hosted Latin fonts | VERIFIED | `src/fonts/latin.js`, imported at `src/main.jsx:3`. JetBrains Mono is also imported at `src/index.css:6-7`. |
| @fontsource/ibm-plex-sans-arabic, noto-naskh-arabic, noto-sans-arabic | 5.2.9 to 5.2.11 | Self-hosted Arabic fonts | VERIFIED | `src/fonts/arabic.js`, loaded with a dynamic `import()` only when the language is Arabic (`src/App.jsx:15-17`) |
| @fontsource-variable/geist | 5.2.8 | Geist variable font | **NOT USED (as far as observed)** | No import anywhere in `src/` and no "geist" string in any JS, JSX or CSS file. Probably left over from the shadcn init. |

Besides `src/index.css`, there are 12 component-level CSS files, for example `src/pages/Reports/report-theme.css` and `src/pages/Admin/AgentIntake/AgentIntake.css`. Details are deferred to phase 10.

#### 8. Animations

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| framer-motion | 12.38.0 | JS animation library | VERIFIED (narrow) | Imported only in `src/components/common/ScrollReveal.jsx`, which `src/pages/Dashboard/Dashboard.jsx:14` uses |
| tw-animate-css | 1.4.0 | Tailwind animation utility classes (`animate-in`, `fade-in-*`, …) | VERIFIED | `src/index.css:2`. The classes appear in `src/components/common/Toaster.jsx`, `src/components/ui/dialog.jsx` and `src/components/ui/select.jsx`. |

#### 9. Charts and visualization

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| recharts | 3.8.1 | Charts | VERIFIED (3 files) | `src/pages/Analytics/AnalyticsDashboard.jsx`, `src/pages/Dashboard/Dashboard.jsx`, `src/pages/Dashboard/DashboardCharts.jsx` |

#### 10. Internationalization

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| i18next | 26.0.8 | Translation engine | VERIFIED | `src/i18n/index.js:1,50-71` |
| react-i18next | 17.0.6 | React bindings (`useTranslation`) | VERIFIED (99 files) | `src/App.jsx:2`, `src/i18n/index.js:2` |
| i18next-browser-languagedetector | 8.2.1 | Detects the language from localStorage, then the browser | VERIFIED | `src/i18n/index.js:3,51,64-68` |

Configuration summary (`src/i18n/index.js`): the languages are `en` and `ar`, with English as the fallback. There are 9 namespaces (`common`, `auth`, `dashboard`, `assessment`, `reports`, `admin`, `glossary`, `errors`, `candidates`), and all JSON files are bundled statically. The chosen language is cached under the localStorage key `lang`. Suspense is turned off. `src/App.jsx:8-11` sets `<html lang>` and `dir="rtl"` when the language is Arabic. Details are deferred to phase 11.

#### 11. Testing

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| vitest | 4.1.4 | Test runner | VERIFIED | `package.json` scripts `test` and `test:watch`. Config is at `vite.config.js:36-41`. |
| jsdom | 29.0.2 | Browser-like DOM for tests | VERIFIED | `vite.config.js:38` `environment: 'jsdom'` |
| @testing-library/react | 16.3.2 | Renders components in tests | VERIFIED (113 files) | e.g. `src/components/common/EmptyState.test.jsx` |
| @testing-library/jest-dom | 6.9.1 | DOM assertions (`toBeInTheDocument`, …) | VERIFIED | `src/test/setup.js:1` |
| @testing-library/user-event | 14.6.1 | Simulates user interaction | VERIFIED (6 files) | e.g. `src/pages/Login/Login.test.jsx` |
| puppeteer-core | 24.40.0 | Drives a real Chrome for the live UI audit | VERIFIED | `tests/ui-audit.mjs`. It is not part of `npm test`, and `tests/` is excluded from the Docker image (`.dockerignore`). |

There are 158 `*.test.*` and `*.spec.*` files under `src/`. The suite was **not run** in this task.

#### 12. Code quality

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| eslint | 9.39.4 | Linter (flat config) | VERIFIED | `eslint.config.js` |
| @eslint/js | 9.39.4 | ESLint recommended rules | VERIFIED | `eslint.config.js:1,12` |
| eslint-plugin-react-hooks | 7.0.1 | Rules of Hooks | VERIFIED | `eslint.config.js:3,13` |
| eslint-plugin-react-refresh | 0.5.2 | Keeps modules compatible with Fast Refresh | VERIFIED | `eslint.config.js:4,14` |
| globals | 17.4.0 | Browser global definitions | VERIFIED | `eslint.config.js:2,18` |

There is no Prettier or other formatter config in the repo root.

#### 13. Utilities

`clsx` and `tailwind-merge` are combined in `cn()` (`src/lib/utils.js:4-6`). There are no date, lodash or validation libraries in `package.json`. The README says formatting helpers live in `src/utils/` (UNVERIFIED, phase 02).

#### 14. Other

| Package | Version | Purpose | Used? | Evidence |
|---|---|---|---|---|
| @types/react, @types/react-dom | 19.2.14 / 19.2.3 | Type definitions | UNVERIFIED (editor-only, inferred) | No TypeScript compiler is configured |

### Development configuration (VERIFIED)

**Vite dev server** (`vite.config.js:24-33`)
- `npm run dev` runs `vite`. The default port is 5173 according to the README; the config does not set it.
- **Proxy:** requests to `/api` and `/health` are forwarded to `VITE_DEV_PROXY_TARGET`, or to `http://127.0.0.1:8000` when that is unset, with `changeOrigin: true`. This only matters when `VITE_API_URL` is a relative path such as `/api/v1`.
- **File watcher:** setting `VITE_DEV_POLLING=1` switches to polling every 300 ms, for hosts that hit the inotify watch limit.
- `loadEnv(mode, __dirname, '')` loads **all** env vars for use inside the config file. Only `VITE_*` vars reach browser code; that is Vite's default behavior and the config does not change it.

**Production build** (`vite.config.js:14-23`, `Dockerfile`, `vercel.json`)
- `npm run build` runs `vite build` and writes to `dist/`.
- `build.cssCodeSplit: false`: all CSS ships as **one** stylesheet, with no CSS file per route. The comment explains this avoids "Unable to preload CSS" failures when lazy routes are loaded.
- `src/main.jsx:16-23` catches `vite:preloadError` and reloads the page once (with a 10-second guard), so a tab still running an old deploy can recover.
- **Docker** (`Dockerfile`) is a two-stage build. The first stage uses `node:24-alpine` and runs `npm ci` and `npm run build`, with `VITE_API_URL` (default `/api/v1`), `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` passed in as build args. The second stage serves `dist/` with `nginx:alpine` on port 80.
- **nginx** (`docker-nginx.conf`):
  - proxies `/api/` to `backend:8000`, resolving the name only when a request arrives;
  - falls back to `index.html` for client-side routes;
  - sends `index.html` with `no-cache` and caches hashed assets for 1 year as `immutable`;
  - sends a Content-Security-Policy in **report-only** mode.
- **Vercel** (`vercel.json`): Vite framework preset, a rewrite of every path to `/index.html`, and output in `dist`. Whether Vercel is still an active deploy target is UNVERIFIED.
- **CI/CD** (`.github/workflows/`):
  - `ci.yml` runs on PRs into `main` or `dev`: `npm ci`, `npm run lint --if-present`, `npm test`, `npm run build`, on Node 24.
  - `cd-dev.yml` (on push to `dev`) and `cd.yml` (on push to `main`) call `build-deploy.yml`, which builds the Docker image, runs a Trivy scan (a fixable CRITICAL fails the deploy), deploys blue-green over SSH, runs a smoke test and sends a Discord notification. Both are gated by the `ENABLE_CD` repo variable.
  - `rollback.yml` is a manual redeploy of an earlier image tag.

**Environment variables** (names only)
- Code reads `import.meta.env.VITE_API_URL` in exactly one place: `src/lib/apiBase.js:3`. When it is unset, the code falls back to a hard-coded production URL.
- `import.meta.env.DEV` is read in `src/api/userPreferences.js:23`, `src/components/common/ErrorBoundary.jsx:22` and `src/i18n/index.js:70`.
- `VITE_DEV_PROXY_TARGET` and `VITE_DEV_POLLING` are used only by `vite.config.js`.
- `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are declared in `.env.production`, the `Dockerfile` and `build-deploy.yml`, but **no source file under `src/` references them**, and there is no Supabase package in `package.json`.
- Git tracks only `.env.example` and `.env.production` (per `.gitignore` and `git ls-files`).
- `NEXUS_AUDIT_*` and `CHROME_PATH` are used by `tests/ui-audit.mjs`, according to the README; the script itself was not opened.

**Tailwind CSS** (`src/index.css`, `components.json`)
- Tailwind **v4** with no `tailwind.config.js` and no PostCSS config. It runs through the `@tailwindcss/vite` plugin.
- Configuration lives in CSS:
  - `@import "tailwindcss"`;
  - `@custom-variant dark (&:is(.dark *))`, which turns on dark mode when an ancestor has the `.dark` class;
  - an `@theme inline { … }` block that maps CSS variables to Tailwind tokens (colors, chart colors, sidebar, radius scale, `--font-sans`, `--font-mono`).
- `src/main.jsx:26` applies the saved theme class before React renders, to avoid a flash of the wrong theme.
- The `src/index.css` comment marks a "Neumorphic / soft UI" theme section. Lines 61 to 921 were not read (phase 10).

**React and Vite integration**
- `index.html:12` loads `/src/main.jsx` as an ES module.
- `@vitejs/plugin-react` compiles JSX and enables Fast Refresh.
- `src/main.jsx` imports, in order: fonts, `index.css`, i18n, then `App`. It then renders `<App/>` inside `<StrictMode>` with `createRoot`.
- The `@` alias points to `./src` (`vite.config.js:34-36`, mirrored in `jsconfig.json`).

**ESLint** (`eslint.config.js`)
- Flat config. It ignores `dist`.
- It applies to `**/*.{js,jsx}` with the recommended, react-hooks and react-refresh (Vite) presets and browser globals.
- `no-unused-vars` is an error, except for names that start with an uppercase letter or `_`.
- **Custom rule:** `no-restricted-syntax` bans reading `response.data.detail` directly; code must use `errorDetail(err)` from `@/lib/errorDetail` or `translateError`. The reason is that FastAPI sometimes returns arrays or objects there, and rendering those crashes React. The rule is turned off for `src/lib/errorDetail.js`, `src/lib/fieldErrors.js` and test files.
- Test files get Vitest globals.

**Vitest** (`vite.config.js:36-41`, `src/test/setup.js`)
- Configured inside `vite.config.js`, with no separate file: `globals: true`, `environment: 'jsdom'`, `setupFiles: ['./src/test/setup.js']`, `css: false`.
- The setup file:
  - loads the jest-dom matchers;
  - adds stand-ins for `matchMedia` and a no-op canvas 2D context;
  - installs in-memory `localStorage` and `sessionStorage` when Node 25+ replaces the jsdom versions;
  - runs `cleanup()` after each test.

## Important code references

- `vite.config.js:13`: plugins `react()` and `tailwindcss()`
- `vite.config.js:21`: `cssCodeSplit: false`
- `vite.config.js:27-32`: dev proxy
- `vite.config.js:36-41`: Vitest config
- `src/main.jsx:16-23`: recovery from preload errors
- `src/main.jsx:26`: theme applied before render
- `src/App.jsx:8-18`: `lang` and `dir` switching, plus lazy Arabic fonts
- `src/lib/apiBase.js:3`: the only place `VITE_API_URL` is read
- `src/lib/http.js:42-50`: axios instance and JWT interceptor
- `src/i18n/index.js:50-71`: i18next init
- `src/index.css:1-3,9,11`: Tailwind, tw-animate and shadcn imports, dark variant, theme tokens
- `eslint.config.js:22-27`: custom `detail` rule

## Dependencies and relationships

- Project context: [00-project-overview.md](00-project-overview.md)
- Folder layout behind the `@/` alias: [02-folder-structure.md](02-folder-structure.md)
- react-router setup: [04-routing-and-layouts.md](04-routing-and-layouts.md)
- JWT interceptor and `authStore`: [05-authentication-and-permissions.md](05-authentication-and-permissions.md)
- axios clients and `VITE_API_URL`: [08-api-integration.md](08-api-integration.md)
- Zustand stores: [09-state-management.md](09-state-management.md)
- shadcn, Base UI, Tailwind tokens and fonts: [10-ui-and-design-system.md](10-ui-and-design-system.md)
- i18next and RTL: [11-i18n-and-rtl.md](11-i18n-and-rtl.md)
- Vitest and the puppeteer audit: [12-testing-strategy.md](12-testing-strategy.md)
- `cssCodeSplit`, lazy routes and Spline lazy-loading: [13-performance-audit.md](13-performance-audit.md)
- ESLint: [14-code-quality.md](14-code-quality.md)

## Unresolved questions

- [ ] **Supabase:** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are baked into the production build, and `.env.production` is committed with both values non-empty, yet no code in `src/` reads them and no Supabase package is installed. Are they a leftover? Should they be removed from the build and the tracked file? (An anon key is designed to be public, but shipping an unused one is still worth reviewing.)
- [ ] Is `@fontsource-variable/geist` safe to remove? It has no imports.
- [ ] Is Vercel (`vercel.json`) still a deploy target, or only Docker plus the VM?
- [ ] `src/lib/apiBase.js:3` falls back to a hard-coded production API URL when `VITE_API_URL` is unset. Is that intended for local builds?
- [ ] Do `npm run lint` and `npm test` currently pass? They were not run in this task.
- [ ] Does the project use icon sources other than lucide-react (only 9 importing files)? Phase 10.
- [ ] What are `@types/react` and `@types/react-dom` for in a JS-only project? Presumably editor support.
- [ ] `package.json` has no `engines` field, although the README says Node 24 is required. The local machine has Node 26.13.0.

## Verification status

| Section | Status | Last checked |
|---|---|---|
| Language (JS only) | VERIFIED | 2026-11-18 |
| Dependency versions | VERIFIED | 2026-11-18 |
| Dependency usage (import evidence) | VERIFIED. Geist unused. @types editor-only (UNVERIFIED). | 2026-11-18 |
| Vite dev and build config | VERIFIED | 2026-11-18 |
| Environment variables | VERIFIED (names and read sites) | 2026-11-18 |
| Tailwind config | PARTIALLY VERIFIED (only lines 1-60 of `index.css` read) | 2026-11-18 |
| ESLint and Vitest config | VERIFIED (config). Pass or fail status UNVERIFIED. | 2026-11-18 |
| CI/CD and Docker | VERIFIED (`cd.yml`, `cd-dev.yml` and `rollback.yml` read partially) | 2026-11-18 |

### Method note

Usage was established by searching `src/` and `tests/` for `import`, `from`, `@import` and `require(` statements that name each package. A package counts as "used" only when at least one non-config source file imports it. Installation alone does not count.
