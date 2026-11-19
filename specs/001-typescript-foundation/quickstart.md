# Quickstart: Verifying Step 001 (TypeScript Foundation)

Run these from the repo root on Node 24, after `npm ci`.

## Q-1: Gates

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
npm test
```

```bash
npm run build
```

**Expected:**
- All four exit with code 0.
- Lint shows 0 errors.
- Tests report **158 files / 789 tests**.

## Q-2: The type gate actually blocks (SC-001)

On the PR branch, add `src/__typecheck_probe.ts` containing:

```ts
const n: number = 'x';
export default n;
```

Push it and confirm CI fails on **Type check**, naming the file and line. Then delete the file
and push again: CI is green. Record both run links in the PR.

## Q-3: Build output unchanged (SC-003)

Compare the bundle against the baseline:

```bash
npm run build
```

```bash
npm run bundle:report -- --budget 372
```

```bash
ls dist/assets | sed 's/-[A-Za-z0-9_-]*\./-*./' | sort | uniq -c > /tmp/after.txt
```

**Expected:**
- The entry total is within ±1% of the value in `baseline.md` (≈ 368 KB).
- The chunk names, ignoring hashes, are the same set as in the baseline listing.

## Q-4: No application source changed (SC-004)

```bash
git diff --name-only origin/dev...HEAD -- src
```

**Expected:** only these paths appear:
- `src/test/setup.js` (deleted)
- `src/test/setup.ts` (added)
- `src/vite-env.d.ts` (added)

## Q-5: Baseline record complete (FR-010)

`specs/001-typescript-foundation/baseline.md` contains, with the date and commit SHA:

| Metric | Command |
|---|---|
| Lint errors / warnings (JS) | `npm run lint` |
| Boundary warnings per folder | `npm run lint:boundaries` |
| Test files / tests | `npm test` |
| Build time | `npm run build` (Vite's "built in") |
| Entry gzip KB | `npm run bundle:report` |
| Untyped source files | `git ls-files 'src/**/*.js' 'src/**/*.jsx' \| wc -l` |
| 10 largest source files | `git ls-files 'src/**/*.js*' \| xargs wc -l \| sort -rn \| head -11` |
| CI duration (PR run) | GitHub Actions run summary |

## Q-6: Developer experience (SC-006)

Create `src/__dx_probe.ts`:

```ts
import { API_BASE_URL } from '@/lib/apiBase';
const url: string = import.meta.env.VITE_API_URL ?? API_BASE_URL;
export default url;
```

**Expected:**
- In VS Code, `@/lib/apiBase` resolves, and `import.meta.env.` autocompletes `VITE_API_URL`.
- `npm run typecheck` passes.
- Changing the name to `VITE_API_ULR` fails the type check.

Delete the probe afterwards; it must not be committed.

## Q-7: Per-role behaviour check on dev (SC-008)

This is done manually until step 002 automates it. After the deploy to dev, for each role
(admin, assessor, manager, governance, analytics, candidate) and each language (en, ar):

1. Sign in. The dashboard and sidebar look the same as before.
2. Open three sidebar pages. There are no errors in the console or as toasts.

Record a 6 × 2 table of ✅/❌ in the PR. Any ❌ blocks the merge to `main`.
