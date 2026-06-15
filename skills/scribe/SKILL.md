---
name: scribe
description: Maintain structured project documentation in a SQLite knowledge base. Use when needs to record, update, inspect, or audit application features, business behaviors, edge cases, and test coverage; when documentation must stay synchronized with implementation; or when another skill needs agent-readable feature and test context from the local docs database.
---

# Scribe

## Overview

Use this skill to treat project documentation as a durable, queryable source of truth rather than chat history. Prefer structured SQLite records for features, behaviors, edge cases, and tests whenever the information can be expressed as data.

## Workflow

1. Locate the documentation database through the project CLI, environment, or repository convention. Do not hardcode paths; use the lookup order in [db-contract.md](references/db-contract.md).
2. Read the relevant current records before editing. Use [query-catalog.md](references/query-catalog.md) for compact, agent-friendly SQL.
3. Update documentation in the same unit of work as code or tests. Each feature change should update feature metadata, behavior requirements, edge cases, and coverage links when applicable.
4. Preserve traceability. Store source file paths, test identifiers, migration names, issue IDs, or PR IDs in structured `source_refs` JSON rather than prose-only notes.
5. Keep records concise and factual. The database should answer what exists, why it matters, what can go wrong, and what verifies it.
6. After writing tests, insert or update `tests` and `coverage_map` rows so test coverage can be queried from documentation.

## Data Rules

- A `feature` is a user-visible or operational capability with a stable key, name, description, and introduction date.
- A `behavior` is an expected business rule or acceptance criterion inside a feature.
- An `edge_case` is a known boundary, failure mode, abuse path, integration gap, or unusual state for a feature.
- A `test` is a durable automated check. Manual verification belongs in `source_refs` or external docs, not `tests`.
- A `coverage_map` row is required when a test claims to cover a feature, behavior, or edge case.
- Prefer stable slugs such as `billing-invoice-export` over generated IDs in prompts and SQL filters.

## Resources

- Read [db-contract.md](references/db-contract.md) when creating or migrating the SQLite database, implementing the npm CLI, or deciding how records should be shaped.
- Read [query-catalog.md](references/query-catalog.md) when inspecting coverage, pulling a feature dossier, finding stale docs, or producing context for another skill.

## Output

When asked for documentation status, return a concise summary first, then list missing or stale records. When asked to write documentation, update the database and report the changed feature keys, edge cases, and coverage links.
