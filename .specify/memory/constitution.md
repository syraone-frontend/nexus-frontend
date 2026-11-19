<!--
Sync Impact Report
- Version change: 1.0.0 → 1.1.0 (MINOR: new principle VIII; IV, V and VII expanded)
- Added: VIII. Logic-Preserving Modernization
- Modified:
  - IV: "no write inside a read" applies to new code; existing flows are kept until the
    logic backlog
  - V: existing audit violations are preserved, tracked and never added to
  - VII: one Spec Kit feature per roadmap step
- Added sections: none (Development Workflow references specs/ROADMAP.md)
- Removed sections: none
- Templates: no template edits required
- Deferred TODOs: none
-->

# NEXUS Frontend Constitution

## Core Principles

### I. Feature-Based Modularity

The codebase is organised by business feature, not by file type.

- Top-level layers are `src/app` (bootstrap, router, providers), `src/features/<feature>`
  (one folder per business area), `src/domain` (framework-free NEXUS rules and vocabulary)
  and `src/shared` (generic UI, hooks, utilities, HTTP client, i18n).
- Dependencies flow one way only: `app → features → domain | shared`. `domain` and `shared`
  MUST NOT import from `features` or `app`, and `domain` MUST NOT import React.
- Each feature exposes a public surface through its `index.ts`. Other features MUST import only
  from that surface (`@/features/reports`), never from a feature's internal files.
- Each feature keeps the same internal layout: `api.ts`, `hooks.ts`, `model.ts`,
  `components/`, `pages/`, `__tests__/`.
- Page-to-page imports and cross-feature deep imports are forbidden and MUST be blocked by lint.
- New source files over 400 lines need a written justification in the PR. Existing files over
  1,000 lines MUST shrink, never grow, when touched.

Rationale: the 2026-11-18 audit traced several PRD violations to copies of the same logic in
different folders, and found six files over 1,250 lines. Feature boundaries keep each business
area in one place.

### II. TypeScript, Strict by Default

- All new source files MUST be TypeScript (`.ts` or `.tsx`) with `strict: true`.
- `any` is forbidden except at a documented boundary, and each use MUST carry a
  `// reason:` comment. Prefer `unknown` plus narrowing.
- Data from the backend MUST be described by types generated from, or checked against, the
  backend's OpenAPI schema. Hand-written duplicates of backend shapes are not allowed once
  generation exists.
- Closed sets (roles, use cases, statuses, audiences, output states, confidence bands) MUST be
  string-literal unions or `as const` objects, never free strings.
- `tsc --noEmit` MUST pass in CI. JavaScript files may remain during migration under
  `allowJs`, but a file that is moved or substantially edited MUST be converted in the same PR.

Rationale: closed-set string bugs (consent `development` vs `developmental`, `status` vs
`approval_status`) shipped silently. The compiler catches that class of bug.

### III. Single Source of Domain Truth

- The NEXUS vocabulary lives only in `src/domain`: domains, dimensions and their codes, enterprise
  display-name keys, use cases, roles, report audiences, session and blueprint statuses, output
  and validity states.
- Feature code MUST import these values. Redeclaring a list or literal that exists in `src/domain`
  is a review-blocking defect.
- User-visible names MUST be i18n keys resolved through the glossary, never English strings in
  code.

Rationale: the audit found the dimension catalogue in five places with conflicting names and the
use-case list in four places with conflicting members.

### IV. Typed, Encoded API Access per Feature

- Only a feature's `api.ts` (and `src/shared/api`) may call the HTTP client. Pages, components and
  hooks MUST NOT import the HTTP client directly.
- Every URL MUST be built with the shared `apiPath()` helper. It validates IDs and applies
  `encodeURIComponent` to every dynamic path segment. String-interpolating route params into URLs
  is forbidden.
- Server state MUST be read through the shared query layer (TanStack Query) with cancellation and
  caching. Hand-rolled `useEffect` fetching is not allowed in new code.
- New code MUST NOT trigger writes as a side effect of a read. A write requires an explicit user
  action. Existing flows that do this (ReportViewer's generate-on-404) are kept as they are until
  the logic backlog changes them (Principle VIII). Their inputs MUST still be validated.
- API errors MUST reach users only through `errorDetail` or `translateError`.

Rationale: the audit's only High security finding (S-1) came from unencoded route params in
API paths, combined with an automatic POST inside a GET effect.

### V. PRD Governance Is Enforced in the UI (NON-NEGOTIABLE)

The Nexus Master PRD v2.0.0 Key Decisions are binding. The UI MUST NOT:

- compute or display an omnibus or composite score for a person
- offer use cases other than `developmental` and `hiring_support_validated_blueprint` at V1
- show risk, readiness, derailment or other non-PRD derived indices
- show percentiles or benchmark claims without a validated norm group
- invent version tags, scores or narrative text that the reporting engine did not supply
- open a report audience a role is not entitled to

The UI MUST:

- render the mandatory disclaimer
- show `scoring_version` and `synthesis_weight_version` where outputs are shown
- respect the backend-assigned output states

Any feature that touches reporting, consent, use cases or role fit MUST state in its spec how it
satisfies these rules.

The violations the 2026-11-18 audit found (D-1…D-12, B-1…B-4) are tracked in the logic backlog
of `specs/ROADMAP.md`. Modernization steps preserve them exactly (Principle VIII). A step MUST
NOT add a new violation, and MUST NOT make an existing one harder to remove.

Rationale: ethics and compliance requirements, not preferences. UI checks are defence in depth;
the backend remains the authority.

### VI. Bilingual and Accessible by Construction

- Every user-visible string MUST exist in both `en` and `ar` locales, and the parity test MUST pass.
- Layout MUST use logical CSS (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`) so RTL works without
  per-page fixes.
- Interactive controls MUST expose state to assistive technology (for example, `aria-pressed` or
  radio semantics on assessment answers) and MUST be keyboard operable.
- Animation MUST respect `prefers-reduced-motion`.
- Styling MUST use design tokens (CSS variables / Tailwind theme), not raw hex values.

Rationale: PRD §9.10 makes accessibility structural, and the product ships in English and Arabic.

### VII. Incremental, Test-Gated Change

- Structural migration happens one feature per PR.
- File moves (`git mv`) and behavioural changes MUST be separate commits so reviews stay readable.
- A move or conversion PR MUST NOT change user-visible behaviour, unless it is explicitly scoped
  to fix an audit item and says so.
- Lint, type-check, unit tests and build MUST pass before merge.
- Every bug fix MUST add a test that fails without the fix.
- Governance rules from Principle V MUST have tests (for example: no composite score is rendered;
  the use-case picker lists exactly the V1 values).

- Each step of `specs/ROADMAP.md` is its own Spec Kit feature (`specs/NNN-name/`) with its own
  branch. A step is specified only when the previous step it depends on is merged.

Rationale: 78 test files mock `@/lib/http`, and the app is live on dev. Small, verifiable steps
keep it shippable throughout the migration.

### VIII. Logic-Preserving Modernization

Steps in the modernization roadmap (structure, TypeScript, security, code quality,
performance) MUST NOT change business logic.

**Valid use must behave exactly as before:**
- the same screens, options, permissions, flows, computed values, labels and requests
- confirmed by the regression safety net (unit tests, per-role E2E smoke tests, screenshot
  comparison where relevant)

**Permitted:**
- rejecting malformed or malicious input
- infrastructure and dependency hardening
- identical-output performance work
- removing code that is never executed

**Needs product approval:** a change that alters what users see only in edge cases. Examples:
honouring `prefers-reduced-motion`, or a non-zero data cache time. Such a change MUST be listed as
"needs product OK" in its spec, and MUST be removable without blocking the step.

**Goes to the logic backlog:** any other behaviour change discovered during a step is recorded
in `specs/ROADMAP.md` and not implemented.

Rationale: the team asked for a structure-first program. Mixing logic changes into large file
moves makes regressions impossible to attribute.

## Technology & Security Constraints

- **Stack:** React 19, Vite, react-router 7, Zustand (client state only), TanStack Query (server
  state), axios via `src/shared/api`, i18next, Tailwind 4 + shadcn, Vitest + Testing Library.
  Adding a runtime dependency needs a stated reason in the PR.
- **Dependencies:** runtime dependencies MUST NOT carry known high or critical advisories that
  have a fix available. CLI-only tools belong in `devDependencies`.
- **Tokens:** tokens MUST NOT be logged. New code MUST NOT add token storage in `localStorage`;
  the httpOnly refresh-cookie migration is the target.
- **Redirects:** redirect targets from query strings MUST be validated as same-origin.
- **Third-party scripts:** no new third-party runtime scripts on authenticated or credential
  pages without a security review.

## Development Workflow & Quality Gates

- **Spec Kit flow:** work follows `/speckit-specify` → `/speckit-clarify` (when ambiguous) →
  `/speckit-plan` → `/speckit-tasks` → `/speckit-analyze` → `/speckit-implement`. The
  constitution check in each plan MUST pass, or the plan MUST justify the deviation in its
  Complexity Tracking table.
- **Roadmap:** modernization work follows the step order in `specs/ROADMAP.md`. Shared design
  lives in `docs/architecture/`. Step specs link to it instead of copying it.
- **Branching:** branch from `dev` and open the PR into `dev`. Never push directly to `main`.
- **CI gates:** `npm run lint`, `tsc --noEmit`, `npm test`, `npm run build`. Import-boundary rules
  run as part of lint.
- **Review:** reviews check principle compliance explicitly. A violation of Principle V blocks
  merge regardless of other merits.

## Governance

- This constitution supersedes conflicting guidance in the README or older plans.
- Amendments require a PR that updates this file, states the version bump and reason, and is
  approved by the frontend lead.
- Versioning follows semantic versioning:
  - MAJOR: a principle is removed or redefined
  - MINOR: a principle or section is added or materially expanded
  - PATCH: wording only
- Compliance is reviewed in every PR and re-checked by `/speckit-analyze` before implementation
  of each feature.

**Version**: 1.1.0 | **Ratified**: 2026-11-19 | **Last Amended**: 2026-11-19
