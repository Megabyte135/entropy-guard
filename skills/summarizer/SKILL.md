---
name: summarizer
description: Generate deterministic static project overviews and HTML dashboards. Use when Codex needs to analyze a repository, explain architecture, identify core data structures, describe application data flow and business logic, check documentation drift, or produce a user-friendly dashboard backed by source-linked JSON without modifying application code.
---

# Summarizer

## Overview

Use this skill to build a static, source-linked project overview. Code and configuration are primary evidence; documentation is secondary evidence and must be checked for drift.

## Workflow

1. Establish run context: repository root, workspace roots, current branch if available, current commit if available, dirty state, and output directory.
2. Build a file inventory. Exclude generated, vendor, build, cache, and dependency directories unless they contain the only available source of truth.
3. Detect stack and runtime surfaces from manifests, lockfiles, configs, imports, entrypoints, Docker, CI, migrations, and tests.
4. Extract architecture: modules, vertical slices, entrypoints, public handlers, jobs, CLIs, infrastructure boundaries, and dependency direction.
5. Extract data structures: database schemas, migrations, entities, DTOs, config schemas, persisted formats, enums, and state machines.
6. Extract data flow: ingress, validation, business operation, persistence, side effects, and egress for each major workflow.
7. Extract business logic: user-facing capabilities, domain rules, invariants, permissions, validation rules, error rules, and failure modes.
8. Check documentation drift by comparing claims in docs and skills against code/config evidence.
9. Produce canonical JSON using [dashboard-contract.md](references/dashboard-contract.md). Every non-trivial claim must include source anchors and confidence.
10. Produce a standalone HTML dashboard from [project-overview-template.html](assets/project-overview-template.html).
11. Validate the output: JSON parses, HTML opens without external dependencies, source anchors point to existing files, and unsupported claims are not presented as confirmed facts.

## Static Tooling

Read [static-analysis-toolbox.md](references/static-analysis-toolbox.md) before choosing tools. Prefer tools already installed in the environment and fall back to `rg`, `find`, and language manifests when richer tools are unavailable.

Do not run the application, migrations, dev servers, destructive commands, network calls, or full test suites for this skill unless the user explicitly asks. This skill is for static understanding and drift reporting.

## Output Files

Default output directory:

```text
reports/project_overview/latest/
  project-overview.json
  project-overview.html
```

Use another directory when the user specifies one. Keep output deterministic: stable key ordering where possible, stable sorting, relative POSIX paths, and no volatile values except `generated_at`.

## Claim Confidence

- `confirmed`: directly supported by code, config, schema, or tests.
- `inferred`: likely from static structure but not explicitly declared.
- `unknown`: not enough evidence.
- `stale`: documentation claim conflicts with current code/config.
- `unsupported`: documentation claim has no confirming source.

## Output Response

Return a concise overview first, then link to the generated HTML and JSON files. Include the main architectural risks and documentation drift items. Do not paste the entire dashboard JSON into chat unless asked.
