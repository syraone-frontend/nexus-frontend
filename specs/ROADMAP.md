# NEXUS Frontend Modernization Roadmap

**Program goal:** Move the frontend to a feature-based modular structure and to TypeScript,
while improving security, code quality and performance.

**Program rule: no business-logic change.** Every step keeps today's behaviour for valid use.
That means the same screens, data, rules, permissions, flows and numbers.

**How we work:** each step is its **own Spec Kit feature** (`specs/NNN-name/`), with its own
branch and PRs. Steps are specified one at a time, just before they start (`/speckit-specify` →
`/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` → `/speckit-implement`). Each step's spec
can then use what the previous steps actually produced.

**Sources:**
- `docs/audit/2026-11-18-frontend-health-report.md` (audit findings, referenced as S-, P-, Q-, A-)
- `docs/architecture/` (target architecture and contracts shared by all steps)
- `.specify/memory/constitution.md` (rules every step must pass)

---

## What "no logic change" means

| ✅ Allowed in this program | ❌ Not allowed (goes to the logic backlog below) |
|---|---|
| Moving and renaming files, converting to TypeScript, adding types | Changing what a role can see or do |
| Replacing duplicated constants with one shared copy, **with identical values** | Changing which use cases, audiences or options a picker offers |
| Rejecting **malformed or malicious** input (e.g. encoded `../` in an ID) | Changing how scores, labels, counts or narratives are computed or shown |
| Security headers, dependency upgrades, CI hardening, config cleanup | Changing user flows (e.g. auto-generate a report → button) |
| Faster rendering or loading with **identical output** | Changing session or auth behaviour (logout rules, token storage) |
| Removing code that is never executed or imported | Fixing PRD violations D-1…D-12 or bugs B-1…B-4 |
| Splitting large files into smaller ones with the same output | Merging two helpers that currently give **different** results |

**Grey area:** a change that alters what users see only in edge cases (for example, honouring
`prefers-reduced-motion`) is listed in its step as **"needs product OK"**. It can be dropped
without blocking the step.

---

## The steps

| # | Spec (folder) | Theme | Goal | Depends on | Size |
|---|---|---|---|---|---|
| 001 | `001-typescript-foundation` | TypeScript | TS works next to JS; CI type-check; TS-aware lint; boundary rules in *warn*; baseline numbers | — | S (2–3 d) |
| 002 | `002-regression-safety-net` | Quality | Prove "no logic change": coverage reporting, network-level test mocks (MSW), per-role E2E smoke suite, quieter test output | 001 | M (1 wk) |
| 003 | `003-domain-vocabulary` | Structure / quality | `src/domain`: one typed copy of roles, use cases, audiences, dimensions, statuses and states. Same values as today. | 001, 002 | M (1 wk) |
| 004 | `004-secure-api-core` | Security / structure | `src/shared/api` in TS; `apiPath()` validates and encodes IDs; safe `?next=` redirect; no tokens in logs; build fails without an API URL | 003 | M (1 wk) |
| 005 | `005-security-hardening` | Security | Dependency upgrades; `shadcn` to devDeps; enforced CSP and headers; CI supply-chain pinning; config cleanup | 001 (can run in parallel with 003–004) | S–M (3–5 d) |
| 006 | `006-feature-modules-leaves` | Structure / TS | Move and convert the 7 leaf modules: users, item-bank, governance, analytics, coach, sharing, insights | 004 | M (1–1.5 wk) |
| 007 | `007-feature-modules-core` | Structure / TS | Move and convert sessions, blueprints, reports, assessment, scoring | 006 | L (2–3 wk) |
| 008 | `008-feature-modules-shell` | Structure / TS | Move and convert auth, account, dashboards, `shared`, `app`; boundary rules become *error* | 007 | M (1–1.5 wk) |
| 009 | `009-data-layer` | Performance / quality | Feature `api.ts` + TanStack Query with **behaviour-preserving** settings: de-duplicate in-flight requests, cancel on unmount, bounded fan-out | 008 (can start per module after 006/007) | M (1.5 wk) |
| 010 | `010-runtime-performance` | Performance | Starfield, Control Grid clock, locale lazy-loading, fonts, Spline loading, memoisation, scroll-reveal; bundle budget in CI | 008 | M (1 wk) |
| 011 | `011-code-quality-decomposition` | Quality | Split the 6 god components; consolidate **identical** duplicated helpers; design tokens; dead-code removal; lint tightening | 008 | L (2 wk) |
| 012 | `012-migration-completion` | TS / docs | Remove shims, `allowJs: false`, no JS left in `src`, README and architecture docs final | 009, 010, 011 | S (3–4 d) |

**Total:** about 10–14 weeks for one developer, or 6–8 weeks for 2–3 developers working
alongside feature work.

```text
001 ──► 002 ──► 003 ──► 004 ──► 006 ──► 007 ──► 008 ──┬──► 009 ──┐
  └──► 005 (parallel)                                 ├──► 010 ──┼──► 012
                                                      └──► 011 ──┘
```

---

## Step details

### 001 typescript-foundation
- **In scope:**
  - `tsconfig.json` (strict, `allowJs`)
  - `vite-env.d.ts`, `vite.config.ts`, `src/test/setup.ts`
  - `typescript-eslint`
  - `eslint-plugin-boundaries` at *warn*
  - a `typecheck` script and CI step
  - the `bundle-report` script, a baseline record and a PR template
- **Out of scope:** moving any app file; adding runtime dependencies.
- **Audit refs:** Q-10 (no type checking), Q-9 (lint gaps, partly).
- **Exit:**
  - a type error blocks CI
  - ≥ 789 tests pass
  - the bundle and every screen are unchanged
- **Spec:** [`001-typescript-foundation/`](./001-typescript-foundation/spec.md). Fully specified.

### 002 regression-safety-net
- **In scope:**
  - Vitest coverage reporting, with a baseline and no-drop thresholds
  - MSW helpers for new tests
  - a Playwright smoke suite: each of the 6 roles × en/ar opens every sidebar page, plus the main
    action per area, run against the dev stack with env-provided test accounts
  - i18n `debug` off under test (Q-12)
  - smoke tests for untested pages: ControlGrid, AICoach, ScoringDashboard and the other 11
    listed in the audit (§2.3)
- **Why second:** every later step must prove "no logic change", and this suite is the proof.
- **Exit:**
  - the E2E suite is green on dev
  - coverage is reported in CI
  - every page has at least a render test

### 003 domain-vocabulary
- **In scope:**
  - `src/domain/*.ts` with types and guards
  - legacy files import from it, through shims at the old paths
- **Constraint:** values and picker contents must stay **exactly** as today. The `v1Permitted`
  flag is added as data, but not used yet.
- **Out of scope:** correcting the three wrong Control Grid / Norms labels (D-12 → backlog).
- **Audit refs:** A-3, Q-4.
- **Exit:**
  - every vocabulary list is declared once
  - a lint rule blocks redeclaring the lists
  - a snapshot proves the values are unchanged

### 004 secure-api-core
- **In scope:**
  - move `lib/http`, `publicHttp`, `apiBase` and `errorDetail` to `src/shared/api` in TS, with shims
  - `apiPath()`, plus ID validation on routes
  - generated OpenAPI types
  - same-origin check for `?next=` (S-4)
  - stop logging raw axios errors (S-10)
  - fail the build when `VITE_API_URL` is missing (S-13, code part)
- **Behaviour:** valid IDs work as today. Only malformed IDs are rejected (they show the existing
  not-found page). ReportViewer's generate-on-404 **stays**; with validated IDs it can no longer be
  redirected.
- **Audit refs:** S-1, S-4, S-10, S-13.
- **Exit:**
  - crafted-link test: 0 stray requests
  - all tests green
  - E2E green

### 005 security-hardening
- **In scope:**
  - upgrade axios (≥ 1.20) and react-router (≥ 7.18.2)
  - move the `shadcn` CLI to devDependencies
  - CSP enforced after a report-only period
  - `X-Frame-Options`, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `server_tokens off`
  - pin CI actions to SHAs
  - remove `eval` from deploy
  - make Trivy fail on fixable HIGH
  - remove the unused Supabase vars and the owners.yml path
  - self-host the Spline/Draco runtime assets so `unpkg.com` can leave the CSP
- **Ops items (no code):**
  - confirm the leaked credentials were rotated (S-5)
  - TLS on the dev stack (S-7)
- **Audit refs:** S-3, S-5, S-6 (partly), S-7, S-8, S-13, S-14.
- **Exit:**
  - `npm audit --omit=dev` shows 0 high/critical with a fix available
  - security-headers scan passes on dev
  - E2E green

### 006 / 007 / 008 feature modules (leaves, core, shell)
- **In scope:** move code into `src/features/<name>` (plus `shared` and `app` in 008), convert it
  to TS, add `index.ts` public surfaces, update tests, and switch each module's boundary rule to
  *error*.
- **Commits:** each module goes in one PR with 3 commits: `git mv` → TS conversion → index,
  tests and lint.
- **Order and file map:** `docs/architecture/module-map.md`.
- **Audit refs:** A-1 (partly), A-4 (files move; the splitting is step 011), A-7.
- **Exit per module:**
  - boundary errors are 0
  - tests have moved and pass
  - E2E is green for the roles that use the module

### 009 data-layer
- **In scope:**
  - each feature's `api.ts` built on `apiPath()` and generated types
  - TanStack Query with **behaviour-preserving defaults**: `staleTime: 0`, no
    focus-refetch, today's retry behaviour
  - what that gives: in-flight de-duplication, cancellation on unmount, bounded fan-out (AI
    Coach, Cohort)
  - remove the discarded analytics request (P-13)
  - one shared `/health` query
- **Needs product OK:**
  - a non-zero cache time (fewer refetches, but data could be up to N seconds old)
  - pausing notification polling while the tab is hidden
- **Audit refs:** A-1, A-2, P-6, P-7, P-13, P-14.
- **Exit:**
  - 0 `useEffect` fetches
  - dedupe and cancel tests pass
  - E2E green

### 010 runtime-performance
- **In scope (no visual change):**
  - Starfield: pre-rendered sprites, pause when the tab is hidden
  - Control Grid clock moved into a leaf component
  - lazy-load locale namespaces, with Suspense so no keys flash
  - trim unused font weights and families
  - load the Spline scene after first paint
  - `useAuth` store selectors
  - `useMemo` in Dashboard
  - replace scroll-reveal's MutationObserver
  - stable list keys
  - a bundle budget check in CI
- **Needs product OK:**
  - honour `prefers-reduced-motion` (Starfield, framer-motion)
  - skip the 3D robot on small screens or Save-Data
  - re-enable CSS code-splitting (it was disabled on purpose because of preload errors;
    evaluate it first)
- **Audit refs:** P-1…P-5, P-8…P-12, P-15.
- **Exit:**
  - login first load ≤ baseline (and ideally well below)
  - no per-second full-page re-renders
  - E2E green

### 011 code-quality-decomposition
- **In scope:**
  - split ControlGrid, ReportViewer, BlueprintEditor, QuickBlueprintEdit, Dashboard and AppLayout to ≤ 1,000 lines each (target ≤ 400)
  - consolidate helpers that give **identical** results: `formatDate`, `saveBlob`, count-up, status badges
  - move inline styles and hex colours to design tokens, with pixel-identical output
  - remove dead code: `OmissionChip` if still unused, the Geist dependency, `mockups/`, the stale `ui-audit.mjs`
  - tighten lint: TS `varsIgnorePattern`, `jsx-a11y` in warn mode, rename `useCaseLabel`
- **Conditional:** the two blueprint payload builders are merged **only if** a parity test shows
  identical payloads. If they differ, that's a logic item for the backlog.
- **Not merged:** the two `groupSessionsByDay` versions, because they give different numbers
  (backlog).
- **Audit refs:** A-4, A-5, A-6, Q-2, Q-3, Q-6, Q-7, Q-8, Q-9.
- **Exit:**
  - no file over 1,000 lines
  - visual regression check (screenshots per role) shows no difference
  - E2E green

### 012 migration-completion
- **In scope:**
  - retarget the remaining `vi.mock('@/lib/http')` tests
  - delete the shims and legacy folders
  - `allowJs: false`
  - CI rule: no `.js`/`.jsx` in `src`
  - final README and `docs/architecture/`
- **Exit:** the audit report gets a "resolved" appendix with before/after numbers.

---

## Deferred: logic-change backlog (separate program, after this roadmap)

These are real issues from the audit. They change behaviour, so they are **out of scope** here.
Each will get its own spec later.

| Item | Why it's a logic change |
|---|---|
| D-1/D-2: client composite score and narrative | Removes visible content from the admin report |
| D-3: limit use cases to the 2 V1 values | Changes picker options |
| D-4/D-5/D-6: Domain 6 indices, coach prompts, coach audience filter | Changes visible content and permissions |
| D-7: Norms viewer | Removes or changes a page |
| D-8: version-tag fallbacks, `synthesis_weight_version` | Changes displayed values |
| D-9: Arabic item administration | Product and science decision |
| D-10/D-12: Phase-2 gating; label corrections | Changes options and labels |
| D-11: assessor self-approval | Permission rule |
| B-1: consent template mapping | Changes the consent text candidates see |
| B-2: governance pending count, B-3: use-case label, B-4: static status tiles | Changes displayed numbers and labels |
| S-2: httpOnly refresh cookie | Auth flow change; needs backend B-9 |
| S-9: manager share audiences | Permission change |
| S-11: logout on network error, cross-tab refresh | Session behaviour |
| S-12: share-link expiry and token display | Flow change; needs backend |
| ReportViewer generate-on-404 → button | Flow change (S-1 is already closed by 004) |
| Merging the two `groupSessionsByDay` | Changes chart numbers |
| Missing PRD features (Top 10, DEFERRED, retest, data rights, …) | New functionality |
