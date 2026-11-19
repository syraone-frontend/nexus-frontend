# Research: TypeScript Foundation (Step 001)

Program-wide decisions are in [`docs/architecture/decisions.md`](../../docs/architecture/decisions.md).
This step applies **AD-1** (TypeScript adoption mode) and **AD-2** (boundaries, warn stage). The
decisions below are specific to this step.

## R-1: Two tsconfigs plus a solution file

- **Decision:** `tsconfig.json` is a solution file that references `tsconfig.app.json` and
  `tsconfig.node.json`.

  | File | Covers | Libraries and types |
  |---|---|---|
  | `tsconfig.app.json` | `src/**` | DOM libs; types `vite/client`, `vitest/globals`, `@testing-library/jest-dom` |
  | `tsconfig.node.json` | `vite.config.ts`, `scripts/**/*.ts` | Node types |

  The `typecheck` script runs `tsc -b --noEmit`. If the installed TS version does not support
  `-b` together with `--noEmit`, it runs `tsc --noEmit -p tsconfig.app.json && tsc --noEmit -p
  tsconfig.node.json` instead.
- **Rationale:** Browser code and Node code need different global types. This is the standard
  layout of the Vite React-TS template, so it is familiar to new developers.
- **Alternatives considered:** a single tsconfig. Rejected because it mixes DOM and Node globals,
  which hides mistakes such as using `process.env` in browser code.

## R-2: Typing `vite.config.ts` without changing behaviour

- **Decision:** Rename the file and keep the config object byte-for-byte equivalent.
  - Import `defineConfig` from `vitest/config`. It is the same pass-through as Vite's version,
    and it also types the `test` key.
  - Drop `/// <reference types="vitest" />`.
  - `loadEnv` keeps reading `VITE_DEV_PROXY_TARGET` and `VITE_DEV_POLLING`. Both are typed as
    `string | undefined`.
- **Verification:** `dist/` file names and sizes match the baseline build (quickstart Q-3).
- **Alternatives considered:** keep `vite.config.js` and type it with JSDoc. Rejected because the
  constitution prefers real TS, and the config is small.

## R-3: Mirroring the existing ESLint rules for TS

- **Decision:** add a second block for `**/*.{ts,tsx}` with:
  - `typescript-eslint` recommended (not type-aware yet, to keep lint fast)
  - the same `react-hooks` and `react-refresh` presets
  - the same `no-restricted-syntax` rule that bans `response.data.detail`
  - `@typescript-eslint/no-unused-vars` with `varsIgnorePattern: '^_'` (audit Q-9)

  The existing JS block is left unchanged, so JS lint results equal the baseline.

  The test-globals and "detail parsing allowed" override blocks are extended to
  `{js,jsx,ts,tsx}`.
- **Rationale:** a typed file must never be linted *less* strictly than the JS it replaces
  (spec FR-008).
- **Alternatives considered:** type-aware linting (`recommendedTypeChecked`). Deferred to step
  012: it is slow, and there are almost no TS files yet.

## R-4: Boundaries element patterns for today's tree

- **Decision:** define the element types from `module-boundaries.md`:
  - `app` = `src/app/**`
  - `feature` = `src/features/*/**`
  - `domain` = `src/domain/**`
  - `shared` = `src/shared/**`
  - `legacy` = `src/{pages,components,lib,api,hooks,store,utils,constants,routes,i18n,test}/**` plus `src/*.{js,jsx}`

  Every rule is set to `warn`. `app`, `feature`, `domain` and `shared` are empty today, so they
  produce no findings yet, but they are ready for steps 003–008. In addition,
  `npm run lint:boundaries` prints the count of boundary warnings per folder, for the baseline.
- **Rationale:** it is the exact config later steps will tighten, with no rework needed.
- **Alternatives considered:** installing the plugin later. Rejected because the baseline
  needs the counts now.

## R-5: Measuring first-download size

- **Decision:** `scripts/bundle-report.mjs` does the following:
  - parses `dist/index.html` for the entry `<script>` and `<link rel="modulepreload|stylesheet">`
    assets
  - gzips each asset with Node's `zlib` at level 9
  - prints a table and the total
  - with `--budget <KB>`, exits with code 1 if the total exceeds the budget

  The baseline value is recorded in `baseline.md`.
- **Rationale:** this matches how the audit measured the 368 KB, so the numbers are comparable.
  It needs no dependency.
- **Alternatives considered:**
  - `rollup-plugin-visualizer`: a heavier tool, and its report is visual rather than a gate.
  - `size-limit`: an extra dependency, and harder to point at the HTML entry.

## R-6: CI placement

- **Decision:** add a step named "Type check" (`npm run typecheck`) right after lint and before
  "Unit tests" in `.github/workflows/ci.yml`. The CD workflows call CI through `workflow_call`,
  so they pick it up automatically.
- **Rationale:** it fails fast, about 10–30 s, before the 12-minute test run.
