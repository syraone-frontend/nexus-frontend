# Nexus Knowledge Base — Index

> Entry point for all Nexus frontend analysis. Read this file first in every new analysis session.

**Last updated:** 2026-11-18
**Repository branch at last update:** `dev` (HEAD `e8614fe`)

## How to use this knowledge base

1. Read this index to see which phases are done and what remains open.
2. Open only the topic files relevant to the current task.
3. Check each finding against the current source code before relying on it. The source code is the source of truth; these files are a verified cache of it.
4. After you finish a phase, update the topic file, then update the tables below.

## Status labels

| Label | Meaning |
|---|---|
| VERIFIED | Confirmed directly from source code. |
| PARTIALLY VERIFIED | Some implementation details are confirmed; others are not. |
| UNVERIFIED | Not confirmed yet. |
| OUTDATED | Conflicts with the current source code. Needs re-investigation. |

## Phase tracker

| # | File | Topic | Status | Last verified | Phase completed |
|---|---|---|---|---|---|
| 00 | [00-project-overview.md](00-project-overview.md) | Project overview | UNVERIFIED | — | No |
| 01 | [01-tech-stack.md](01-tech-stack.md) | Tech stack | UNVERIFIED | — | No |
| 02 | [02-folder-structure.md](02-folder-structure.md) | Folder structure | UNVERIFIED | — | No |
| 03 | [03-application-architecture.md](03-application-architecture.md) | Application architecture | UNVERIFIED | — | No |
| 04 | [04-routing-and-layouts.md](04-routing-and-layouts.md) | Routing and layouts | UNVERIFIED | — | No |
| 05 | [05-authentication-and-permissions.md](05-authentication-and-permissions.md) | Authentication and permissions | UNVERIFIED | — | No |
| 06 | [06-features-inventory.md](06-features-inventory.md) | Features inventory | UNVERIFIED | — | No |
| 07 | [07-feature-deep-dives.md](07-feature-deep-dives.md) | Feature deep dives | UNVERIFIED | — | No |
| 08 | [08-api-integration.md](08-api-integration.md) | API integration | UNVERIFIED | — | No |
| 09 | [09-state-management.md](09-state-management.md) | State management | UNVERIFIED | — | No |
| 10 | [10-ui-and-design-system.md](10-ui-and-design-system.md) | UI and design system | UNVERIFIED | — | No |
| 11 | [11-i18n-and-rtl.md](11-i18n-and-rtl.md) | i18n and RTL | UNVERIFIED | — | No |
| 12 | [12-testing-strategy.md](12-testing-strategy.md) | Testing strategy | UNVERIFIED | — | No |
| 13 | [13-performance-audit.md](13-performance-audit.md) | Performance audit | UNVERIFIED | — | No |
| 14 | [14-code-quality.md](14-code-quality.md) | Code quality | UNVERIFIED | — | No |
| 15 | [15-learning-roadmap.md](15-learning-roadmap.md) | Learning roadmap | UNVERIFIED | — | No |

## Completed phases log

| Date | Phase | Files updated | Summary |
|---|---|---|---|
| 2026-11-18 | Task 0 — Knowledge base setup | All files in this folder, root `CLAUDE.md` | Created the documentation structure. No application analysis was done yet. |

## Source files inspected (cumulative)

_None yet._ Task 0 listed only the repository root and `docs/` to check for existing files. It did not read any application source.

<!-- Format: - `path` — phase(s) that inspected it — date -->

## Pre-existing documentation (not yet reviewed)

These files existed before the knowledge base was created. They have not been read or checked against the source code. Review them during the relevant phase, and do not treat them as verified until then.

- `README.md` — likely relevant to phases 00, 01 and 12.
- `docs/backend/blueprint-assessor-approval.md` — likely relevant to phases 07 and 08.
- `docs/superpowers/plans/2026-10-26-nexus-audit-remediation-plan.md` — likely relevant to phases 13 and 14.

## Open questions (cross-cutting)

- [ ] Which features should be prioritized for the deep dives in phase 07?
- [ ] Is the backend repository available for checking API contracts, or is analysis limited to the frontend?

Topic-specific questions live in the "Unresolved questions" section of each topic file.
