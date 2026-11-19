---
description: "Task list for roadmap step 001: TypeScript Foundation"
---

# Tasks: TypeScript Foundation (Roadmap Step 001)

**Input**: Design documents from `specs/001-typescript-foundation/`
(spec.md, plan.md, research.md, quickstart.md)

**Tests**: No new unit tests. The existing 789 tests are the regression check. Checks are listed
as Verify tasks, using quickstart.md.

**Scope guard (spec FR-013, FR-014; constitution Principle VIII)**:
- Under `src`, only `src/test/setup.*` and the new `src/vite-env.d.ts` may change.
- Only development dependencies may be added.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1–US3 from spec.md

---

## Phase 1: Setup

- [ ] T001 Open a docs-only PR into `dev` containing the program documents: `.specify/`, `.claude/skills/speckit-*`, `specs/ROADMAP.md`, `docs/architecture/`, `specs/001-typescript-foundation/`
- [ ] T002 Once T001 is merged, create branch `001-typescript-foundation` from `dev`
- [ ] T003 Add exact-version dev dependencies to `package.json` / `package-lock.json` with `npm i -D -E`: `typescript`, `typescript-eslint`, `eslint-plugin-boundaries`, `@types/node`. Do not touch `dependencies` (FR-014).

---

## Phase 2: Foundational (blocking)

**Purpose**: Measure the "before" state on unchanged code, so every later check has something
to compare against.

- [ ] T004 Create `scripts/bundle-report.mjs`, which gzips the entry assets listed in `dist/index.html`, prints a table and total, and accepts `--budget <KB>` (research R-5). Add a `"bundle:report": "node scripts/bundle-report.mjs"` script to `package.json`.
- [ ] T005 Create `specs/001-typescript-foundation/baseline.md` with the "before" values for every metric in quickstart Q-5 except boundary warnings, measured on the T002 commit. Also save the hash-stripped `dist/assets` name listing used in Q-3.

**Checkpoint**: Baseline recorded. Story work can begin.

---

## Phase 3: User Story 1 - Write typed code next to existing code, checked on every PR (Priority: P1) 🎯 MVP

**Goal**: TypeScript works next to JS, and a CI type gate blocks type errors.

**Independent Test**: quickstart Q-1, Q-2, Q-3, Q-4 and Q-6.

- [ ] T006 [P] [US1] Create `tsconfig.app.json` for `src/**`, following decisions.md AD-1 and research R-1:
  - `strict`, `allowJs`, `checkJs: false`, `noEmit`
  - `jsx: react-jsx`, `moduleResolution: bundler`
  - `noUncheckedIndexedAccess`, `verbatimModuleSyntax`
  - `paths: { "@/*": ["./src/*"] }`
  - `types: ["vite/client", "vitest/globals", "@testing-library/jest-dom"]`
- [ ] T007 [P] [US1] Create `tsconfig.node.json` for `vite.config.ts` and `scripts/**/*.ts`, with `types: ["node"]` (research R-1)
- [ ] T008 [US1] Create `tsconfig.json` as a solution file referencing both configs, and delete `jsconfig.json`. Confirm the `@/` alias still resolves in VS Code.
- [ ] T009 [P] [US1] Create `src/vite-env.d.ts` with `/// <reference types="vite/client" />` and `ImportMetaEnv { readonly VITE_API_URL?: string }` (spec FR-005)
- [ ] T010 [US1] Rename `vite.config.js` to `vite.config.ts` with `git mv`. Import `defineConfig` from `vitest/config`, drop the triple-slash reference, and keep the config object identical (research R-2).
- [ ] T011 [US1] Rename `src/test/setup.js` to `src/test/setup.ts` with `git mv`, add typed casts only, and keep the shim logic unchanged. Update `setupFiles` in `vite.config.ts`.
- [ ] T012 [US1] Add `"typecheck": "tsc -b --noEmit"` to `package.json`, with the fallback described in research R-1 if `-b --noEmit` is not supported
- [ ] T013 [US1] Add a step `- name: Type check` / `run: npm run typecheck` after lint in `.github/workflows/ci.yml`, and rename the job to "Frontend - lint + typecheck + test + build" (research R-6)
- [ ] T014 [US1] Verify quickstart Q-1, Q-3, Q-4 and Q-6 locally. Then push and run Q-2 (the probe fails CI; removing it makes CI pass) and record both run links.

**Checkpoint**: US1 is shippable on its own.

---

## Phase 4: User Story 2 - Lint understands typed code and shows architecture warnings (Priority: P2)

**Goal**: The same lint rules apply to TS. Boundary rules are installed in warn mode.

**Independent Test**:
- lint shows 0 errors
- the JS warning count equals the baseline
- a `.ts` probe that reads `response.data.detail` fails lint
- `npm run lint:boundaries` prints counts per folder

- [ ] T015 [US2] Add a `**/*.{ts,tsx}` block to `eslint.config.js` (research R-3):
  - `typescript-eslint` recommended plus the same `react-hooks` and `react-refresh` presets
  - the identical `no-restricted-syntax` detail ban
  - `@typescript-eslint/no-unused-vars` with `varsIgnorePattern: '^_'`
  - leave the existing JS block unchanged
- [ ] T016 [US2] Extend the two override blocks in `eslint.config.js` (detail-parsing helpers; test globals) from `{js,jsx}` to `{js,jsx,ts,tsx}`
- [ ] T017 [US2] Configure `eslint-plugin-boundaries` in `eslint.config.js`: element types `app`, `feature`, `domain`, `shared`, `legacy` with the patterns from research R-4, and the rules from `docs/architecture/module-boundaries.md`, **all at `warn`** (spec FR-009)
- [ ] T018 [P] [US2] Create `scripts/lint-boundaries.mjs`, which runs ESLint through its Node API filtered to `boundaries/*` rules and prints the warning count per top-level `src` folder. Add a `"lint:boundaries"` script to `package.json`.
- [ ] T019 [US2] Verify:
  - `npm run lint` shows 0 errors, and the JS warning count equals the `baseline.md` value
  - a temporary `src/__lint_probe.ts` that reads `err.response.data.detail` produces a lint error
  - delete the probe afterwards

**Checkpoint**: US1 and US2 both work.

---

## Phase 5: User Story 3 - A recorded baseline that later steps compare against (Priority: P3)

**Goal**: A complete baseline and a PR process that later steps reuse.

**Independent Test**: quickstart Q-5; a new PR shows the modernization-step section.

- [ ] T020 [P] [US3] Create `.github/pull_request_template.md` with a "Modernization step" section (spec FR-012):
  - the roadmap step number
  - a "No business-logic change (constitution VIII)" checkbox
  - Q-1 gate results
  - bundle report numbers
  - the per-role × language result table
- [ ] T021 [US3] Add the "Boundary warnings per folder" output of `npm run lint:boundaries` to `specs/001-typescript-foundation/baseline.md`, plus an "After step 001" column for every metric
- [ ] T022 [P] [US3] Add a short "TypeScript" note to the `README.md` conventions:
  - new files may be `.ts`/`.tsx`
  - run `npm run typecheck`
  - boundary warnings are expected until steps 006–008
  - link to `specs/ROADMAP.md`
- [ ] T023 [US3] Verify quickstart Q-5: every metric has a before and after value, with the date and commit SHA

---

## Phase 6: Polish & Release

- [ ] T024 Run `/speckit-analyze` on `specs/001-typescript-foundation/` and resolve any findings
- [ ] T025 Open the PR into `dev` using the new template, and attach Q-1…Q-6 results. After the dev deploy, run quickstart Q-7 (6 roles × en/ar) and record the table.
- [ ] T026 After merge, mark step 001 **Done** in `specs/ROADMAP.md`, note the actual CI-duration delta (SC-007), and add the next action: `/speckit-specify` for step 002 (regression safety net)

---

## Dependencies & Execution Order

```text
T001 → T002 → T003 → T004 → T005 ─┬─► US1 (T006–T014) ─► US2 (T015–T019) ─► US3 (T020–T023) ─► T024–T026
                                   └─ T020, T022 may start any time after T005
```

- **US1:** needs the baseline (T005) first, so the "before" numbers are taken on unchanged code.
- **US2:** needs US1's TS configs, because typescript-eslint uses `tsconfig.app.json`.
- **US3:** T021 needs T018. T020 and T022 are independent.

## Parallel opportunities

- T006, T007 and T009 can run together (separate new files).
- T018 can run alongside T015–T017 (separate script file).
- T020 and T022 can run alongside any story phase after T005.

## Implementation Strategy

- **MVP = US1.** Merging Phase 1–3 alone already lets the team write TS with a CI gate.
- **Size:** one PR for the whole step (≈ 10 files) is fine. If review prefers smaller pieces,
  split it as US1 → US2 → US3, three PRs in that order.
- **Estimate:** 2–3 days, including the dev-deploy check.
