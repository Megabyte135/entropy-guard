# Project Overview Dashboard Contract

## Canonical JSON

Write `project-overview.json` with this shape:

```json
{
  "schema_version": "1.0",
  "generated_at": "ISO-8601",
  "repository": {
    "root": ".",
    "branch": "string | null",
    "commit": "string | null",
    "dirty": true
  },
  "inventory": {
    "languages": [],
    "manifests": [],
    "entrypoints": [],
    "configs": [],
    "docs": [],
    "tests": [],
    "generated_or_vendor": []
  },
  "overview": {
    "purpose": {"text": "string", "confidence": "confirmed|inferred|unknown", "sources": []},
    "primary_capabilities": [],
    "runtime_surfaces": []
  },
  "architecture": {
    "style": "vertical-slice|layered|modular|pipeline|unknown",
    "modules": [],
    "boundaries": [],
    "dependency_graph": {"nodes": [], "edges": []}
  },
  "data_structures": {
    "entities": [],
    "schemas": [],
    "dtos": [],
    "configs": [],
    "state_machines": []
  },
  "data_flow": {"flows": []},
  "business_logic": {
    "capabilities": [],
    "rules": [],
    "invariants": [],
    "failure_modes": []
  },
  "documentation_drift": {
    "confirmed_claims": [],
    "stale_claims": [],
    "unsupported_claims": [],
    "missing_docs": []
  },
  "quality_signals": {
    "test_presence": [],
    "complexity_hotspots": [],
    "coupling_hotspots": [],
    "risk_notes": []
  },
  "sources": []
}
```

## Source Anchor

Use this object anywhere a claim needs evidence:

```json
{"path": "relative/path", "line_start": 1, "line_end": 10, "kind": "code|config|doc|manifest|test|schema"}
```

Every item in `overview.primary_capabilities`, `architecture.modules`, `data_structures.*`, `data_flow.flows`, and `business_logic.*` should have `sources` and `confidence`.

## Dashboard Sections

Generate a standalone HTML page with these sections:

1. Header: repo name, branch, commit, dirty state, generated timestamp.
2. Overview: purpose, capabilities, runtime surfaces, stack.
3. Architecture: module map, boundaries, dependency graph.
4. Data Structures: entities, schemas, DTOs, configs, state machines.
5. Data Flow: ingress -> processing -> persistence -> egress for each flow.
6. Business Logic: capabilities, rules, invariants, failure modes.
7. Documentation Drift: confirmed, stale, unsupported, and missing docs.
8. Quality Signals: test presence, hotspots, coupling, risks.
9. Source Explorer: source anchors grouped by file.
10. Export: embedded canonical JSON for reproducibility.

## Validation

- JSON must parse.
- HTML must work offline without external runtime dependencies.
- Relative source paths must exist at generation time.
- Claims without sources must be marked `unknown` or moved into risk notes.
- Documentation claims without code/config support must not appear as confirmed overview facts.
