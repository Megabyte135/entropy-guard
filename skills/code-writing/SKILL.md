---
name: code-writing
description: Production code writing standards. Use when writing, refactoring, reviewing, or modifying application code.
---

# Code Writing

## Core Rules

- Write as little code as possible. Solve with deletion, simplification, reuse, or configuration before adding new logic.
- Treat net-negative code as the ideal commit shape: the best change leaves less code than before while preserving required behavior.
- Write production code only. Do not leave critical stubs, placeholders, TODO-driven behavior, or "temporary" branches.
- Do not preserve backward compatibility unless the user explicitly requires it. Remove obsolete paths after a rewrite.
- Search the codebase before adding utilities, patterns, modules, or domain concepts. Reuse established local APIs first.
- Prefer proven libraries and services for solved infrastructure problems. Custom code is justified for domain logic, strict performance, security control, or when existing solutions do not fit after evaluation.
- Respect existing architecture. Keep responsibilities inside their current layer and module boundary.
- Prefer vertical slices when adding features: keep feature-specific behavior, tests, adapters, and persistence changes close to the feature.
- Do not add pass-through wrappers. A wrapper must enforce a boundary, normalize data, add policy, or remove duplication.
- Avoid hardcoded business values. Put shared constants, config, or domain rules in one authoritative place.
- Delete dead functions and unused branches. Version control preserves history if needed.

## Function Design

- Keep positional parameters to 3 or fewer. Use a named parameter object for larger inputs.
- Do not mutate input arguments as output. Return the new value or use an explicit state-changing method.
- Keep functions focused on one responsibility. If a name needs "and", split the function.
- Keep business calculations pure when possible. Put I/O, logging, database calls, HTTP calls, and mutation in an outer orchestration layer.
- Avoid speculative extension points. Add abstraction only when it removes current complexity, duplication, or boundary leakage.
- New code must earn its maintenance cost immediately.

## Abstraction Boundaries

- Convert external responses into domain types at the boundary.
- Keep controllers and handlers thin. They validate transport input, call application services, and translate responses.
- Keep business rules out of UI components, controllers, repositories, migrations, and infrastructure adapters.
- Keep repositories focused on data access. They should not own domain decisions.
- Use named domain concepts instead of scattered inline conditions.

## Reuse And DRY

- Extract on the third occurrence. Extract earlier when duplicate logic is security-sensitive, domain-critical, or likely to drift.
- Search by names and by behavior. Similar code may use different names while encoding the same rule.
- Prefer one authoritative predicate, policy, formatter, parser, adapter, or calculation for each domain concept.

```text
Bad:
  getOrderDiscount(order.total)
  getInvoiceDiscount(invoice.amount)

Good:
  discountRate = pricingPolicy.discountRate(amount)
```

## Types And Values

- Replace magic strings with enums, constants, tagged values, or domain types.
- Centralize event names, action names, statuses, roles, permissions, and external codes.
- Validate case, normalization, and parsing at boundaries.
- Model mutually exclusive states as explicit variants, not combinations of nullable fields or enable/disable flags.

## Control Flow

- Use guard clauses and early returns for invalid inputs, missing data, and edge cases.
- Avoid nested ternaries. Use lookup tables, pattern matching, or named helper functions.

## Errors And Concurrency

- Never silently swallow exceptions. Log unexpected or infrastructure errors with operation name and relevant IDs before rethrowing or returning a failure result.
- Preserve error cause/context when wrapping errors.

## Comments

- Do not add comments.
