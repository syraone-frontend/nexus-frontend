# Contract: Domain Vocabulary (`@/domain`)

`src/domain` is the only place the NEXUS vocabulary is declared. Value lists and the reasons for
them are in [data-model.md §1](./data-model.md#1-domain-vocabulary-srcdomain).

## Public API (`src/domain/index.ts`)

```ts
// Shape only. Implemented in roadmap step 003.
export type Role = 'admin' | 'assessor' | 'manager' | 'governance' | 'analytics' | 'candidate';
export const ROLES: readonly Role[];
export const STAFF_ROLES: readonly Exclude<Role, 'candidate'>[];
export function normalizeRole(raw: unknown): Role;            // legacy/unknown → 'candidate'

export type UseCase = /* 9 literals */;
export const USE_CASES: readonly { value: UseCase; v1Permitted: boolean; labelKey: string }[];
export const V1_USE_CASES: readonly UseCase[];                // derived: v1Permitted === true
export function isUseCase(v: unknown): v is UseCase;

export type ReportAudience = 'candidate' | 'assessor' | 'hiring_manager' | 'admin' | 'executive';
export function allowedAudiencesForRole(role: Role): ReportAudience[];
export function defaultAudienceForRole(role: Role): ReportAudience | null;

export type DomainCode = 'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6';
export type DimensionCode = /* 34 literals */;
export const DIMENSIONS: readonly { code: DimensionCode; domain: DomainCode; nameKey: string; phase: 'v1' | 'phase2' }[];
export function dimensionsByDomain(d: DomainCode): readonly DimensionCode[];

export type SessionStatus = /* … */;  export const REPORTABLE_STATUSES: readonly SessionStatus[];
export type BlueprintStatus = /* … */; export function blueprintStatusOf(bp: { approval_status?: string; status?: string }): BlueprintStatus | 'unknown';
export type OutputState = /* … */;     export function normalizedOutputState(d: unknown): OutputState | null;
export type ValidityState = /* … */;
export type ConfidenceBand = 'high' | 'moderate' | 'low' | 'unacceptable';
export function normalizeConfidence(raw: unknown): ConfidenceBand | null;
```

## Guarantees

1. **Zero runtime dependencies.** No React, no i18n instance. Label helpers return i18n keys,
   and the UI calls `t(key)`.
2. **Behaviour parity.** `normalizeRole`, `allowedAudiencesForRole`, `defaultAudienceForRole`,
   `normalizedOutputState` and `isMeasuredDimension` return the same results as today's
   implementations. Their existing tests move here unchanged and must pass.
3. **Unknown input never throws.** The guards return `false` and the normalisers return `null`
   or a safe default.
4. **Single declaration.** A lint rule (`no-restricted-syntax`) flags array literals in
   `src/features/**` and `src/app/**` that contain two or more vocabulary values, e.g.
   `['developmental', 'coaching']`. It points the developer to `@/domain`.

## Tests required

- Snapshot of every list: `USE_CASES`, `DIMENSIONS`, roles and statuses.
- Every `nameKey` / `labelKey` exists in both `en` and `ar` glossaries.
- Parity tests carried over from `routeAccess.test.js`, `reportAudience` and `dimensionVisibility`.
- `V1_USE_CASES` equals exactly `['developmental', 'hiring_support_validated_blueprint']`. This
  is data only and no picker uses it during the modernization program.
- **Picker parity:** each per-picker constant (e.g. `SESSION_ASSIGN_USE_CASES`) equals the option
  list that picker renders today, in the same order. This proves Principle VIII for step 003.
