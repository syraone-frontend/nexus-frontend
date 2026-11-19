# Architecture: Modernization Program

This is the target architecture and the shared contracts for every step of
[`specs/ROADMAP.md`](../../specs/ROADMAP.md). Each step's spec links here instead of repeating
these documents.

| Document | What it defines | Used by steps |
|---|---|---|
| [decisions.md](./decisions.md) | Program-wide decisions AD-1…AD-10, with the alternatives considered | all |
| [module-map.md](./module-map.md) | Target layout, current → target file map, migration order, per-module PR recipe | 003, 004, 006–012 |
| [module-boundaries.md](./module-boundaries.md) | Layer and import rules, feature public surface, lint rollout | 001, 006–008, 012 |
| [domain-vocabulary.md](./domain-vocabulary.md) | The `@/domain` API, its guarantees and its tests | 003 |
| [api-access.md](./api-access.md) | The `@/shared/api` API, `apiPath()` behaviour, rules for feature `api.ts` | 004, 009 |
| [data-model.md](./data-model.md) | Vocabulary values as they are today, module manifest, migration states | 003, 006–009 |

Governing rules are in [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md).
Principle VIII (logic-preserving modernization) applies to every step.
