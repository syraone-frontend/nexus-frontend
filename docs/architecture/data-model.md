# Data Model: Modernization Program (shared by all roadmap steps)

The program adds no persisted data. Its "entities" are:
- the domain vocabulary types (step 003)
- the module manifest (steps 006–008)
- the state of each module's migration

**Rule for every row below:** values are copied **exactly** as the code uses them today
(constitution Principle VIII). Where the code is inconsistent, the inconsistency is preserved
at each call site and listed in the logic backlog. It is not "fixed" during the move.

## 1. Domain vocabulary (`src/domain`)

Every type below is a closed string-literal union, derived from an `as const` object, with one
glossary i18n key per value. These are the values the code and backend use today; the
inconsistencies found are noted.

| Type | Values | Notes / source of truth |
|---|---|---|
| `Role` | `admin`, `assessor`, `manager`, `governance`, `analytics`, `candidate` | Legacy `user` and unknown values normalise to `candidate` via `normalizeRole()`, as `canAccess` does today. `STAFF_ROLES` is derived, never redeclared. |
| `UseCase` | `developmental`, `hiring_support_validated_blueprint`, `selection_support`, `coaching`, `self_reflection`, `succession_planning`, `team_development`, `promotion_readiness`, `onboarding` | Each entry carries `v1Permitted: boolean`, which is true only for the first two (PRD §0.4). This is data only. Every picker keeps its **current** option list: Sessions shows 7, SessionDetail 8, AssessmentAgent 8, the filters 9. Each picker's list is exported from `src/domain` under a named constant, such as `SESSION_ASSIGN_USE_CASES`. Narrowing them to `V1_USE_CASES` is in the logic backlog (D-3). |
| `ReportAudience` | `candidate`, `assessor`, `hiring_manager`, `admin`, `executive` | `executive` appears only in sharing today. Per-role policy (`allowedAudiencesForRole`, `defaultAudienceForRole`) moves here unchanged. |
| `DomainCode` | `D1`…`D6` | Display-name keys `glossary:domain.d1…d6`. |
| `DimensionCode` | 34 codes: `D1-CE` … `D5-WS` (list in `BlueprintEditor/dimensions.js`) | Each has `domain`, `nameKey` (`glossary:dimension.name.*`) and `phase: 'v1' \| 'phase2'` (D3 and D5 are `phase2`). The conflicting hard-coded names in ControlGrid, NormsViewer and admin/util are deleted in favour of the glossary. |
| `D6IndexCode` | `CAI`, `DII`, `AFI`, `ECFI`, `SII`, `DDI`, `PDRI`, `ECSI` | Kept for parity and flagged `prdStatus: 'not_in_prd'` (data only), so a later logic-backlog spec (D-4) can gate them. |
| `SessionStatus` | `not_started`, `in_progress`, `paused`, `completed`, `expired`, `voided` (+ legacy `finished`, `scored` seen in two dashboards) | `REPORTABLE_STATUSES` (4 identical copies today) is declared once. `COMPLETED_STATUSES` (2 copies) is declared once **only if** the copies are identical. If they differ, each keeps its own named constant. |
| `BlueprintStatus` | `draft`, `under_review`, `approved`, `validated`, `deprecated`, `archived`, `rejected` | Field name is **`approval_status`**. Each call site keeps reading the field it reads today. `GovernanceDashboard` still reads `bp.status` (bug B-2, logic backlog). An accessor `blueprintStatusOf(bp)` is provided for new code only. |
| `OutputState` | `VISIBLE`, `VISIBLE_WITH_CAUTION`, `DOWNGRADED`, `HIDDEN`, `BLOCKED`, `NOT_GENERATED` | `normalizedOutputState()` and `isMeasuredDimension()` move from `dimensionVisibility.js`. |
| `ValidityState` | `VALID`, `PASS_WITH_LIMITS`, `VALID_BUT_UNINTERPRETABLE`, `INCOMPLETE`, `INVALID` | The PRD adds `DEFERRED` (§6.3); it is not used yet. |
| `ConfidenceBand` | `high`, `moderate`, `low`, `unacceptable` | **Casing is inconsistent today:** one comparison uses `'HIGH'`. That comparison is kept as is, because normalising it could change what is shown (logic backlog). `normalizeConfidence()` is available for new code only. |
| `CounterbalanceCondition` | `A`, `B`, `C` | Display only. |

**Validation rules:**
- Every vocabulary type has an `is<Type>(value): value is <Type>` guard and a `<type>Label(t, value)` helper.
- Unknown values from the API never throw. They render as `glossary:*.unknown`.

## 2. Module manifest

| Field | Meaning |
|---|---|
| `name` | Feature folder name (kebab-case), e.g. `reports` |
| `publicSurface` | Exports of `features/<name>/index.ts`: page components (for lazy routes), nav entries, hooks and types other features may use |
| `routes` | Route paths it provides (the access roles stay in `app/router/routeAccess.ts`) |
| `dependsOn` | Other features it imports via their `index.ts` (must be acyclic) |
| `apiEndpoints` | Endpoints called in its `api.ts` |

Allowed cross-feature dependencies (target):

```text
dashboards → sessions, reports, blueprints, analytics, scoring, auth
reports    → auth (user/role), domain
sharing    → reports
coach      → reports
insights   → reports, sessions
scoring    → reports (dimension cells), sessions
sessions   → blueprints (picker), auth
blueprints → auth
everything → domain, shared
```

Cycles are forbidden and checked by `boundaries/no-private` plus a dependency-cycle lint rule
(`import/no-cycle`, scoped to `src/features`).

## 3. Migration slice (state machine)

Each module goes through these states. Steps 006–008 move it to `structured`, step 009 to
`data-migrated`, and step 012 to `final`. PR labels: `migration:structure`, `migration:data`.

```text
legacy ──step 006/007/008──▶ structured ──step 009──▶ data-migrated ──step 012──▶ final
  │                        │                            │
  │ code under src/pages   │ under src/features/<name>  │ api.ts + query hooks only
  │ boundary: warn         │ boundary: error, typed     │ no useEffect fetches
  │                        │ old paths re-export        │ old paths re-export
```

| State | Entry criteria |
|---|---|
| `structured` | Files moved with `git mv`, converted to `.ts`/`.tsx`, `index.ts` exists, imports from other features go through `index.ts`, tests moved with the code, per-role E2E smoke suite (step 002) green |
| `data-migrated` | All server calls in `api.ts` via `apiPath()` and typed client; reads via TanStack Query with behaviour-preserving defaults (decisions.md AD-4); existing flows unchanged |
| `final` | Compatibility re-exports removed; no legacy importer remains |
