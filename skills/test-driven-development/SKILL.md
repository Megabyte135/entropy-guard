---
name: test-driven-development
description: Use when implementing any feature or bugfix, before writing implementation code.
---

# Test-Driven Development (TDD)

## Overview

Write the test first. Watch it fail. Write minimal code to pass.

Core principle: If you did not watch the test fail, you do not know if it tests the right thing.

Violating the letter of the rules is violating the spirit of the rules.

## When to Use

Always:

- New features
- Bug fixes
- Refactoring
- Behavior changes

Exceptions require explicit permission from the human partner:

- Throwaway prototypes
- Generated code
- Configuration files

Thinking "skip TDD just this once"? Stop. That is rationalization.

## The Iron Law

NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST.

Write code before the test? Delete it. Start over.

No exceptions:

- Do not keep it as "reference"
- Do not "adapt" it while writing tests
- Do not look at it
- Delete means delete

Implement fresh from tests. Period.

## Red-Green-Refactor

```dot
digraph tdd_cycle {
    rankdir=LR;
    red [label="RED\nWrite failing test", shape=box, style=filled, fillcolor="#ffcccc"];
    verify_red [label="Verify fails\ncorrectly", shape=diamond];
    green [label="GREEN\nMinimal code", shape=box, style=filled, fillcolor="#ccffcc"];
    verify_green [label="Verify passes\nAll green", shape=diamond];
    refactor [label="REFACTOR\nClean up", shape=box, style=filled, fillcolor="#ccccff"];
    next [label="Next", shape=ellipse];

    red -> verify_red;
    verify_red -> green [label="yes"];
    verify_red -> red [label="wrong\nfailure"];
    green -> verify_green;
    verify_green -> refactor [label="yes"];
    verify_green -> green [label="no"];
    refactor -> verify_green [label="stay\ngreen"];
    verify_green -> next;
    next -> red;
}
```

## RED - Write Failing Test

Write one minimal test showing what should happen.

Good:

```typescript
test('retries failed operations 3 times', async () => {
  let attempts = 0;
  const operation = async () => {
    attempts++;
    if (attempts < 3) throw new Error('fail');
    return 'success';
  };

  const result = await retryOperation(operation);

  expect(result).toBe('success');
  expect(attempts).toBe(3);
});
```

Clear name, tests real behavior, one thing.

Bad:

```typescript
test('retry works', async () => {
  const mock = jest.fn()
    .mockRejectedValueOnce(new Error())
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce('success');

  await retryOperation(mock);

  expect(mock).toHaveBeenCalledTimes(3);
});
```

Vague name, tests the mock more than the code.

Requirements:

- One behavior
- Clear name
- Real code, with mocks only when unavoidable

## Verify RED - Watch It Fail

MANDATORY. Never skip.

```bash
npm test path/to/test.test.ts
```

Confirm:

- Test fails, not errors
- Failure message is expected
- Failure is caused by missing feature or bug, not typos

Test passes? You are testing existing behavior. Fix the test.

Test errors? Fix the error and re-run until it fails correctly.

## GREEN - Minimal Code

Write the simplest code to pass the test.

Good:

```typescript
async function retryOperation<T>(fn: () => Promise<T>): Promise<T> {
  for (let i = 0; i < 3; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === 2) throw error;
    }
  }

  throw new Error('unreachable');
}
```

Just enough to pass.

Bad:

```typescript
async function retryOperation<T>(
  fn: () => Promise<T>,
  options?: {
    maxRetries?: number;
    backoff?: 'linear' | 'exponential';
    onRetry?: (attempt: number) => void;
  },
): Promise<T> {
  // YAGNI
}
```

Over-engineered.

Do not add features, refactor other code, or "improve" beyond the test.

## Verify GREEN - Watch It Pass

MANDATORY.

```bash
npm test path/to/test.test.ts
```

Confirm:

- Test passes
- Other tests still pass
- Output is pristine: no errors or warnings

Test fails? Fix code, not test.

Other tests fail? Fix now.

## REFACTOR - Clean Up

After green only:

- Remove duplication
- Improve names
- Extract helpers

Keep tests green. Do not add behavior.

## Repeat

Write the next failing test for the next feature.

## Good Tests

| Quality | Good | Bad |
| --- | --- | --- |
| Minimal | One thing. "and" in name? Split it. | `test('validates email and domain and whitespace')` |
| Clear | Name describes behavior. | `test('test1')` |
| Shows intent | Demonstrates desired API. | Obscures what code should do. |

## Why Order Matters

"I will write tests after to verify it works."

Tests written after code pass immediately. Passing immediately proves nothing:

- Might test the wrong thing
- Might test implementation, not behavior
- Might miss edge cases you forgot
- You never saw it catch the bug

Test-first forces you to see the test fail, proving it actually tests something.

"I already manually tested all the edge cases."

Manual testing is ad hoc:

- No record of what you tested
- Cannot re-run when code changes
- Easy to forget cases under pressure
- "It worked when I tried it" is not comprehensive

Automated tests are systematic. They run the same way every time.

"Deleting X hours of work is wasteful."

Sunk cost fallacy. The time is already gone. Your choice now:

- Delete and rewrite with TDD: more time, high confidence
- Keep it and add tests after: less time now, low confidence, likely bugs

The waste is keeping code you cannot trust. Working code without real tests is technical debt.

"TDD is dogmatic, being pragmatic means adapting."

TDD is pragmatic:

- Finds bugs before commit
- Prevents regressions
- Documents behavior
- Enables refactoring

"Pragmatic" shortcuts lead to debugging in production, which is slower.

"Tests after achieve the same goals. It is spirit, not ritual."

No. Tests-after answer "What does this do?" Tests-first answer "What should this do?"

Tests-after are biased by the implementation. They test what was built, not what was required. They verify remembered edge cases, not discovered ones.

Tests-first forces edge-case discovery before implementation. Tests-after verifies you remembered everything, and you did not.

Thirty minutes of tests after is not TDD. You get coverage and lose proof that tests work.

## Common Rationalizations

| Excuse | Reality |
| --- | --- |
| "Too simple to test" | Simple code breaks. Test takes 30 seconds. |
| "I will test after" | Tests passing immediately prove nothing. |
| "Tests after achieve same goals" | Tests-after asks "what does this do?" Tests-first asks "what should this do?" |
| "Already manually tested" | Ad hoc is not systematic. No record, cannot re-run. |
| "Deleting X hours is wasteful" | Sunk cost fallacy. Keeping unverified code is technical debt. |
| "Keep as reference, write tests first" | You will adapt it. That is testing after. Delete means delete. |
| "Need to explore first" | Fine. Throw away exploration, start with TDD. |
| "Test hard means design unclear" | Listen to the test. Hard to test means hard to use. |
| "TDD will slow me down" | TDD is faster than debugging. Pragmatic means test-first. |
| "Manual test faster" | Manual does not prove edge cases. You will re-test every change. |
| "Existing code has no tests" | Improve it. Add tests for existing code. |

## Red Flags - STOP and Start Over

- Code before test
- Test after implementation
- Test passes immediately
- Cannot explain why test failed
- Tests added "later"
- Rationalizing "just this once"
- "I already manually tested it"
- "Tests after achieve the same purpose"
- "It is about spirit, not ritual"
- "Keep as reference" or "adapt existing code"
- "Already spent X hours, deleting is wasteful"
- "TDD is dogmatic, I am being pragmatic"
- "This is different because..."

All of these mean: delete code. Start over with TDD.

## Example: Bug Fix

Bug: Empty email accepted.

RED:

```typescript
test('rejects empty email', async () => {
  const result = await submitForm({ email: '' });

  expect(result.error).toBe('Email required');
});
```

Verify RED:

```text
FAIL: expected 'Email required', got undefined
```

GREEN:

```typescript
function submitForm(data: FormData) {
  if (!data.email?.trim()) {
    return { error: 'Email required' };
  }

  // ...
}
```

Verify GREEN:

```text
PASS
```

REFACTOR: extract validation for multiple fields if needed.

## Verification Checklist

Before marking work complete:

- Every new function or method has a test
- Watched each test fail before implementing
- Each test failed for the expected reason: feature missing or bug reproduced, not typo
- Wrote minimal code to pass each test
- All tests pass
- Output is pristine: no errors or warnings
- Tests use real code, with mocks only when unavoidable
- Edge cases and errors are covered

Cannot check all boxes? You skipped TDD. Start over.

## When Stuck

| Problem | Solution |
| --- | --- |
| Do not know how to test | Write the wished-for API. Write the assertion first. Ask the human partner. |
| Test too complicated | Design too complicated. Simplify interface. |
| Must mock everything | Code too coupled. Use dependency injection. |
| Test setup huge | Extract helpers. Still complex? Simplify design. |

## Debugging Integration

Bug found? Write a failing test reproducing it. Follow the TDD cycle. The test proves the fix and prevents regression.

Never fix bugs without a test.

## Testing Anti-Patterns

When adding mocks or test utilities, read [testing-anti-patterns.md](references/testing-anti-patterns.md) to avoid common pitfalls:

- Testing mock behavior instead of real behavior
- Adding test-only methods to production classes
- Mocking without understanding dependencies

## Final Rule

Production code means a test exists and failed first.

Otherwise, it is not TDD.

No exceptions without the human partner's permission.
