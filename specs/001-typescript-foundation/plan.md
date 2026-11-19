# Implementation Plan: TypeScript Foundation (Roadmap Step 001)

**Branch**: `001-typescript-foundation` | **Date**: 2026-11-19 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-typescript-foundation/spec.md`

**Program**: Step 001 of [`specs/ROADMAP.md`](../ROADMAP.md). Shared design is in
[`docs/architecture/`](../../docs/architecture/README.md).

## Summary

This step lets TypeScript coexist with today's JavaScript, adds a TS-aware lint and a CI type
gate, installs the architecture boundary rules in **warn** mode, and records a baseline for later
steps. No file in `src` changes, except `src/test/setup.js`, which becomes `.ts`, and a new
`src/vite-env.d.ts`. No runtime dependency is added.

## Technical Context

| | |
|---|---|
| **Language/Version** | JavaScript (ES2022 + JSX) today, plus TypeScript (exact version pinned at install; ≥ 5.9). Node 24. |
| **Primary Dependencies** | Unchanged at runtime. **Dev only, added:** `typescript`, `typescript-eslint`, `eslint-plugin-boundaries`, `@types/node`. |
| **Storage** | N/A |
| **Testing** | Vitest 4 + Testing Library + jsdom. Baseline: 158 files, 789 tests. Vitest's default `include` already matches `.ts/.tsx`, so no test-config change is needed. |
| **Target Platform** | Unchanged (browser SPA, nginx image) |
| **Project Type** | Web SPA, frontend only |
| **Performance Goals** | Build output unchanged (entry ±1% of ≈ 368 KB gzip); CI time ≤ +2 min |
| **Constraints** | Constitution VIII (no logic change); FR-013 (no app source edits); FR-014 (no runtime deps) |
| **Scale/Scope** | ~10 files touched: 4 new config/declaration files, 3 edited config files, 1 test setup rename, 1 script, PR template, baseline doc |

## Constitution Check

*GATE: must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Feature-Based Modularity | Boundary rules from `docs/architecture/module-boundaries.md` are installed at *warn* (rollout row "Step 001"). | ✅ |
| II. TypeScript, Strict | `strict` + `noUncheckedIndexedAccess` for typed files; `tsc --noEmit` gate in CI. `allowJs` is temporary, by design (AD-1). | ✅ (transitional, see Complexity Tracking) |
| III. Single Source of Domain Truth | Not touched (step 003). | ➖ N/A |
| IV. Typed, Encoded API Access | Not touched (step 004). | ➖ N/A |
| V. PRD Governance in UI | No app code changes, so no new violations. | ✅ |
| VI. Bilingual & Accessible | No UI changes; parity and RTL tests keep running. | ✅ |
| VII. Incremental, Test-Gated | One small PR; the test count must stay 789; the gate is added to CI. | ✅ |
| VIII. Logic-Preserving | Only tooling and config change. Verified by SC-002, SC-004 and SC-008. | ✅ |

**Post-design re-check:** passes. Nothing in research or the quickstart introduces app-code
changes.

## Project Structure

### Documentation (this feature)

```text
specs/001-typescript-foundation/
├── spec.md
├── plan.md              # this file
├── research.md          # step-specific decisions (references docs/architecture/decisions.md)
├── quickstart.md        # how to verify this step
├── baseline.md          # created by the implementation (FR-010)
├── checklists/requirements.md
└── tasks.md
```

No `data-model.md` and no `contracts/`. This step defines no entities and exposes no
interfaces; the shared contracts are in `docs/architecture/`.

### Source code touched (repository root)

```text
tsconfig.json                  NEW  solution file: references app + node configs
tsconfig.app.json              NEW  src/** (DOM, strict, allowJs, checkJs false, paths @/*)
tsconfig.node.json             NEW  vite.config.ts and scripts (Node types)
jsconfig.json                  DELETE (superseded by tsconfig.app.json paths)
vite.config.js → vite.config.ts  RENAME + types (same config object)
eslint.config.js               EDIT  add TS block, mirror existing rules, boundaries at warn
package.json                   EDIT  devDependencies; scripts: typecheck, bundle:report
.github/workflows/ci.yml       EDIT  "Type check" step after lint
.github/pull_request_template.md  NEW  modernization-step section
scripts/bundle-report.mjs      NEW  gzip size of entry assets, with optional budget
src/vite-env.d.ts              NEW  ImportMetaEnv { VITE_API_URL }, vite/client types
src/test/setup.js → setup.ts   RENAME + types (same behaviour)
README.md                      EDIT  short "TypeScript" note in Getting started / Conventions
specs/001-typescript-foundation/baseline.md  NEW
```

**Structure decision.** The repo keeps its current `src/` layout in this step. The four-layer
structure starts in step 003 (`src/domain`) and step 004 (`src/shared/api`).

## Phase 0: Research

See [research.md](./research.md). It covers:
- the split into two tsconfigs
- how `vite.config` gets its types
- how the existing ESLint rules are mirrored to TS
- the boundaries element patterns for today's folders
- the bundle-report method

## Phase 1: Design & Contracts

- **Entities:** none. The "Baseline record" is a document (FR-010), and its structure is in
  quickstart Q-5.
- **Contracts:** none new. This step implements the "Step 001" rollout row of
  [`docs/architecture/module-boundaries.md`](../../docs/architecture/module-boundaries.md) and
  decision AD-1 of [`docs/architecture/decisions.md`](../../docs/architecture/decisions.md).
- **Validation guide:** [quickstart.md](./quickstart.md).

## Risks & mitigations

| Risk | Mitigation |
|---|---|
| Renaming `vite.config.js` changes resolution or plugin behaviour | Keep the config object identical. Compare `dist/` file names and the bundle report before and after (Q-3). |
| `src/test/setup.ts` strict typing pushes logic changes into the jsdom shims | Use typed casts only. No change to the shim logic; all 789 tests must pass. |
| typescript-eslint config changes how JS files are linted | Apply the TS parser and rules only to `**/*.{ts,tsx}`. The JS block stays byte-identical, and the JS lint warning count must equal the baseline. |
| Boundary warnings flood the output and hide real warnings | Report boundary warnings in a separate summary (`npm run lint:boundaries`). The normal lint output keeps showing them, but the baseline records the counts per folder. |

## Complexity Tracking

| Violation (temporary) | Why needed | Simpler alternative rejected because |
|---|---|---|
| `allowJs: true` with `checkJs: false` (Principle II wants everything typed) | 392 JS files are converted gradually over steps 003–012 | Converting everything at once breaks Principle VII (incremental) and Principle VIII (risk of logic drift) |
| Boundary rules at *warn* (Principle I wants them enforced) | No code has moved yet, so every legacy file would fail | Enforcing now would block every PR, including unrelated feature work |
