# EntropyGuard Documentation Database Contract

## Purpose

Use a local SQLite database as the agent-readable source of truth for product documentation. The database should be distributed and managed by the npm CLI, while skills and agents operate through either the CLI or read-only SQL.

## Database Lookup

Use this lookup order:

1. `ENTROPYGUARD_DOCS_DB` when set.
2. `entropyguard docs path --json` when the npm CLI exists.
3. Repository-local `.entropyguard/docs.sqlite` as the default project database path.

The CLI should create parent directories, initialize schema migrations, and enable WAL mode. Agents should not invent alternate paths.

## CLI Contract

The npm package should expose these stable commands:

```bash
entropyguard docs init
entropyguard docs path --json
entropyguard docs query --name feature_profile --param feature_key=auth-login --json
entropyguard docs sql --readonly --json < query.sql
entropyguard docs upsert-feature --json feature.json
entropyguard docs upsert-test --json test.json
entropyguard docs link-coverage --json coverage.json
entropyguard docs doctor --json
entropyguard docs rebuild-fts --json
entropyguard docs coverage-gaps --json
entropyguard docs sync-tests --manifest documentation-tests.json --json
```

`query --name` should map to vetted SQL from `query-catalog.md`. `sql --readonly` should reject writes and PRAGMA changes except harmless read PRAGMAs.

## Schema Invariants

- Use UTC ISO-8601 timestamps in `created_at` and `updated_at`.
- Use `YYYY-MM-DD` for dates such as `introduced_on`.
- Store external references as JSON arrays in `source_refs`.
- Keep slugs stable; never derive behavior from display names.
- Use `ON DELETE CASCADE` only for rows owned by a parent feature. Tests are durable artifacts and should not be deleted when a feature is removed.
- Use `status` instead of deleting historical documentation.
- Enable `PRAGMA foreign_keys = ON`.

## DDL

```sql
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA application_id = 1396912706;
PRAGMA user_version = 1;

CREATE TABLE IF NOT EXISTS schema_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS features (
  id INTEGER PRIMARY KEY,
  feature_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  summary TEXT NOT NULL,
  description TEXT NOT NULL,
  introduced_on TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('planned', 'active', 'deprecated', 'removed')),
  owner TEXT,
  source_refs TEXT NOT NULL DEFAULT '[]'
    CHECK (json_valid(source_refs)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (feature_key GLOB '[a-z0-9]*' AND feature_key NOT GLOB '*[^a-z0-9-]*'),
  CHECK (introduced_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);

CREATE TABLE IF NOT EXISTS behaviors (
  id INTEGER PRIMARY KEY,
  feature_id INTEGER NOT NULL REFERENCES features(id) ON DELETE CASCADE,
  behavior_key TEXT NOT NULL,
  title TEXT NOT NULL,
  requirement TEXT NOT NULL,
  acceptance_criteria TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'should'
    CHECK (priority IN ('must', 'should', 'could')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('planned', 'active', 'deprecated', 'removed')),
  source_refs TEXT NOT NULL DEFAULT '[]'
    CHECK (json_valid(source_refs)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (feature_id, behavior_key)
);

CREATE TABLE IF NOT EXISTS edge_cases (
  id INTEGER PRIMARY KEY,
  feature_id INTEGER NOT NULL REFERENCES features(id) ON DELETE CASCADE,
  edge_key TEXT NOT NULL,
  title TEXT NOT NULL,
  scenario TEXT NOT NULL,
  expected_behavior TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium'
    CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('known', 'active', 'mitigated', 'accepted', 'removed')),
  source_refs TEXT NOT NULL DEFAULT '[]'
    CHECK (json_valid(source_refs)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (feature_id, edge_key)
);

CREATE TABLE IF NOT EXISTS tests (
  id INTEGER PRIMARY KEY,
  test_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL
    CHECK (kind IN ('unit', 'integration', 'contract', 'e2e', 'security', 'performance', 'migration')),
  framework TEXT,
  path TEXT NOT NULL,
  test_identifier TEXT NOT NULL,
  assertion_summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('planned', 'active', 'quarantined', 'deleted')),
  source_refs TEXT NOT NULL DEFAULT '[]'
    CHECK (json_valid(source_refs)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS coverage_map (
  id INTEGER PRIMARY KEY,
  feature_id INTEGER NOT NULL REFERENCES features(id) ON DELETE CASCADE,
  behavior_id INTEGER REFERENCES behaviors(id) ON DELETE CASCADE,
  edge_case_id INTEGER REFERENCES edge_cases(id) ON DELETE CASCADE,
  test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  coverage_type TEXT NOT NULL
    CHECK (coverage_type IN ('happy_path', 'business_rule', 'edge_case', 'regression', 'contract', 'security', 'performance')),
  confidence TEXT NOT NULL DEFAULT 'medium'
    CHECK (confidence IN ('low', 'medium', 'high')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (behavior_id IS NOT NULL OR edge_case_id IS NOT NULL OR coverage_type IN ('happy_path', 'contract', 'security', 'performance')),
  UNIQUE (feature_id, behavior_id, edge_case_id, test_id, coverage_type)
);

CREATE TABLE IF NOT EXISTS doc_events (
  id INTEGER PRIMARY KEY,
  event_type TEXT NOT NULL
    CHECK (event_type IN ('feature_added', 'feature_changed', 'edge_case_added', 'test_added', 'coverage_changed', 'status_changed', 'audit')),
  feature_id INTEGER REFERENCES features(id) ON DELETE SET NULL,
  details TEXT NOT NULL DEFAULT '{}'
    CHECK (json_valid(details)),
  source_ref TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_features_status ON features(status);
CREATE INDEX IF NOT EXISTS idx_behaviors_feature ON behaviors(feature_id, status);
CREATE INDEX IF NOT EXISTS idx_edge_cases_feature ON edge_cases(feature_id, severity, status);
CREATE INDEX IF NOT EXISTS idx_tests_path ON tests(path);
CREATE INDEX IF NOT EXISTS idx_coverage_feature ON coverage_map(feature_id, coverage_type);
CREATE INDEX IF NOT EXISTS idx_coverage_test ON coverage_map(test_id);

CREATE VIRTUAL TABLE IF NOT EXISTS docs_fts USING fts5(
  entity,
  entity_id UNINDEXED,
  title,
  body,
  tokenize = 'unicode61'
);
```

## Upsert Pattern

Prefer deterministic upserts and update `updated_at` explicitly:

```sql
INSERT INTO features (feature_key, name, summary, description, introduced_on, status, owner, source_refs)
VALUES ($feature_key, $name, $summary, $description, $introduced_on, $status, $owner, json($source_refs))
ON CONFLICT(feature_key) DO UPDATE SET
  name = excluded.name,
  summary = excluded.summary,
  description = excluded.description,
  introduced_on = excluded.introduced_on,
  status = excluded.status,
  owner = excluded.owner,
  source_refs = excluded.source_refs,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
```

## Agent Read Shape

When an agent asks for one feature, return one compact JSON object:

```json
{
  "feature": {},
  "behaviors": [],
  "edge_cases": [],
  "tests": [],
  "coverage": [],
  "gaps": []
}
```

Keep prose fields short enough to fit in context. Long design documents should stay in files and be referenced through `source_refs`.

## FTS Rebuild

`docs_fts` is a derived search index, not a source of truth. Rebuild it after writes:

```sql
DELETE FROM docs_fts;

INSERT INTO docs_fts(entity, entity_id, title, body)
SELECT 'feature', id, name, summary || ' ' || description FROM features
UNION ALL
SELECT 'behavior', id, title, requirement || ' ' || acceptance_criteria FROM behaviors
UNION ALL
SELECT 'edge_case', id, title, scenario || ' ' || expected_behavior FROM edge_cases
UNION ALL
SELECT 'test', id, name, assertion_summary || ' ' || path || ' ' || test_identifier FROM tests;
```
