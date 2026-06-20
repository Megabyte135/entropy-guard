# Testing Anti-Patterns

Read this when a TDD change requires mocks, fakes, fixtures, or test utilities.

## Mock Behavior Instead of Real Behavior

Avoid tests that only prove a mock was called. Prefer observable outcomes: returned values, persisted state, emitted events, public errors, API responses, files, or security decisions.

Use a mock only for a boundary that is slow, nondeterministic, external, unsafe, or irrelevant to the behavior under test.

## Test-Only Production Methods

Do not add production methods, flags, branches, exports, or visibility changes only to make tests pass. If the behavior is hard to test, redesign the public interface or inject a boundary dependency.

## Mocking Without Understanding Dependencies

Before mocking a dependency, know what contract it represents and what failures matter. A mock that guesses behavior can make the test pass while production remains broken.

Prefer local fakes for stable external contracts and focused mocks for rare error paths.
