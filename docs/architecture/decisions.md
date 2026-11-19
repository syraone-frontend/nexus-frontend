# Architecture Decisions: Modernization Program

These decisions are shared by every step in `specs/ROADMAP.md`. Each step's `research.md` refers
to the decisions it applies, and adds any decision specific to that step.

| ID | Decision | Applied in step |
|---|---|---|
| AD-1 | TypeScript adoption mode | 001 |
| AD-2 | Enforcing module boundaries | 001 (warn), 006–008 (error per module), 012 (global) |
| AD-3 | Backend types from OpenAPI | 004 |
| AD-4 | Server-state layer | 009 |
| AD-5 | Test mocking during the move | 002, 006–008, 012 |
| AD-6 | Request path safety (S-1) | 004 |
| AD-7 | Feature granularity | 006–008 |
| AD-8 | Where routing and access rules live | 008 |
| AD-9 | Translations stay as they are | 003, 008 |
| AD-10 | Security upgrades are their own step | 005 |

## AD-1: TypeScript adoption mode

- **Decision:** Add a `tsconfig.json` with these options: `strict: true`, `allowJs: true`,
  `checkJs: false`, `noEmit: true`, `jsx: "react-jsx"`, `moduleResolution: "bundler"`,
  `paths: { "@/*": ["./src/*"] }`, `noUncheckedIndexedAccess: true`,
  `verbatimModuleSyntax: true`. Vite and Vitest transpile TS natively, so `tsc --noEmit` is the
  only type gate. `allowJs` is switched off in step 012.
- **Rationale:** With strict mode on from the first `.ts` file, converted code is never
  half-typed. `allowJs` keeps the JavaScript we haven't touched yet working, and
  `checkJs: false` avoids thousands of errors in files nobody has converted.
- **Alternatives considered:**
  - `checkJs` with JSDoc only: weaker and noisier.
  - Big-bang rename with `@ts-nocheck`: hides errors and produces one giant diff.
  - Loose mode now, strict later: in practice it rarely gets tightened.

## AD-2: Enforcing module boundaries

- **Decision:** Use `eslint-plugin-boundaries` (flat config) with five element types: `app`,
  `feature`, `domain`, `shared` and `legacy`. Rules are in
  [module-boundaries.md](./module-boundaries.md). In addition, `no-restricted-imports` blocks
  `@/lib/http` and `axios` everywhere except `src/shared/api/**` and `src/features/*/api.ts`.
- **Rollout:**
  - Step 001: warn everywhere.
  - Steps 006–008: each migrated module switches to error.
  - Step 012: `legacy` is removed and every rule is an error.
- **Alternatives considered:**
  - dependency-cruiser: a separate tool, though it may still be used later for a dependency graph.
  - `import/no-restricted-paths`: every zone has to be listed by hand, and it can't express "index only".
  - Nx: more than one SPA needs.

## AD-3: Backend types from OpenAPI

- **Decision:** Use `openapi-typescript` to generate `src/shared/api/schema.gen.ts` from a
  committed snapshot of the backend's `/openapi.json`. CI regenerates the file and fails if it
  differs from the committed one. Axios stays: the generated file holds types only.
- **Rationale:** Hand-written copies of backend shapes drift. That drift is how the
  `status` / `approval_status` confusion happened.
- **Alternatives considered:**
  - `openapi-fetch`: would replace axios and its refresh interceptor.
  - `orval`: heavy and opinionated.
  - Hand-written types: they drift.

## AD-4: Server-state layer

- **Decision:** Use TanStack Query v5. In this program its defaults are set so behaviour
  doesn't change:
  - `staleTime: 0` and `gcTime: 5 min`, so data is fetched on mount exactly as today
  - `refetchOnWindowFocus: false` and `refetchOnReconnect: false`
  - `retry: 0`, matching today's single attempt (the axios refresh interceptor is unchanged)
- **What we still gain:** de-duplication of identical in-flight requests, cancellation through
  `AbortSignal`, and consistent loading and error states.
- **Needs product OK:** a non-zero `staleTime`, which would stop refetching on every mount.
- **Alternatives considered:**
  - SWR: weaker mutation and cancellation support.
  - RTK Query: brings Redux in.
  - A home-made cache: reinvents the same thing.

## AD-5: Test mocking during the move

- **Decision:**
  - New and moved tests mock at the network level with MSW, or at the feature boundary
    (`@/features/<x>/api`).
  - Untouched tests keep `vi.mock('@/lib/http')`, and `src/lib/http.js` stays a re-export
    (a shim) until step 012.
- **Rationale:** Mocks tied to module paths break whenever files move. MSW mocks are
  path-independent, and they also exercise `apiPath()`.

## AD-6: Request path safety (S-1)

- **Decision:** Build every request path with
  `apiPath(template, params, kinds?)`.
  - Each parameter is validated by its kind: `uuid`, `int`, a closed literal set, or `slug`.
  - Each parameter is then `encodeURIComponent`-ed.
  - Route components validate their ID params and render the existing NotFound page when one
    is invalid.
- **Behaviour:** valid IDs behave exactly as today. Only malformed or malicious IDs are rejected.
- **Alternatives considered:**
  - Encoding at each call site: easy to forget.
  - A URL-rewriting interceptor: it can't tell which part of the URL is a parameter.

## AD-7: Feature granularity

- **Decision:** 15 feature modules, listed in [module-map.md](./module-map.md):
  - auth, account, dashboards, assessment, sessions, blueprints, item-bank, reports
  - sharing, insights, coach, scoring, governance, analytics, users
- **Alternatives considered:**
  - One module per route (~50): too fine.
  - One module per role: duplicates logic across roles.

## AD-8: Where routing and access rules live

- **Decision:**
  - `src/app/router` owns the route table, `routeAccess.ts` and `ProtectedRoute`.
  - Features export their pages and nav items through their public index.
  - Report-audience policy moves to `src/domain/audiences.ts`, unchanged.
- **Rationale:** Access rules span features and need to stay in one reviewed file.

## AD-9: Translations stay as they are

- **Decision:** Keep the 9 namespaces and the existing keys. The files move to
  `src/shared/i18n` in step 008. Lazy-loading namespaces is step 010.
- **Rationale:** Re-keying translations per feature would touch every `t()` call, for no
  structural gain.

## AD-10: Security upgrades are their own step

- **Decision:** The axios and react-router upgrades, moving `shadcn` to devDependencies, HTTP
  headers and CSP, and CI pinning are all done in step 005, separately from the structure steps.
- **Rationale:** If something regresses, it can be traced to a single step.
