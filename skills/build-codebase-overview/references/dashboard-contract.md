# Project Overview Dashboard Contract

## JSON Shape

Write `project-overview.json` as a compact module overview:

```json
{
  "schema_version": "1.0",
  "generated_at": "ISO-8601",
  "repository": {"root": ".", "branch": null, "commit": null, "dirty": true},
  "overview": {
    "purpose": {"text": "string", "confidence": "confirmed|inferred|unknown", "sources": []},
    "stack": [],
    "runtime_surfaces": []
  },
  "modules": [
    {
      "name": "string",
      "purpose": "string",
      "entrypoints": [],
      "depends_on": [],
      "contracts_or_storage": [],
      "confidence": "confirmed|inferred|unknown",
      "sources": []
    }
  ],
  "documentation_drift": {"stale_claims": [], "unsupported_claims": [], "missing_docs": []},
  "risks": [],
  "sources": []
}
```

## Source Anchor

```json
{"path": "relative/path", "line_start": 1, "line_end": 10, "kind": "code|config|doc|manifest|test|schema"}
```

Every module and non-trivial claim needs at least one source anchor or `confidence: "unknown"`.

## HTML Sections

Generate one offline HTML file:

1. Header: repo, branch, commit, dirty state, timestamp.
2. Overview: purpose, stack, runtime surfaces.
3. Main Modules: purpose, entrypoints, dependencies, contracts/storage.
4. Documentation Drift: stale, unsupported, missing high-level docs.
5. Risks: only high-signal architectural or documentation risks.
6. Sources and embedded JSON export.

## Validation

- JSON parses.
- HTML opens offline.
- Source paths exist.
- Unsupported doc claims are not presented as confirmed facts.
