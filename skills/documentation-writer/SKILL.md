---
name: documentation-writer
description: Maintain structured project documentation in the EntropyGuard SQLite knowledge base. Use when Codex needs to write or update feature requirements, behaviors, edge cases, source references, and test coverage links; inspect documented product behavior before implementation or testing; audit documentation drift; or provide documented context to other skills.
---

# Documentation Writer

## Overview

Use SQLite as the compact source of truth for documented features, behaviors, edge cases, and tests.

## Workflow

1. Locate the DB through `ENTROPYGUARD_DOCS_DB`, `entropyguard docs path --json`, then `.entropyguard/docs.sqlite`; see [db-contract.md](references/db-contract.md) for migrations.
2. Prefer `entropyguard docs ...` commands over hand-written SQL; use [query-catalog.md](references/query-catalog.md) only for custom inspection.
3. Keep records factual and short: what exists, why it matters, what can go wrong, what verifies it.
4. Store traceability in `source_refs` JSON: files, tests, migrations, issues, PRs.
5. After test changes, update `tests` and `coverage_map`.

## Resources

- Load [db-contract.md](references/db-contract.md) only for schema, migration, or CLI work.
- Load [query-catalog.md](references/query-catalog.md) only for DB inspection.
- Use `skills/documentation-writer/scripts/coverage_gaps.sh`, `skills/documentation-writer/scripts/export_feature_profile.sh`, and `skills/test-designer/scripts/sync_documentation_coverage.sh` for repeatable agent workflows.

## Output

Report changed feature keys, edge cases, coverage links, and remaining gaps.
