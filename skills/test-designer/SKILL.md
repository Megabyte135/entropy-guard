---
name: test-designer
description: Design language-agnostic tests aligned with documented business requirements. Use when Codex needs to plan, add, review, or refactor tests; choose the right test level; map tests to Documentation Writer features, behaviors, and edge cases; avoid tests-for-coverage-only; or synchronize test coverage documentation after test changes.
---

# Test Designer

## Overview

Create tests that prove documented product behavior, not coverage theater.

## Workflow

1. Read the requirement first; use `$documentation-writer` when the docs DB exists.
2. Name the behavior in business terms: trigger, preconditions, action, observable result, failure mode.
3. Choose the lowest test level that preserves confidence.
4. Test stable behavior, not implementation details.
5. Cover only meaningful edge cases: documented risk, invariant, regression, security, or user impact.
6. Update Documentation Writer `tests` and `coverage_map` after test changes.
7. Run the narrowest useful test command first.
8. Use `skills/test-designer/scripts/sync_documentation_coverage.sh` for manifest or `@documentation-writer` annotation sync.

## Test Selection

- Unit: deterministic domain logic.
- Integration: persistence, framework wiring, adapters, transactions.
- Contract: APIs, events, CLI, schemas, migrations.
- E2E: critical journeys that lower levels cannot prove.
- Security: auth, authorization, input handling, sensitive data.

## Quality Bar

Load [test-quality-rubric.md](references/test-quality-rubric.md) only when designing a non-trivial test plan or reviewing test quality.

## Output

Report behavior covered, files changed, docs coverage updated, and verification command. Do not write speculative tests for unclear requirements.
