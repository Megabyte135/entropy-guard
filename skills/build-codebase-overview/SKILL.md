---
name: build-codebase-overview
description: Build compact static codebase overviews and HTML dashboards. Use when Codex needs repository orientation, a source-linked module map, high-level architecture summary, documentation drift check, or user-friendly project overview artifact without modifying application code.
---

# Build Codebase Overview

## Overview

Build a compact, source-linked overview of the main modules. Do not spend context on detailed internals unless the user asks.

## Workflow

1. Capture repo root, commit/branch when available, dirty state, and output dir.
2. Inventory only source, manifests, configs, docs, tests, schemas, scripts, CI, and entrypoints; skip generated/vendor/build/cache/dependency dirs.
3. Identify stack, runtime surfaces, and 5-12 main modules or vertical slices.
4. For each module, record purpose, entrypoints, key dependencies, data stores/contracts if obvious, and source anchors.
5. Check docs for stale or unsupported high-level claims.
6. Prefer `skills/build-codebase-overview/scripts/generate_project_overview.sh` for JSON and HTML generation.

## Static Tooling

Use `rg --files`, `git ls-files`, manifests, and config files first. Load [static-analysis-toolbox.md](references/static-analysis-toolbox.md) only when richer static discovery is needed.

## Output Files

Default output directory:

```text
reports/project_overview/latest/
  project-overview.json
  project-overview.html
```

Keep output deterministic: stable sorting, relative paths, and source anchors. Mark claims as `confirmed`, `inferred`, `stale`, or `unsupported`.

## Output Response

Return the module overview, top risks/drift, and links to HTML/JSON. Do not paste the full JSON unless asked.
