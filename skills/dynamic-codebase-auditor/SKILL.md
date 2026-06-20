---
name: dynamic-codebase-auditor
description: Dynamic review of uncommitted changes or a user-specified diff/scope against code-writing and architecture rules. Use when Codex is asked to audit current changes, review a patch, inspect modified files, check refactor quality, find regressions introduced by a change, or evaluate whether code follows $code-writing standards.
---

# Dynamic Codebase Auditor

Audit the requested change set, not the whole repository. Default scope is all uncommitted work: staged, unstaged, and untracked files.

## Required Rules

1. Load `$code-writing` if available. If not, read `../code-writing/SKILL.md`.
2. For architectural findings, read [CODEBASE-DESIGN.md](references/CODEBASE-DESIGN.md).
3. For dependency or test-seam findings, read [DEEPENING.md](references/DEEPENING.md).

Use `static-codebase-auditor` instead when the user wants scanner output, Sonar, ZAP, or `quality_check`.

## Workflow

1. Determine scope:
   - Use the user's explicit files, branch range, commit range, or patch if provided.
   - Otherwise inspect uncommitted changes with `git status --short`, `git diff`, and `git diff --cached`.
   - Include untracked files that are part of the change.
2. Read only files needed to understand the change and its nearby contracts.
3. Evaluate behavior, maintainability, and risk against `$code-writing`.
4. Prefer deletion and simplification. A finding is stronger when the change adds code that could be removed, reused, or folded into an existing module.
5. Check architecture only where the change affects module boundaries, interfaces, dependencies, data flow, or tests.
6. Do not fix code during an audit unless the user explicitly asks for fixes.

## Review Focus

- Added code that should have been deletion, reuse, configuration, or a smaller edit.
- New utilities that duplicate existing functions, business rules, concepts, or patterns.
- Boolean flags, excessive parameters, output mutation, or speculative abstraction.
- Leaked storage, transport, framework, vendor, or file-format details.
- Magic strings, scattered statuses, duplicated permissions, or uncodified domain concepts.
- Deep nesting, nested ternaries, unclear control flow, or buried happy paths.
- Redundant state, no-op updates, broad data access, missing limits, or avoidable reads.
- Swallowed errors, untyped failures, missing log context, or lost error causes.
- Check-then-act races, async gaps between check and use, or missing transactions/locks.
- Shallow modules, pass-through wrappers, unnecessary seams, or tests that reach past the interface.

## Output

Lead with findings, ordered by severity.

Each finding must include:

- Severity: `critical`, `high`, `medium`, or `low`.
- File and line when available.
- The concrete rule violated.
- Why it matters for this change.
- A concise fix direction, favoring less code.

If no findings, say so and name any residual risk or missing verification.

Do not include a long summary before findings.
