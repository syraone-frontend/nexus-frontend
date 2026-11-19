# Contract: Module Boundaries

This contract defines the import rules between layers and features. The rules are enforced by
ESLint (`eslint-plugin-boundaries` + `no-restricted-imports`) and fail CI once a module is in the
`structured` state.

## Layers

| Layer | Path | May import | Must not import |
|---|---|---|---|
| `app` | `src/app/**` | `@/features/*` (index only), `@/domain`, `@/shared/**` | — |
| `feature` | `src/features/<name>/**` | its own files; `@/features/<other>` (**index only**); `@/domain`; `@/shared/**` | `@/app/**`; `@/features/<other>/<anything-but-index>`; `axios`; `@/shared/api/client` except from its own `api.ts` |
| `domain` | `src/domain/**` | `@/domain/**` only | `react`, `react-dom`, `@/shared/**`, `@/features/**`, `@/app/**` |
| `shared` | `src/shared/**` | `@/shared/**`, `import type` from `@/domain` | `@/features/**`, `@/app/**` |
| `legacy` | anything still under `src/pages`, `src/components`, `src/lib`, `src/api`, `src/hooks`, `src/store`, `src/utils`, `src/constants`, `src/routes` | anything (rule at **warn**) | — |

## Feature public surface

Every feature has `src/features/<name>/index.ts`. It may export:

- **Pages,** as named exports for `React.lazy`, e.g. `export { default as ReportViewerPage } from './pages/ReportViewerPage'`.
- **Navigation entries:** `export const navItems: NavItem[]`.
- **Hooks and components** that other features are allowed to reuse. Each needs a one-line
  comment saying who uses it.
- **Types** (`export type { … }`).

It must not export `api.ts` functions. Other features use the hooks, never the raw API.

Lazy routes import through the index:
`lazy(() => import('@/features/reports').then(m => ({ default: m.ReportViewerPage })))`.
If that hurts chunking, a per-page entry such as `@/features/reports/pages.ts` is allowed. It
counts as part of the public surface and must be listed in the boundaries config.

## Internal layout of a feature

```text
features/<name>/
  index.ts        public surface (only file others import)
  api.ts          only file that imports @/shared/api client
  keys.ts         TanStack Query key factory
  hooks.ts        useXQuery / useXMutation wrappers
  model.ts        types + pure logic for this feature
  components/     internal components
  pages/          route-level components
  __tests__/
```

## Error messages (must be actionable)

- `Import "@/features/reports/components/X" from features/coach — use "@/features/reports" (public index).`
- `features/* may not import axios or @/shared/api/client — call it from this feature's api.ts.`
- `domain/* must not import React.`

## Rollout

- **Step 001:** rules installed at *warn* for every element type.
- **Steps 006–008, when a module's PR merges:** that module's own folder switches to *error*. The boundaries
  config gains `{ type: 'feature', pattern: 'src/features/<name>', mode: 'error' }`.
- **Step 012:** the `legacy` element type is deleted and every rule is *error*.
