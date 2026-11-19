# Contract: API Access (`@/shared/api` + `features/*/api.ts`)

## Shared API surface (`src/shared/api/index.ts`)

```ts
// Shape only.
export const client: AxiosInstance;            // today's lib/http default export (auth + refresh interceptors), unchanged behaviour
export const publicClient: AxiosInstance;      // today's lib/publicHttp (no auth, no redirect)
export const API_BASE_URL: string; export const API_ROOT_URL: string;

type ParamKind = 'uuid' | 'int' | 'slug' | { oneOf: readonly string[] };
export function apiPath<T extends string>(template: T, params: PathParams<T>, kinds?: Partial<Record<keyof PathParams<T>, ParamKind>>): string;
export class InvalidPathParamError extends Error { param: string; value: unknown }

export function errorDetail(err: unknown): string | null;   // moved unchanged
export function translateError(err: unknown, t?: TFunction): string | null;

export const queryClient: QueryClient;          // behaviour-preserving defaults (decisions.md AD-4): staleTime 0, retry 0, no focus/reconnect refetch
export type { paths, components } from './schema.gen';
```

## `apiPath()` behaviour

| Input | Result |
|---|---|
| `apiPath('/sessions/:id', { id: '3f2a…-uuid' })` | `/sessions/3f2a…-uuid` |
| `apiPath('/sessions/:id', { id: '../../users' })` | throws `InvalidPathParamError` (not a UUID) |
| `apiPath('/reports/session/:sid/audience/:aud', { sid, aud: 'admin' }, { aud: { oneOf: AUDIENCES } })` | encoded path |
| `apiPath('/item-banks/:name', { name: 'Bank A/B' }, { name: 'slug' })` | `/item-banks/Bank%20A%2FB` |
| A missing param | throws (in development and production) |

The default kind is `'uuid'` for params named `id` or ending in `Id`/`_id`, and `'slug'`
(encode only) otherwise.

## Rules for features

1. Only `features/<name>/api.ts` imports `client`/`publicClient`. Every URL is built with
   `apiPath()`.
2. Request and response types come from `components['schemas'][…]`. Hand-written types are
   allowed only in `shared/api/schema.overrides.ts`, each with `TODO(backend)`.
3. **Reads** are exposed as `useXQuery` in `hooks.ts`, and pass `signal` to axios.
   **Writes** are exposed as `useXMutation`. New code calls them only from event handlers, never
   from effects or query functions. The one existing exception (ReportViewer generate-on-404) is
   kept unchanged until the logic backlog.
4. **Fan-out** (one request per item) uses `mapWithConcurrency(items, 4, fn)`, or a batch
   endpoint when the backend offers one.
5. **Errors** reach the UI only through `errorDetail`/`translateError`, exactly as today. The existing lint rule
   on `response.data.detail` stays.

## Behaviour under the no-logic-change rule (constitution Principle VIII)

**Valid use behaves exactly as today.** The only differences are for invalid input, or are
invisible to users:

| Change | Before | After | Visible to users? | Step | Audit ref |
|---|---|---|---|---|---|
| Malformed or malicious ID in a URL | Request built anyway (may hit another endpoint) | Existing NotFound page; no request | Only for crafted or broken links | 004 | S-1 |
| Leaving a page mid-load | Request continues; `setState` after unmount | Request aborted | No | 009 | P-14 |
| Two identical requests in flight at once | Two requests | One request (in-flight de-duplication) | No | 009 | P-6 |

**Kept as is** (the logic backlog in `specs/ROADMAP.md` will change them later):
- ReportViewer's generate-on-404. In step 004 its path is built with `apiPath()`, so it can no
  longer be redirected.
- Fetch-on-every-mount freshness. A non-zero `staleTime` needs product OK.
