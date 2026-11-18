# CLAUDE.md — Nexus Frontend

Permanent working instructions for Claude sessions in this repository.

## Knowledge base

The project knowledge base lives in `docs/nexus-knowledge-base/`.

1. Always read `docs/nexus-knowledge-base/INDEX.md` before starting a new analysis task.
2. Read the relevant topic files in `docs/nexus-knowledge-base/` before answering questions about Nexus.

## Sources of truth

3. Treat the repository source code as the primary source of truth.
4. Treat the documentation as a verified knowledge base, not as unquestionable truth.
5. If the source code has changed or contradicts the documentation, investigate. Then update the documentation and mark stale findings `OUTDATED` until they are corrected.

## Accuracy

6. Never invent file paths, components, features, API endpoints, or implementation details.
7. Keep verified facts, assumptions, and unresolved questions clearly separate.
8. Always cite exact repository file paths (with line numbers where useful) when explaining an implementation.

## Change boundaries

9. Never modify application source code during analysis tasks.
10. Only modify documentation files, unless the user explicitly authorizes application code changes.

## Documentation format

Every topic file in `docs/nexus-knowledge-base/` contains these sections: Purpose, Last verified date, Source files inspected, Verified findings, Important code references, Dependencies and relationships, Unresolved questions, and Verification status.

Status labels:

- `VERIFIED`: confirmed directly from source code.
- `PARTIALLY VERIFIED`: some implementation details are confirmed.
- `UNVERIFIED`: not confirmed yet.
- `OUTDATED`: the documentation conflicts with the current source code.

## After each completed analysis phase

1. Save the findings in the relevant topic file.
2. Update `INDEX.md`: phase status, the completed-phases log, the cumulative list of inspected files, and the open questions.
3. Update this `CLAUDE.md` only if the permanent working instructions need to change. Never copy documentation content into it.

## Security

Never copy secret values from `.env*` files into the documentation. Record variable names only.
