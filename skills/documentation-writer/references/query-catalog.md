# Documentation Writer Query Catalog

Use these queries directly with `sqlite3`, through `entropyguard docs sql --readonly --json`, or as named queries in `entropyguard docs query --name`.

## feature_profile

Parameters: `$feature_key`

```sql
SELECT json_object(
  'feature', json_object(
    'key', f.feature_key,
    'name', f.name,
    'summary', f.summary,
    'description', f.description,
    'introduced_on', f.introduced_on,
    'status', f.status,
    'owner', f.owner,
    'source_refs', json(f.source_refs)
  ),
  'behaviors', COALESCE((
    SELECT json_group_array(json_object(
      'key', b.behavior_key,
      'title', b.title,
      'requirement', b.requirement,
      'acceptance_criteria', b.acceptance_criteria,
      'priority', b.priority,
      'status', b.status
    ))
    FROM behaviors b
    WHERE b.feature_id = f.id
  ), json('[]')),
  'edge_cases', COALESCE((
    SELECT json_group_array(json_object(
      'key', e.edge_key,
      'title', e.title,
      'scenario', e.scenario,
      'expected_behavior', e.expected_behavior,
      'severity', e.severity,
      'status', e.status
    ))
    FROM edge_cases e
    WHERE e.feature_id = f.id
  ), json('[]')),
  'tests', COALESCE((
    SELECT json_group_array(DISTINCT json_object(
      'key', t.test_key,
      'name', t.name,
      'kind', t.kind,
      'path', t.path,
      'identifier', t.test_identifier,
      'status', t.status
    ))
    FROM coverage_map cm
    JOIN tests t ON t.id = cm.test_id
    WHERE cm.feature_id = f.id
  ), json('[]'))
) AS feature_profile
FROM features f
WHERE f.feature_key = $feature_key;
```

## feature_coverage_matrix

```sql
SELECT
  f.feature_key,
  f.name,
  COUNT(DISTINCT b.id) AS behaviors,
  COUNT(DISTINCT e.id) AS edge_cases,
  COUNT(DISTINCT t.id) AS linked_tests,
  COUNT(DISTINCT CASE WHEN cm.edge_case_id IS NOT NULL THEN cm.edge_case_id END) AS covered_edge_cases
FROM features f
LEFT JOIN behaviors b ON b.feature_id = f.id AND b.status = 'active'
LEFT JOIN edge_cases e ON e.feature_id = f.id AND e.status IN ('known', 'active')
LEFT JOIN coverage_map cm ON cm.feature_id = f.id
LEFT JOIN tests t ON t.id = cm.test_id AND t.status = 'active'
WHERE f.status = 'active'
GROUP BY f.id
ORDER BY f.feature_key;
```

## features_missing_tests

```sql
SELECT f.feature_key, f.name, f.summary
FROM features f
WHERE f.status = 'active'
  AND NOT EXISTS (
    SELECT 1
    FROM coverage_map cm
    JOIN tests t ON t.id = cm.test_id
    WHERE cm.feature_id = f.id
      AND t.status = 'active'
  )
ORDER BY f.feature_key;
```

## behaviors_without_tests

```sql
SELECT f.feature_key, b.behavior_key, b.title, b.priority
FROM behaviors b
JOIN features f ON f.id = b.feature_id
WHERE f.status = 'active'
  AND b.status = 'active'
  AND NOT EXISTS (
    SELECT 1
    FROM coverage_map cm
    JOIN tests t ON t.id = cm.test_id
    WHERE cm.behavior_id = b.id
      AND t.status = 'active'
  )
ORDER BY
  CASE b.priority WHEN 'must' THEN 0 WHEN 'should' THEN 1 ELSE 2 END,
  f.feature_key,
  b.behavior_key;
```

## edge_cases_without_tests

```sql
SELECT f.feature_key, e.edge_key, e.title, e.severity, e.expected_behavior
FROM edge_cases e
JOIN features f ON f.id = e.feature_id
WHERE f.status = 'active'
  AND e.status IN ('known', 'active')
  AND NOT EXISTS (
    SELECT 1
    FROM coverage_map cm
    JOIN tests t ON t.id = cm.test_id
    WHERE cm.edge_case_id = e.id
      AND t.status = 'active'
  )
ORDER BY
  CASE e.severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
  f.feature_key,
  e.edge_key;
```

## stale_or_broken_test_links

```sql
SELECT
  f.feature_key,
  t.test_key,
  t.path,
  t.test_identifier,
  t.status,
  cm.coverage_type
FROM coverage_map cm
JOIN features f ON f.id = cm.feature_id
JOIN tests t ON t.id = cm.test_id
WHERE t.status IN ('quarantined', 'deleted')
   OR t.path = ''
ORDER BY f.feature_key, t.test_key;
```

## recent_documentation_events

Parameters: `$limit`

```sql
SELECT
  de.created_at,
  de.event_type,
  f.feature_key,
  de.source_ref,
  de.details
FROM doc_events de
LEFT JOIN features f ON f.id = de.feature_id
ORDER BY de.created_at DESC
LIMIT COALESCE($limit, 50);
```

## tests_for_file

Parameters: `$path_prefix`

```sql
SELECT
  t.test_key,
  t.name,
  t.kind,
  t.path,
  t.test_identifier,
  group_concat(DISTINCT f.feature_key) AS features
FROM tests t
LEFT JOIN coverage_map cm ON cm.test_id = t.id
LEFT JOIN features f ON f.id = cm.feature_id
WHERE t.path LIKE $path_prefix || '%'
GROUP BY t.id
ORDER BY t.path, t.test_identifier;
```

## agent_search

Parameters: `$query`, `$limit`

```sql
SELECT entity, entity_id, title
FROM docs_fts
WHERE docs_fts MATCH $query
ORDER BY rank
LIMIT COALESCE($limit, 20);
```

## documentation_health_summary

```sql
SELECT json_object(
  'active_features', (SELECT COUNT(*) FROM features WHERE status = 'active'),
  'active_behaviors', (SELECT COUNT(*) FROM behaviors WHERE status = 'active'),
  'active_edge_cases', (SELECT COUNT(*) FROM edge_cases WHERE status IN ('known', 'active')),
  'active_tests', (SELECT COUNT(*) FROM tests WHERE status = 'active'),
  'features_missing_tests', (
    SELECT COUNT(*)
    FROM features f
    WHERE f.status = 'active'
      AND NOT EXISTS (SELECT 1 FROM coverage_map cm WHERE cm.feature_id = f.id)
  ),
  'behaviors_without_tests', (
    SELECT COUNT(*)
    FROM behaviors b
    WHERE b.status = 'active'
      AND NOT EXISTS (SELECT 1 FROM coverage_map cm WHERE cm.behavior_id = b.id)
  ),
  'edge_cases_without_tests', (
    SELECT COUNT(*)
    FROM edge_cases e
    WHERE e.status IN ('known', 'active')
      AND NOT EXISTS (SELECT 1 FROM coverage_map cm WHERE cm.edge_case_id = e.id)
  )
) AS health;
```
