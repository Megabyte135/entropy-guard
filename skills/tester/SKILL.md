---
name: tester
description: Design and write language-agnostic tests that are aligned with documented business requirements. Use when Codex needs to add, review, or refactor tests; map tests to Scribe feature documentation, behaviors, and edge cases; prevent tests-for-coverage-only; or decide the right test level for a feature, regression, contract, security, or edge case.
---

# Tester

## Overview

Use this skill to create tests that prove real product behavior. Tests should be synchronized with documentation and should cover user-visible requirements, important invariants, and known edge cases.

## Workflow

1. Read relevant requirements before writing tests. If the Scribe database exists, use `$scribe` or its query catalog to load the feature profile, behaviors, edge cases, and current coverage.
2. Identify the behavior under test in business terms: trigger, preconditions, action, expected observable result, and failure mode.
3. Choose the lowest test level that proves the behavior without hiding meaningful integration risk.
4. Write focused tests with stable inputs, clear assertions, and no dependency on unrelated implementation details.
5. Cover edge cases when they represent real risk, a documented invariant, a regression, or user-facing behavior.
6. Avoid tests whose only purpose is increasing a coverage number.
7. After adding or changing tests, update documentation coverage through Scribe: create or update the `tests` row and link it through `coverage_map`.
8. Run the narrowest relevant test command first, then broaden only when the change affects shared behavior.

## Test Selection

- Unit tests: pure rules, transformations, validation, state transitions, and branchy domain logic.
- Integration tests: persistence, framework wiring, dependency boundaries, transactions, queues, file IO, and service adapters.
- Contract tests: API schemas, event payloads, CLI contracts, DB migration contracts, and external service expectations.
- End-to-end tests: critical user journeys that cannot be proven reliably at a lower level.
- Security tests: authorization, authentication, input handling, sensitive data exposure, and scanner regressions.
- Migration tests: schema changes, data migrations, rollback assumptions, and compatibility within the supported release boundary.

## Quality Bar

Read [test-quality-rubric.md](references/test-quality-rubric.md) for the detailed rubric. A good test has a reason to exist, maps to a documented behavior or risk, fails for the right reason, and can be trusted by a future maintainer.

## Documentation Sync

When tests are added or changed, capture:

- feature key;
- behavior key or edge case key when applicable;
- test key;
- test kind;
- test path and identifier;
- assertion summary;
- coverage type and confidence.

Prefer database traceability over comments embedded in tests. Do not add noisy traceability comments unless the local test framework already uses metadata annotations.

## Output

When reporting test work, summarize the behavior covered, test files changed, documentation coverage updated, and the verification command. If a requirement is unclear or undocumented, say what should be documented rather than writing speculative tests.
