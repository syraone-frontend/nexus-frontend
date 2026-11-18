# Project Overview

> **Verification status:** PARTIALLY VERIFIED. The technical identity is verified from code. The business description comes from `README.md` and folder names; it has not yet been checked against feature code.

## Purpose

Describe what Nexus is, who uses it, the business domain, and the main user roles and workflows at a high level.

## Last verified date

2026-11-18. Branch `dev`, HEAD `e8614fe`. Analyzed in Task 1, limited to discovery: no feature or business-logic analysis was done.

## Source files inspected

- `README.md`: product description, roles, conventions
- `package.json`: the package name is `frontend`, version `0.0.0`, private
- `index.html`: the page title is `NEXUS`
- `src/main.jsx`, `src/App.jsx`: app entry
- `src/i18n/index.js`: translation namespaces
- `.github/workflows/build-deploy.yml`, `cd-dev.yml`: deployment target
- Directory listings of `src/` and `src/pages/`

## Verified findings

### What it is

- **VERIFIED:** Nexus frontend is a **single-page web application** (SPA) built with React 19 and Vite 8, written in JavaScript and JSX (no TypeScript). The page title is `NEXUS` (`index.html:7`), and the app mounts at `#root` from `src/main.jsx`. The full stack is in [01-tech-stack.md](01-tech-stack.md).
- **VERIFIED:** The app is **bilingual, English and Arabic**. When Arabic is active it switches the document to right-to-left (`src/i18n/index.js:56`, `src/App.jsx:9-11`).
- **VERIFIED:** It talks to a separate **backend API** under `/api/v1` (`src/lib/apiBase.js:3`, `Dockerfile:14`). Several comments and an ESLint rule refer to FastAPI-style error payloads (`eslint.config.js:22`, `src/lib/http.js:23`), so the backend is very likely FastAPI. That is an inference, PARTIALLY VERIFIED.
- **VERIFIED:** It ships as a Docker image (nginx serving the static build) and deploys to a VM that has a prod stack and a dev stack (`.github/workflows/build-deploy.yml`). The Discord notification calls the product "Nexus Assessment Frontend" (`build-deploy.yml:163`).

### Business domain (from README, not yet verified in code)

- **PARTIALLY VERIFIED:** According to `README.md`, Nexus is an **assessment platform**. Candidates take assessments. Staff (admin, assessor, manager, governance, analytics) build *blueprints*, assign *sessions* and read *reports*.
- The translation namespaces back up this domain vocabulary: `assessment`, `reports`, `admin`, `candidates`, `dashboard`, `glossary`, `auth`, `errors`, `common` (`src/i18n/index.js:61`).
- **Top-level page folders** (`src/pages/`; names only, contents not analyzed): Admin, Analytics, Assessment, Candidates, Coach, Cohort, Compare, ControlGrid, Dashboard, DevPlan, Help, InterviewGuide, Login, Norms, NotFound, Notifications, Onboarding, Profile, Reports, Reviewer, Settings, Share, Unauthorized.
- Recent commit titles mention blueprint approval, comparing candidates, and QC review for assessors. That is context only.

### User roles

- **UNVERIFIED (README only):** candidate, admin, assessor, manager, governance, analytics. The README says route access per role lives in `src/routes/routeAccess.js`. That file has not been read yet (phase 05).

## Important code references

- `index.html:7,12`: title, and the module entry `/src/main.jsx`
- `src/main.jsx:28-32`: React root render
- `src/App.jsx:20`: delegates everything to `AppRoutes`
- `src/lib/apiBase.js:3`: API base URL
- `src/i18n/index.js:56,61`: supported languages and namespaces

## Dependencies and relationships

- Stack details: [01-tech-stack.md](01-tech-stack.md)
- Folder responsibilities: [02-folder-structure.md](02-folder-structure.md)
- Role model: [05-authentication-and-permissions.md](05-authentication-and-permissions.md)
- Feature catalog: [06-features-inventory.md](06-features-inventory.md)
- Pre-existing docs not yet reviewed: `docs/backend/blueprint-assessor-approval.md`, `docs/superpowers/plans/2026-10-26-nexus-audit-remediation-plan.md`

## Unresolved questions

- [ ] What business problem does Nexus solve, and for which organization? The README says "assessment platform"; the client and domain are not confirmed.
- [ ] Which roles exist in code, and what can each do? Verify in `src/routes/routeAccess.js` (phase 05).
- [ ] What are the main end-to-end workflows (blueprint → session → candidate assessment → report)? Not yet traced in code.
- [ ] Confirm the backend framework (FastAPI is inferred) and whether the backend repo is available.
- [ ] What do Coach, Cohort, ControlGrid, DevPlan, Norms and InterviewGuide represent? Phase 06.

## Verification status

| Section | Status | Last checked |
|---|---|---|
| Technical identity (SPA, React, bilingual, API) | VERIFIED | 2026-11-18 |
| Deployment shape | VERIFIED | 2026-11-18 |
| Business domain | PARTIALLY VERIFIED (README and namespaces) | 2026-11-18 |
| User roles | UNVERIFIED | — |
| Workflows | UNVERIFIED | — |
