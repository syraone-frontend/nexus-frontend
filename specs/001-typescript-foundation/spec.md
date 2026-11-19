# Feature Specification: TypeScript Foundation (Roadmap Step 001)

**Feature Branch**: `001-typescript-foundation`

**Created**: 2026-11-19

**Status**: Draft

**Input**: User description: "Update the frontend step by step: move to a modular structure and to
TypeScript, and improve security, code quality and performance, with no change to business
logic. One spec per step. This first step sets up the TypeScript foundation."

**Program context**: Step 001 of 12 in [`specs/ROADMAP.md`](../ROADMAP.md). The shared target
architecture is in [`docs/architecture/`](../../docs/architecture/README.md). Constitution
Principle VIII (logic-preserving modernization) applies.

> **Scope note.** The team has already decided that the project moves to TypeScript. This step
> only makes that possible and checked. It **moves no application code**, adds no runtime
> dependency and changes no behaviour. The subject is technical by nature, so tools are named
> only in the input and in Assumptions. Requirements describe outcomes.

## User Scenarios & Testing *(mandatory)*

The users of this step are the frontend developers and reviewers. For end users (all six
roles) the requirement is that nothing changes.

### User Story 1 - Write typed code next to existing code, checked on every PR (Priority: P1)

A developer can create a typed source file anywhere in the project, using the same import
shortcuts and environment settings as existing files. Every pull request is checked for type
errors automatically, and a type error blocks the merge. Existing untyped files keep working
untouched.

**Why this priority**: Every later step of the roadmap converts files to TypeScript. Without
this step none of them can start. It is also the smallest change that gives the team value
straight away.

**Independent Test**:
- Add a typed file that imports an existing module through the project alias and reads an
  environment setting. It builds and runs.
- Add a deliberate type error to it. The PR check fails and names the file and line.
- Remove the error. All checks pass.

**Acceptance Scenarios**:

1. **Given** the current codebase, **When** this step is merged, **Then** all 789 tests pass,
   the production build succeeds, and every screen behaves exactly as before for all six roles.
2. **Given** a PR containing a type error in a typed file, **When** CI runs, **Then** the PR is
   blocked and the message shows the file, line and expected type.
3. **Given** an untyped file that nobody has touched, **When** CI runs, **Then** no type errors
   are reported for it.
4. **Given** a typed file that reads an environment setting with a misspelled name, **When**
   the type check runs, **Then** it fails.

---

### User Story 2 - Lint understands typed code and shows architecture warnings (Priority: P2)

The linter applies the team's existing rules, including the ban on rendering raw server error
details, to typed files as well. It also reports imports that break the target architecture
layers (`docs/architecture/module-boundaries.md`). In this step these are **warnings only**, so
nobody is blocked. Later steps make them blocking module by module.

**Why this priority**: The boundary rules have to exist before modules move in steps 006–008.
Seeing the warnings early also shows how much work each module needs.

**Independent Test**:
- Run lint on the unchanged codebase: 0 errors, and boundary warnings appear for legacy folders.
- Add a typed file that renders raw `response.data.detail`. Lint fails, as it does for JS today.

**Acceptance Scenarios**:

1. **Given** the codebase after this step, **When** lint runs, **Then** there are 0 errors, and
   boundary findings appear only as warnings.
2. **Given** a typed file that violates an existing team rule, **When** lint runs, **Then** it is
   reported with the same severity as in a JS file.
3. **Given** the lint output, **When** a developer filters by boundary rule, **Then** they get a
   per-folder count of violations to record in the baseline.

---

### User Story 3 - A recorded baseline that later steps compare against (Priority: P3)

The project records today's numbers in one place: lint warnings, test counts, build time, the
size of the first download, the number of untyped files, the largest files, and boundary warnings
per folder. A single command re-measures the first-download size. The pull-request template has
a "modernization step" section that asks the author to confirm "no logic change" and paste the
checks.

**Why this priority**: Without a baseline, later steps can't prove they changed no behaviour and
improved performance. It is cheap, and it builds on stories 1 and 2.

**Independent Test**:
- Open the baseline record: every metric has a value and a date.
- Run the size command on a fresh build: it prints the entry size and agrees with the baseline
  within 1%.

**Acceptance Scenarios**:

1. **Given** a fresh production build, **When** the size command runs with a budget, **Then** it
   prints the compressed entry size and exits with failure only if the budget is exceeded.
2. **Given** a new PR, **When** the author opens it, **Then** the template includes the
   modernization-step checklist (step number, "no logic change" confirmation, check results).

### Edge Cases

- **Environment variables used today but not documented:** the type check flags them. Each one
  must be declared, never silenced.
- **Editors with old JS-only settings:** the old project config file is replaced. The `@/`
  alias must keep resolving the same way in editors, the build and tests.
- **Generated or vendored files:** shadcn primitives and the test setup must not be forced
  into strict typing before they are converted. `allowJs` without `checkJs` covers this.
- **Node version:** CI runs Node 24. Local developers on older Node must get a clear error rather
  than confusing type failures. README states Node 24.
- **A PR touching only Markdown:** the type check still runs. It's fast, and it keeps the gate
  uniform.

## Requirements *(mandatory)*

### Functional Requirements

**Typed code**
- **FR-001**: The project MUST accept typed and untyped source files side by side, with no
  change to runtime behaviour or build output.
- **FR-002**: Typed files MUST be checked in the strictest standard mode, with unchecked index
  access treated as possibly undefined.
- **FR-003**: Untyped files MUST NOT be type-checked in this step.
- **FR-004**: The `@/` import alias MUST resolve the same way for the type checker, the editor,
  the build and the tests.
- **FR-005**: The environment settings the app reads at runtime (today only the API URL, plus
  the built-in development flag) MUST be declared as typed, so a misspelled name fails the
  check. The build-time settings (dev proxy target, dev polling flag) MUST be typed in the build
  configuration.
- **FR-006**: The build configuration and the test setup file MUST be converted to typed files,
  with identical behaviour.

**Gates**
- **FR-007**: Every pull request MUST run the type check in CI, after lint and before tests. A
  failure MUST block merge.
- **FR-008**: The linter MUST apply every existing rule to typed files with unchanged severity,
  including the custom ban on rendering raw server error details.
- **FR-009**: Architecture boundary rules MUST be installed as defined in
  `docs/architecture/module-boundaries.md`, reporting **warnings only**. In this step they MUST
  NOT fail CI.

**Baseline and process**
- **FR-010**: A baseline record MUST capture, with the date and commit:
  - lint errors and warnings
  - test files and tests
  - production build time
  - compressed first-download size
  - the count of untyped source files
  - the 10 largest source files
  - boundary warnings per top-level folder
- **FR-011**: A repeatable command MUST measure the compressed first-download size of a
  production build, and accept a budget that it enforces.
- **FR-012**: The pull-request template MUST include a modernization-step section: step number,
  a "no business-logic change" confirmation, gate results, and the per-role check result.

**Scope guard**
- **FR-013**: This step MUST NOT move, rename or modify application source files under `src`,
  except the test setup file and new type-declaration files.
- **FR-014**: This step MUST NOT add runtime dependencies. Only development tooling may be added.

### Key Entities

- **Baseline record:** a dated set of quality, size and coverage metrics for one commit. Later
  steps compare against it, and each step appends its own "after" numbers.
- **Typed source file:** any new or converted file under the strict checks. It coexists with
  untyped files until step 012.
- **Boundary finding:** a warning that one file imports another across a layer rule, attributed
  to the importing file's top-level folder.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 100% of attempts, a deliberately introduced type error in a typed file blocks
  the PR.
- **SC-002**: All tests pass after the step, and the number of tests equals the baseline (789).
- **SC-003**: The compressed first-download size is within ±1% of the baseline (≈ 368 KB).
- **SC-004**: The step's diff contains no changes to application source files under `src`, other
  than the test setup and new declaration files (verifiable by listing changed paths).
- **SC-005**: Lint reports 0 errors. Every boundary finding is a warning, and their count per
  folder is recorded.
- **SC-006**: A developer can create a typed file, import an existing module through `@/`, and
  read an environment setting, with editor autocompletion working, in under 5 minutes by
  following the README.
- **SC-007**: CI duration increases by no more than 2 minutes per pull request.
- **SC-008**: The per-role check on the dev environment (6 roles, English and Arabic) shows 0
  differences in behaviour.

## Assumptions

- The team chose TypeScript and the four-layer modular structure on 2026-11-19. This step only
  enables them.
- Node 24 is the supported runtime, as in the README and CI.
- The tools are listed in `docs/architecture/decisions.md` AD-1 and AD-2: the TypeScript
  compiler, the TypeScript ESLint integration and the boundaries plugin. They are added as
  development dependencies only.
- Moving the `shadcn` CLI out of runtime dependencies is a security item, so it belongs to step
  005, not here.
- Network-level test mocking (MSW), coverage reporting and the end-to-end smoke suite belong to
  step 002. In this step, the per-role check is done manually on dev, using the checklist in
  `quickstart.md`.
- No application file changes, so no translation, RTL or accessibility impact is expected.
