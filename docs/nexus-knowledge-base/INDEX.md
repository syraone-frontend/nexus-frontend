# Nexus Knowledge Base — Index

> Entry point for all Nexus frontend analysis. Read this file first in every new analysis session.

**Last updated:** 2026-11-18 (Task 1)
**Repository branch at last update:** `dev` (HEAD `e8614fe`)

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
| 02 | [02-folder-structure.md](02-folder-structure.md) | Folder structure | UNVERIFIED | — | No |
| 03 | [03-application-architecture.md](03-application-architecture.md) | Application architecture | UNVERIFIED | — | No |
| 04 | [04-routing-and-layouts.md](04-routing-and-layouts.md) | Routing and layouts | UNVERIFIED | — | No |
| 05 | [05-authentication-and-permissions.md](05-authentication-and-permissions.md) | Authentication and permissions | UNVERIFIED | — | No |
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

## Key verified findings (summary)

- JavaScript and JSX only (239 `.jsx`, 111 `.js`, no TypeScript). Runs on Node 24 (CI and Docker) with npm.
- React 19.2.4, Vite 8.0.7, react-router-dom 7.14.0 (`BrowserRouter`), Zustand 5 (3 stores), axios 1.14 (an authenticated client and a public client), i18next 26 (en and ar, 9 namespaces).
- Tailwind CSS 4.2.2 configured in CSS only (`src/index.css`), with shadcn (style `base-nova`) on top of `@base-ui/react`.
- Vitest 4 with jsdom, configured inside `vite.config.js`. There are 158 test files. Puppeteer is used for a separate live UI audit.
- Production: `cssCodeSplit: false`, a two-stage Docker build (nginx), blue-green deploy to a VM through GitHub Actions, gated by `ENABLE_CD`.
- No direct import found for `@fontsource-variable/geist`, which looks unused. `VITE_SUPABASE_*` is baked into the build but never read in `src/`.

Full details are in [01-tech-stack.md](01-tech-stack.md).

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

Topic-specific questions live in the "Unresolved questions" section of each topic file.
