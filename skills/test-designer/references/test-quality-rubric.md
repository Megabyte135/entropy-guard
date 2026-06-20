# Test Quality Rubric

## Principles

- Test behavior, not implementation shape.
- Prefer one clear reason for each test to exist.
- Make assertions about observable outcomes: return values, state changes, persisted records, emitted events, responses, files, logs when logs are the contract, or security posture.
- Use realistic domain examples with minimal data.
- Keep fixtures explicit enough to understand the requirement.
- Avoid sleeps, ordering assumptions, real network calls, shared mutable globals, and hidden dependency on local machine state.
- Do not mock the unit under test. Mock only boundaries that are slow, nondeterministic, external, unsafe, or irrelevant to the behavior.
- A test that cannot fail for the behavior it names is worse than no test.

## Requirement Mapping

Before writing a test, identify one of:

- documented behavior requirement;
- documented edge case;
- production bug or regression;
- security or quality finding;
- contract that another component depends on;
- migration or data integrity invariant.

If none exists, update documentation first or state the missing requirement.

## Naming

Use names that describe business behavior:

```text
rejects expired invite token
stores audit event when password is reset
returns validation error for duplicate project slug
keeps invoice totals stable across currency rounding
```

Avoid names that only mirror implementation:

```text
test service method
test branch two
test handle function
```

## Structure

Use a clear arrange, act, assert shape even if the language or framework has its own style. Keep setup close to the behavior unless a shared fixture represents a stable business concept.

Good assertions are specific:

- exact status code and error code;
- exact persisted fields that matter;
- exact emitted event type and payload fields that matter;
- exact permission decision;
- exact invariant after operation.

Weak assertions usually indicate a weak test:

- only checks not-null;
- only checks that no exception happened;
- snapshots huge output without explaining contract;
- asserts internal method calls instead of result;
- verifies mocks more than behavior.

## Coverage Strategy

Do not chase line coverage blindly. Use coverage to find untested risk, then decide whether the missing behavior matters.

Prioritize:

1. money, auth, permissions, data loss, privacy, and irreversible actions;
2. core user journeys;
3. domain rules and invariants;
4. regressions and documented edge cases;
5. contracts and migrations;
6. simple glue code only when it has meaningful branching or integration risk.

## Edge Cases

Add edge-case tests when the case is documented, likely, expensive, security-sensitive, or previously broken. Do not generate exhaustive boundary cases for code that has no meaningful business risk.

Useful edge-case categories:

- empty, missing, duplicated, expired, malformed, or oversized input;
- time zones, clocks, expiration, retries, idempotency;
- authorization boundaries and tenant isolation;
- partial failure and transaction rollback;
- concurrency and reordering;
- precision, rounding, limits, and overflow;
- unavailable dependencies and timeout behavior.

## Test Levels

Choose the lowest level that preserves confidence:

- Use unit tests for deterministic domain logic.
- Use integration tests for persistence, framework configuration, transactions, and adapters.
- Use contract tests when another service, CLI, event consumer, or schema depends on the behavior.
- Use E2E tests only for workflows whose risk comes from cross-boundary integration.

Avoid duplicating the same assertion at every level. If a lower-level test proves the rule and one higher-level smoke test proves wiring, that is usually enough.

## Flake Prevention

- Control time with a clock abstraction or deterministic fixture.
- Avoid random data unless seeded and reported.
- Isolate database state per test or per suite.
- Avoid tests that depend on execution order.
- Prefer local fakes over real external services.
- Fail fast with useful error messages.

## Documentation Writer Sync Checklist

After writing tests:

1. Ensure the feature exists in `features`.
2. Ensure behavior or edge case rows exist for what the test proves.
3. Upsert the test with stable `test_key`, path, identifier, kind, and assertion summary.
4. Add or update `coverage_map`.
5. Re-run the Documentation Writer coverage query for the feature.
