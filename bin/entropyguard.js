#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const cp = require("node:child_process");
const os = require("node:os");

let DatabaseSync;

const PACKAGE_ROOT = path.resolve(__dirname, "..");
const SETUP_MANAGED_BEGIN = "<!-- BEGIN ENTROPYGUARD SKILLS -->";
const SETUP_MANAGED_END = "<!-- END ENTROPYGUARD SKILLS -->";
const CODEX_MCP_BEGIN = "# BEGIN ENTROPYGUARD MCP";
const CODEX_MCP_END = "# END ENTROPYGUARD MCP";
const SUPPORTED_LSPS = {
  csharp: {
    label: "C#",
    installer: "scripts/setup/lsp/install-csharp-ls.sh",
    command: "csharp-ls",
    lspArgs: [],
    source: "https://github.com/razzmatazz/csharp-language-server"
  },
  typescript: {
    label: "TypeScript",
    installer: "scripts/setup/lsp/install-typescript-language-server.sh",
    command: "typescript-language-server",
    lspArgs: ["--stdio"],
    source: "https://github.com/typescript-language-server/typescript-language-server"
  },
  python: {
    label: "Python",
    installer: "scripts/setup/lsp/install-python-lsp-server.sh",
    command: "pylsp",
    lspArgs: [],
    source: "https://github.com/python-lsp/python-lsp-server"
  },
  go: {
    label: "Go",
    installer: "scripts/setup/lsp/install-gopls.sh",
    command: "gopls",
    lspArgs: [],
    source: "https://github.com/golang/tools/tree/master/gopls"
  }
};

const SCHEMA_SQL = `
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
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('planned', 'active', 'deprecated', 'removed')),
  owner TEXT,
  source_refs TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(source_refs)),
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
  priority TEXT NOT NULL DEFAULT 'should' CHECK (priority IN ('must', 'should', 'could')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('planned', 'active', 'deprecated', 'removed')),
  source_refs TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(source_refs)),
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
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('known', 'active', 'mitigated', 'accepted', 'removed')),
  source_refs TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(source_refs)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (feature_id, edge_key)
);

CREATE TABLE IF NOT EXISTS tests (
  id INTEGER PRIMARY KEY,
  test_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('unit', 'integration', 'contract', 'e2e', 'security', 'performance', 'migration')),
  framework TEXT,
  path TEXT NOT NULL,
  test_identifier TEXT NOT NULL,
  assertion_summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('planned', 'active', 'quarantined', 'deleted')),
  source_refs TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(source_refs)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS coverage_map (
  id INTEGER PRIMARY KEY,
  feature_id INTEGER NOT NULL REFERENCES features(id) ON DELETE CASCADE,
  behavior_id INTEGER REFERENCES behaviors(id) ON DELETE CASCADE,
  edge_case_id INTEGER REFERENCES edge_cases(id) ON DELETE CASCADE,
  test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  coverage_type TEXT NOT NULL CHECK (coverage_type IN ('happy_path', 'business_rule', 'edge_case', 'regression', 'contract', 'security', 'performance')),
  confidence TEXT NOT NULL DEFAULT 'medium' CHECK (confidence IN ('low', 'medium', 'high')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (behavior_id IS NOT NULL OR edge_case_id IS NOT NULL OR coverage_type IN ('happy_path', 'contract', 'security', 'performance'))
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_coverage_map_exact ON coverage_map(
  feature_id,
  COALESCE(behavior_id, -1),
  COALESCE(edge_case_id, -1),
  test_id,
  coverage_type
);

CREATE TABLE IF NOT EXISTS doc_events (
  id INTEGER PRIMARY KEY,
  event_type TEXT NOT NULL CHECK (event_type IN ('feature_added', 'feature_changed', 'edge_case_added', 'test_added', 'coverage_changed', 'status_changed', 'audit')),
  feature_id INTEGER REFERENCES features(id) ON DELETE SET NULL,
  details TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(details)),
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

INSERT INTO schema_meta(key, value)
VALUES ('schema_version', '1')
ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
`;

const QUERIES = {
  feature_profile: `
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
) AS json
FROM features f
WHERE f.feature_key = $feature_key`,
  feature_coverage_matrix: `
SELECT f.feature_key, f.name,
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
ORDER BY f.feature_key`,
  features_missing_tests: `
SELECT f.feature_key, f.name, f.summary
FROM features f
WHERE f.status = 'active'
  AND NOT EXISTS (
    SELECT 1 FROM coverage_map cm JOIN tests t ON t.id = cm.test_id
    WHERE cm.feature_id = f.id AND t.status = 'active'
  )
ORDER BY f.feature_key`,
  behaviors_without_tests: `
SELECT f.feature_key, b.behavior_key, b.title, b.priority
FROM behaviors b
JOIN features f ON f.id = b.feature_id
WHERE f.status = 'active'
  AND b.status = 'active'
  AND NOT EXISTS (
    SELECT 1 FROM coverage_map cm JOIN tests t ON t.id = cm.test_id
    WHERE cm.behavior_id = b.id AND t.status = 'active'
  )
ORDER BY CASE b.priority WHEN 'must' THEN 0 WHEN 'should' THEN 1 ELSE 2 END, f.feature_key, b.behavior_key`,
  edge_cases_without_tests: `
SELECT f.feature_key, e.edge_key, e.title, e.severity, e.expected_behavior
FROM edge_cases e
JOIN features f ON f.id = e.feature_id
WHERE f.status = 'active'
  AND e.status IN ('known', 'active')
  AND NOT EXISTS (
    SELECT 1 FROM coverage_map cm JOIN tests t ON t.id = cm.test_id
    WHERE cm.edge_case_id = e.id AND t.status = 'active'
  )
ORDER BY CASE e.severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, f.feature_key, e.edge_key`,
  stale_or_broken_test_links: `
SELECT f.feature_key, t.test_key, t.path, t.test_identifier, t.status, cm.coverage_type
FROM coverage_map cm
JOIN features f ON f.id = cm.feature_id
JOIN tests t ON t.id = cm.test_id
WHERE t.status IN ('quarantined', 'deleted') OR t.path = ''
ORDER BY f.feature_key, t.test_key`,
  recent_documentation_events: `
SELECT de.created_at, de.event_type, f.feature_key, de.source_ref, de.details
FROM doc_events de
LEFT JOIN features f ON f.id = de.feature_id
ORDER BY de.created_at DESC
LIMIT COALESCE($limit, 50)`,
  tests_for_file: `
SELECT t.test_key, t.name, t.kind, t.path, t.test_identifier, group_concat(DISTINCT f.feature_key) AS features
FROM tests t
LEFT JOIN coverage_map cm ON cm.test_id = t.id
LEFT JOIN features f ON f.id = cm.feature_id
WHERE t.path LIKE $path_prefix || '%'
GROUP BY t.id
ORDER BY t.path, t.test_identifier`,
  agent_search: `
SELECT entity, entity_id, title
FROM docs_fts
WHERE docs_fts MATCH $query
ORDER BY rank
LIMIT COALESCE($limit, 20)`,
  documentation_health_summary: `
SELECT json_object(
  'active_features', (SELECT COUNT(*) FROM features WHERE status = 'active'),
  'active_behaviors', (SELECT COUNT(*) FROM behaviors WHERE status = 'active'),
  'active_edge_cases', (SELECT COUNT(*) FROM edge_cases WHERE status IN ('known', 'active')),
  'active_tests', (SELECT COUNT(*) FROM tests WHERE status = 'active'),
  'features_missing_tests', (
    SELECT COUNT(*) FROM features f WHERE f.status = 'active'
      AND NOT EXISTS (SELECT 1 FROM coverage_map cm WHERE cm.feature_id = f.id)
  ),
  'behaviors_without_tests', (
    SELECT COUNT(*) FROM behaviors b WHERE b.status = 'active'
      AND NOT EXISTS (SELECT 1 FROM coverage_map cm WHERE cm.behavior_id = b.id)
  ),
  'edge_cases_without_tests', (
    SELECT COUNT(*) FROM edge_cases e WHERE e.status IN ('known', 'active')
      AND NOT EXISTS (SELECT 1 FROM coverage_map cm WHERE cm.edge_case_id = e.id)
  )
) AS json`
};

async function main() {
  const [command, ...argv] = process.argv.slice(2);
  try {
    if (!command || command === "help" || command === "--help") return help();
    if (command === "docs") return docs(argv);
    if (command === "overview") return overview(argv);
    if (command === "setup") return await setup(argv);
    fail(`Unknown command: ${command}`);
  } catch (error) {
    fail(error.message);
  }
}

function help() {
  process.stdout.write(`entropyguard

Usage:
  entropyguard docs init --json
  entropyguard docs query --name feature_profile --param feature_key=auth-login --json
  entropyguard docs upsert-feature --json feature.json
  entropyguard docs upsert-test --json test.json
  entropyguard docs link-coverage --json coverage.json
  entropyguard docs rebuild-fts --json
  entropyguard docs coverage-gaps --json
  entropyguard docs sync-tests --manifest documentation-tests.json --json
  entropyguard overview generate --out reports/project_overview/latest
  entropyguard overview render --json project-overview.json --template template.html --out project-overview.html
  entropyguard overview validate --json reports/project_overview/latest/project-overview.json --html reports/project_overview/latest/project-overview.html
  entropyguard setup install --skills-scope local --lsp typescript --lsp go
  entropyguard setup install --skills-scope global --lsp all --mcp-client codex
`);
}

function docs(argv) {
  const [subcommand, ...rest] = argv;
  const args = parseArgs(rest);
  if (!subcommand || subcommand === "help" || subcommand === "--help") return help();
  if (subcommand === "path") return print({ path: resolveDbPath(args) }, args.json);
  if (subcommand === "init" || subcommand === "migrate") {
    const db = openDb(args, { init: true });
    return print({ ok: true, path: db.path, schema_version: 1 }, args.json);
  }
  if (subcommand === "doctor") {
    const db = openDb(args, { init: false, readonly: true });
    return print(doctor(db), args.json);
  }
  if (subcommand === "sql") {
    const db = openDb(args, { init: false, readonly: true });
    const sql = readStdin();
    assertReadonlySql(sql);
    return print(runSql(db, sql, paramsObject(args.param)), args.json);
  }
  if (subcommand === "query") {
    const db = openDb(args, { init: false, readonly: true });
    const name = required(args.name, "--name");
    return print(runNamedQuery(db, name, paramsObject(args.param)), args.json);
  }
  if (subcommand === "upsert-feature") {
    const db = openDb(args, { init: true });
    const result = inTransaction(db, () => upsertFeature(db, readJsonPayload(args)));
    rebuildFts(db);
    return print(result, args.json);
  }
  if (subcommand === "upsert-test") {
    const db = openDb(args, { init: true });
    const result = inTransaction(db, () => upsertTestPayload(db, readJsonPayload(args)));
    rebuildFts(db);
    return print(result, args.json);
  }
  if (subcommand === "link-coverage") {
    const db = openDb(args, { init: true });
    const result = inTransaction(db, () => linkCoveragePayload(db, readJsonPayload(args)));
    return print(result, args.json);
  }
  if (subcommand === "rebuild-fts") {
    const db = openDb(args, { init: true });
    const rows = rebuildFts(db);
    return print({ ok: true, indexed_rows: rows }, args.json);
  }
  if (subcommand === "coverage-gaps") {
    const db = openDb(args, { init: false, readonly: true });
    return print(coverageGaps(db), args.json);
  }
  if (subcommand === "sync-tests") {
    const db = openDb(args, { init: true });
    const result = inTransaction(db, () => syncTests(db, args));
    rebuildFts(db);
    return print(result, args.json);
  }
  if (subcommand === "export-feature-profile") {
    const db = openDb(args, { init: false, readonly: true });
    return print(runNamedQuery(db, "feature_profile", { $feature_key: required(args.feature_key || args.feature, "--feature-key") }), true);
  }
  fail(`Unknown docs command: ${subcommand}`);
}

function overview(argv) {
  const [subcommand = "generate", ...rest] = argv;
  const args = parseArgs(rest);
  if (subcommand === "generate") {
    const outDir = path.resolve(args.out || "reports/project_overview/latest");
    const root = path.resolve(args.root || repoRoot(process.cwd()));
    fs.mkdirSync(outDir, { recursive: true });
    const jsonPath = path.join(outDir, "project-overview.json");
    const htmlPath = path.join(outDir, "project-overview.html");
    const data = generateOverview(root);
    writeJson(jsonPath, data);
    renderOverview({
      jsonPath,
      templatePath: args.template || defaultOverviewTemplate(),
      outPath: htmlPath
    });
    const validation = validateOverview(jsonPath, htmlPath);
    return print({ ok: validation.ok, json: jsonPath, html: htmlPath, issues: validation.issues }, args.json);
  }
  if (subcommand === "render") {
    const jsonPath = path.resolve(required(args.json, "--json"));
    const templatePath = path.resolve(required(args.template, "--template"));
    const outPath = path.resolve(required(args.out, "--out"));
    renderOverview({ jsonPath, templatePath, outPath });
    return print({ ok: true, html: outPath }, args.print_json);
  }
  if (subcommand === "validate") {
    const jsonPath = path.resolve(args.json || "reports/project_overview/latest/project-overview.json");
    const htmlPath = path.resolve(args.html || "reports/project_overview/latest/project-overview.html");
    const result = validateOverview(jsonPath, htmlPath);
    print(result, args.json);
    if (!result.ok) process.exitCode = 1;
    return;
  }
  fail(`Unknown overview command: ${subcommand}`);
}

async function setup(argv) {
  const [subcommand = "install", ...rest] = argv;
  const args = parseArgs(rest);
  if (subcommand === "help" || subcommand === "--help") return setupHelp();
  if (subcommand === "lsps") return print({ lsps: setupLspCatalog() }, args.json);
  if (subcommand === "install") return installSetup(args);
  fail(`Unknown setup command: ${subcommand}`);
}

function setupHelp() {
  process.stdout.write(`entropyguard setup

Usage:
  entropyguard setup install --skills-scope local --lsp typescript --lsp go
  entropyguard setup install --skills-scope global --lsp all --mcp-client codex
  entropyguard setup install --skills-scope local --skills-path ./agent-skills --lsp python --skip-docker
  entropyguard setup lsps --json

Options:
  --skills-scope local|global  Install bundled skills into the project or Codex home.
  --skills-path PATH           Override local skills destination. Defaults to ./skills.
  --workspace PATH             Project root to configure. Defaults to the current git root.
  --lsp ID                     Repeatable or comma-separated. IDs: csharp, typescript, python, go, all.
  --mcp-client codex|file|none Write Codex config, project snippets, or no MCP client config.
  --skip-lsp-install           Generate config without installing selected LSP binaries.
  --skip-mcp-install           Generate config without installing mcp-language-server.
  --skip-mcp                   Skip MCP language server install and config generation.
  --skip-docker                Skip Docker Compose startup.
  --yes                        Use production defaults for omitted choices.
`);
}

function setupLspCatalog() {
  return Object.entries(SUPPORTED_LSPS).map(([id, spec]) => ({
    id,
    label: spec.label,
    command: spec.command,
    source: spec.source
  }));
}

async function installSetup(args) {
  const choices = await resolveSetupChoices(args);
  const skills = installBundledSkills(choices.skillsScope, choices.workspace, choices.skillsPath);
  const agents = choices.skillsScope === "local" ? writeAgentsInstructions(choices.workspace, skills.target) : null;
  const lspInstallations = choices.skipLspInstall ? [] : choices.lspIds.map(id => runLspInstaller(id, choices));
  const mcpServer = choices.skipMcp || choices.skipMcpInstall || choices.lspIds.length === 0 ? null : runMcpServerInstaller(choices);
  const mcpConfig = choices.skipMcp || choices.lspIds.length === 0 ? null : writeMcpConfig(choices.lspIds, choices.workspace, choices.mcpClient);
  const docker = choices.skipDocker ? { skipped: true } : startDockerCompose(choices);
  return print({
    ok: true,
    workspace: choices.workspace,
    skills,
    agents,
    lsp_installations: lspInstallations,
    mcp_server: mcpServer,
    mcp_config: mcpConfig,
    docker
  }, args.json);
}

async function resolveSetupChoices(args) {
  const workspace = path.resolve(args.workspace || args.root || repoRoot(process.cwd()));
  if (!fs.existsSync(workspace) || !fs.statSync(workspace).isDirectory()) fail(`Workspace directory not found: ${workspace}`);
  const interactive = process.stdin.isTTY && process.stdout.isTTY && !args.yes;
  let skillsScope = args.skills_scope || args.skills;
  if (!skillsScope) {
    skillsScope = args.yes ? "local" : await promptChoice("Install skills locally in this project or globally in Codex?", ["local", "global"], "local", interactive);
  }
  skillsScope = normalizeSkillsScope(skillsScope);

  let lspRaw = args.lsp || args.lsps;
  if (!lspRaw) {
    lspRaw = args.yes ? "all" : await promptValue("LSPs to install (comma-separated: csharp, typescript, python, go, all)", "all", interactive);
  }
  const lspIds = normalizeLspSelection(lspRaw);

  let mcpClient = args.skip_mcp ? "none" : args.mcp_client || args.mcp;
  if (!mcpClient) {
    mcpClient = args.yes ? "file" : await promptChoice("Where should MCP client config be written?", ["file", "codex", "none"], "file", interactive);
  }

  return {
    workspace,
    skillsScope,
    skillsPath: args.skills_path || null,
    lspIds,
    mcpClient: normalizeMcpClient(mcpClient),
    skipDocker: Boolean(args.skip_docker),
    skipMcp: Boolean(args.skip_mcp),
    skipMcpInstall: Boolean(args.skip_mcp_install),
    skipLspInstall: Boolean(args.skip_lsp_install),
    quiet: Boolean(args.json)
  };
}

function normalizeSkillsScope(value) {
  const scope = String(value).trim().toLowerCase();
  if (scope === "local" || scope === "project") return "local";
  if (scope === "global" || scope === "codex") return "global";
  fail(`Invalid --skills-scope: ${value}`);
}

function normalizeMcpClient(value) {
  const client = String(value).trim().toLowerCase();
  if (["codex", "file", "none"].includes(client)) return client;
  fail(`Invalid --mcp-client: ${value}`);
}

function normalizeLspSelection(raw) {
  const aliases = {
    "c#": "csharp",
    cs: "csharp",
    csharp: "csharp",
    ts: "typescript",
    js: "typescript",
    javascript: "typescript",
    typescript: "typescript",
    py: "python",
    pylsp: "python",
    python: "python",
    golang: "go",
    gopls: "go",
    go: "go"
  };
  const tokens = asArray(raw)
    .flatMap(item => String(item).split(","))
    .map(item => item.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.includes("none")) return [];
  if (tokens.includes("all")) return Object.keys(SUPPORTED_LSPS);
  const selected = [];
  for (const token of tokens) {
    const id = aliases[token];
    if (!id || !SUPPORTED_LSPS[id]) fail(`Unsupported LSP: ${token}`);
    if (!selected.includes(id)) selected.push(id);
  }
  return selected;
}

async function promptChoice(question, choices, defaultValue, interactive) {
  const answer = await promptValue(`${question} [${choices.join("/")}]`, defaultValue, interactive);
  const normalized = answer.trim().toLowerCase();
  if (choices.includes(normalized)) return normalized;
  fail(`Invalid choice "${answer}". Expected one of: ${choices.join(", ")}`);
}

async function promptValue(question, defaultValue, interactive) {
  if (!interactive) fail(`${question}. Pass a flag or use --yes.`);
  const readline = require("node:readline/promises");
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await rl.question(`${question} (${defaultValue}): `);
    return answer.trim() || defaultValue;
  } finally {
    rl.close();
  }
}

function installBundledSkills(scope, workspace, skillsPath) {
  const sourceDir = path.join(PACKAGE_ROOT, "skills");
  if (!fs.existsSync(sourceDir)) fail(`Bundled skills directory not found: ${sourceDir}`);
  const target = resolveSkillsTarget(scope, workspace, skillsPath);
  fs.mkdirSync(target, { recursive: true });
  const skillNames = fs.readdirSync(sourceDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();
  for (const name of skillNames) {
    const source = path.join(sourceDir, name);
    const destination = path.join(target, name);
    fs.rmSync(destination, { recursive: true, force: true });
    fs.cpSync(source, destination, { recursive: true, force: true });
  }
  return { scope, target, installed: skillNames };
}

function resolveSkillsTarget(scope, workspace, skillsPath) {
  if (scope === "global") return skillsPath ? path.resolve(skillsPath) : path.join(codexHome(), "skills");
  if (!skillsPath) return path.join(workspace, "skills");
  return path.isAbsolute(skillsPath) ? skillsPath : path.resolve(workspace, skillsPath);
}

function writeAgentsInstructions(workspace, skillsTarget) {
  const relativeSkills = relativeForMarkdown(workspace, skillsTarget);
  const agentsPath = path.join(workspace, "AGENTS.md");
  const rendered = renderAgentsTemplate(relativeSkills);
  if (!fs.existsSync(agentsPath)) {
    fs.writeFileSync(agentsPath, rendered);
    return { path: agentsPath, action: "created" };
  }
  const previous = fs.readFileSync(agentsPath, "utf8");
  const next = upsertManagedBlock(previous, rendered.trim(), SETUP_MANAGED_BEGIN, SETUP_MANAGED_END);
  fs.writeFileSync(agentsPath, next);
  return { path: agentsPath, action: previous === next ? "unchanged" : "updated" };
}

function renderAgentsTemplate(relativeSkills) {
  const templatePath = path.join(PACKAGE_ROOT, "templates", "AGENTS.md");
  const fallback = `# AGENTS.md

${SETUP_MANAGED_BEGIN}
## EntropyGuard Skills

- Before changing code, inspect the project skills in \`{{SKILLS_PATH}}\`.
- Read the relevant \`SKILL.md\` file completely before applying a skill.
- When a skill references local scripts, references, assets, or agents, treat those files as the source of truth.
- Prefer project-local skills over global skill copies when instructions conflict.
- Do not write generated reports, temporary files, or dependency caches into \`{{SKILLS_PATH}}\` unless the task is explicitly to update the skills package.
${SETUP_MANAGED_END}
`;
  const template = fs.existsSync(templatePath) ? fs.readFileSync(templatePath, "utf8") : fallback;
  return template.replaceAll("{{SKILLS_PATH}}", relativeSkills);
}

function upsertManagedBlock(previous, block, begin, end) {
  const start = previous.indexOf(begin);
  const finish = previous.indexOf(end);
  const normalizedBlock = `${block.trim()}\n`;
  if (start !== -1 && finish !== -1 && finish > start) {
    const after = finish + end.length;
    return `${previous.slice(0, start)}${normalizedBlock}${previous.slice(after).replace(/^\s*\n?/, "\n")}`;
  }
  const separator = previous.endsWith("\n") ? "\n" : "\n\n";
  return `${previous}${separator}${normalizedBlock}`;
}

function relativeForMarkdown(root, target) {
  const relative = path.relative(root, target).split(path.sep).join("/");
  return relative && !relative.startsWith("..") ? relative : target;
}

function runLspInstaller(id, choices) {
  const spec = SUPPORTED_LSPS[id];
  const script = path.join(PACKAGE_ROOT, spec.installer);
  runChecked("bash", [script], choices.workspace, { quiet: choices.quiet });
  return { id, label: spec.label, command: spec.command, source: spec.source, script };
}

function runMcpServerInstaller(choices) {
  const script = path.join(PACKAGE_ROOT, "scripts", "setup", "install-mcp-language-server.sh");
  runChecked("bash", [script], choices.workspace, { quiet: choices.quiet });
  return {
    command: "mcp-language-server",
    source: "https://github.com/isaacphi/mcp-language-server",
    script
  };
}

function writeMcpConfig(lspIds, workspace, client) {
  const servers = mcpServerDefinitions(lspIds, workspace);
  const dir = path.join(workspace, ".entropyguard", "mcp");
  fs.mkdirSync(dir, { recursive: true });
  const jsonPath = path.join(dir, "mcp-servers.json");
  const tomlPath = path.join(dir, "codex-mcp.toml");
  writeJson(jsonPath, { mcpServers: Object.fromEntries(servers.map(server => [server.name, mcpJsonServer(server)])) });
  fs.writeFileSync(tomlPath, renderCodexMcpBlock(servers));
  let codexConfig = null;
  if (client === "codex") {
    codexConfig = path.join(codexHome(), "config.toml");
    fs.mkdirSync(path.dirname(codexConfig), { recursive: true });
    const previous = fs.existsSync(codexConfig) ? fs.readFileSync(codexConfig, "utf8") : "";
    fs.writeFileSync(codexConfig, upsertManagedBlock(previous, renderCodexMcpBlock(servers).trim(), CODEX_MCP_BEGIN, CODEX_MCP_END));
  }
  return {
    client,
    servers: servers.map(server => server.name),
    json: jsonPath,
    codex_toml: tomlPath,
    codex_config: codexConfig
  };
}

function mcpServerDefinitions(lspIds, workspace) {
  const env = mcpEnvironment();
  return lspIds.map(id => {
    const spec = SUPPORTED_LSPS[id];
    const args = ["--workspace", workspace, "--lsp", spec.command];
    if (spec.lspArgs.length) args.push("--", ...spec.lspArgs);
    return { name: `entropyguard-lsp-${id}`, command: "mcp-language-server", args, env };
  });
}

function mcpJsonServer(server) {
  return { command: server.command, args: server.args, env: server.env };
}

function renderCodexMcpBlock(servers) {
  const lines = [
    CODEX_MCP_BEGIN,
    "# Managed by `entropyguard setup install`; rerun setup to refresh these servers."
  ];
  for (const server of servers) {
    lines.push(
      "",
      `[mcp_servers.${server.name}]`,
      `command = ${tomlString(server.command)}`,
      `args = ${tomlArray(server.args)}`,
      `env = ${tomlInlineTable(server.env)}`,
      "enabled = true",
      "startup_timeout_sec = 20",
      "tool_timeout_sec = 60"
    );
  }
  lines.push(CODEX_MCP_END, "");
  return lines.join("\n");
}

function mcpEnvironment() {
  return { PATH: augmentedPath() };
}

function augmentedPath() {
  const home = os.homedir();
  const entries = [
    ...(process.env.PATH || "").split(path.delimiter).filter(entry => !isTransientPathEntry(entry)),
    path.join(home, ".local", "bin"),
    path.join(home, ".dotnet", "tools"),
    path.join(home, "go", "bin"),
    "/opt/homebrew/bin",
    "/usr/local/bin",
    "/usr/bin",
    "/bin"
  ].filter(Boolean);
  return [...new Set(entries)].join(path.delimiter);
}

function isTransientPathEntry(entry) {
  return entry.includes(`${path.sep}.codex${path.sep}tmp${path.sep}`)
    || entry.includes(`${path.sep}node_modules${path.sep}@openai${path.sep}codex`)
    || entry.includes(`${path.sep}globalStorage${path.sep}github.copilot-chat${path.sep}`);
}

function startDockerCompose(choices) {
  const composeFile = path.join(PACKAGE_ROOT, "docker-compose.yml");
  if (!fs.existsSync(composeFile)) fail(`Docker Compose file not found: ${composeFile}`);
  runChecked("docker", ["compose", "-f", composeFile, "up", "-d", "sonarqube-db", "sonarqube"], choices.workspace, {
    quiet: choices.quiet,
    env: { ...process.env, ENTROPYGUARD_WORKSPACE: choices.workspace }
  });
  return { ok: true, compose_file: composeFile, services: ["sonarqube-db", "sonarqube"] };
}

function runChecked(command, args, cwd, options = {}) {
  const stdio = options.quiet ? "pipe" : "inherit";
  const result = cp.spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: options.env || process.env,
    stdio
  });
  if (result.error) fail(`Failed to run ${command}: ${result.error.message}`);
  if (result.status !== 0) {
    const details = options.quiet ? `\n${result.stderr || result.stdout || ""}`.trimEnd() : "";
    fail(`Command failed (${result.status}): ${[command, ...args].join(" ")}${details ? `\n${details}` : ""}`);
  }
}

function codexHome() {
  return path.resolve(process.env.CODEX_HOME || path.join(os.homedir(), ".codex"));
}

function tomlString(value) {
  return JSON.stringify(String(value));
}

function tomlArray(values) {
  return `[${values.map(tomlString).join(", ")}]`;
}

function tomlInlineTable(value) {
  const entries = Object.entries(value || {}).map(([key, item]) => `${key} = ${tomlString(item)}`);
  return `{ ${entries.join(", ")} }`;
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      args._.push(token);
      continue;
    }
    const body = token.slice(2);
    const eq = body.indexOf("=");
    const key = (eq === -1 ? body : body.slice(0, eq)).replace(/-/g, "_");
    let value = eq === -1 ? true : body.slice(eq + 1);
    if (eq === -1 && argv[i + 1] && !argv[i + 1].startsWith("--")) {
      value = argv[i + 1];
      i += 1;
    }
    if (args[key] === undefined) args[key] = value;
    else if (Array.isArray(args[key])) args[key].push(value);
    else args[key] = [args[key], value];
  }
  return args;
}

function loadSqlite() {
  if (DatabaseSync) return DatabaseSync;
  const emitWarning = process.emitWarning;
  process.emitWarning = (warning, ...args) => {
    if (String(warning).includes("SQLite is an experimental feature")) return;
    emitWarning.call(process, warning, ...args);
  };
  DatabaseSync = require("node:sqlite").DatabaseSync;
  process.emitWarning = emitWarning;
  return DatabaseSync;
}

function openDb(args, options = {}) {
  const dbPath = resolveDbPath(args);
  if (!options.readonly) fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  if (options.readonly && !fs.existsSync(dbPath)) fail(`Docs database not found: ${dbPath}`);
  const Db = loadSqlite();
  const db = new Db(dbPath, { readOnly: Boolean(options.readonly) });
  db.path = dbPath;
  db.exec("PRAGMA foreign_keys = ON;");
  if (options.init) db.exec(SCHEMA_SQL);
  return db;
}

function resolveDbPath(args = {}) {
  if (args.db) return path.resolve(args.db);
  if (process.env.ENTROPYGUARD_DOCS_DB) return path.resolve(process.env.ENTROPYGUARD_DOCS_DB);
  return path.join(repoRoot(process.cwd()), ".entropyguard", "docs.sqlite");
}

function repoRoot(cwd) {
  const result = run("git", ["rev-parse", "--show-toplevel"], cwd);
  return result.ok ? result.stdout.trim() : cwd;
}

function run(command, args, cwd) {
  const result = cp.spawnSync(command, args, { cwd, encoding: "utf8" });
  return {
    ok: result.status === 0,
    status: result.status,
    stdout: result.stdout || "",
    stderr: result.stderr || ""
  };
}

function readStdin() {
  return fs.readFileSync(0, "utf8");
}

function readJsonPayload(args) {
  const value = args.json;
  if (typeof value === "string") {
    const candidate = path.resolve(value);
    return JSON.parse(fs.existsSync(candidate) ? fs.readFileSync(candidate, "utf8") : value);
  }
  return JSON.parse(readStdin());
}

function paramsObject(raw) {
  const params = {};
  for (const item of Array.isArray(raw) ? raw : raw ? [raw] : []) {
    const eq = String(item).indexOf("=");
    if (eq === -1) fail(`Invalid --param value: ${item}`);
    const key = String(item).slice(0, eq);
    const value = String(item).slice(eq + 1);
    params[key.startsWith("$") ? key : `$${key}`] = value;
  }
  return params;
}

function runSql(db, sql, params) {
  const statement = db.prepare(sql);
  return statement.all(params);
}

function runNamedQuery(db, name, params) {
  const sql = QUERIES[name];
  if (!sql) fail(`Unknown named query: ${name}`);
  const rows = db.prepare(sql).all(params);
  if (rows.length === 1 && Object.hasOwn(rows[0], "json")) return JSON.parse(rows[0].json || "null");
  return rows;
}

function assertReadonlySql(sql) {
  const stripped = sql.replace(/--.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "").trim().toLowerCase();
  const allowed = /^(select|with|pragma\s+(table_info|index_list|index_info|foreign_key_list|database_list|user_version|application_id|schema_version)\b)/;
  if (!allowed.test(stripped)) fail("Only read-only SELECT/WITH and safe PRAGMA statements are allowed");
  if (/\b(insert|update|delete|replace|create|drop|alter|attach|detach|vacuum|reindex|analyze)\b/.test(stripped)) {
    fail("Write or schema-changing SQL is not allowed");
  }
}

function upsertFeature(db, payload) {
  const feature = payload.feature || payload;
  const featureKey = required(feature.feature_key || feature.key, "feature_key");
  db.prepare(`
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
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`).run({
    $feature_key: featureKey,
    $name: required(feature.name, "name"),
    $summary: feature.summary || feature.description || required(feature.name, "name"),
    $description: required(feature.description || feature.summary, "description"),
    $introduced_on: required(feature.introduced_on, "introduced_on"),
    $status: feature.status || "active",
    $owner: feature.owner || null,
    $source_refs: stableJson(feature.source_refs || [])
  });
  const featureId = idFor(db, "features", "feature_key", featureKey);
  for (const behavior of payload.behaviors || feature.behaviors || []) upsertBehavior(db, featureId, behavior);
  for (const edgeCase of payload.edge_cases || feature.edge_cases || []) upsertEdgeCase(db, featureId, edgeCase);
  addEvent(db, "feature_changed", featureId, { feature_key: featureKey }, feature.source_ref);
  return { ok: true, feature_key: featureKey, feature_id: featureId };
}

function upsertBehavior(db, featureId, behavior) {
  db.prepare(`
INSERT INTO behaviors (feature_id, behavior_key, title, requirement, acceptance_criteria, priority, status, source_refs)
VALUES ($feature_id, $behavior_key, $title, $requirement, $acceptance_criteria, $priority, $status, json($source_refs))
ON CONFLICT(feature_id, behavior_key) DO UPDATE SET
  title = excluded.title,
  requirement = excluded.requirement,
  acceptance_criteria = excluded.acceptance_criteria,
  priority = excluded.priority,
  status = excluded.status,
  source_refs = excluded.source_refs,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`).run({
    $feature_id: featureId,
    $behavior_key: required(behavior.behavior_key || behavior.key, "behavior_key"),
    $title: required(behavior.title, "behavior.title"),
    $requirement: required(behavior.requirement, "behavior.requirement"),
    $acceptance_criteria: required(behavior.acceptance_criteria, "behavior.acceptance_criteria"),
    $priority: behavior.priority || "should",
    $status: behavior.status || "active",
    $source_refs: stableJson(behavior.source_refs || [])
  });
}

function upsertEdgeCase(db, featureId, edgeCase) {
  db.prepare(`
INSERT INTO edge_cases (feature_id, edge_key, title, scenario, expected_behavior, severity, status, source_refs)
VALUES ($feature_id, $edge_key, $title, $scenario, $expected_behavior, $severity, $status, json($source_refs))
ON CONFLICT(feature_id, edge_key) DO UPDATE SET
  title = excluded.title,
  scenario = excluded.scenario,
  expected_behavior = excluded.expected_behavior,
  severity = excluded.severity,
  status = excluded.status,
  source_refs = excluded.source_refs,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`).run({
    $feature_id: featureId,
    $edge_key: required(edgeCase.edge_key || edgeCase.key, "edge_key"),
    $title: required(edgeCase.title, "edge_case.title"),
    $scenario: required(edgeCase.scenario || edgeCase.description, "edge_case.scenario"),
    $expected_behavior: required(edgeCase.expected_behavior, "edge_case.expected_behavior"),
    $severity: edgeCase.severity || "medium",
    $status: edgeCase.status || "active",
    $source_refs: stableJson(edgeCase.source_refs || [])
  });
}

function upsertTestPayload(db, payload) {
  const items = Array.isArray(payload) ? payload : [payload];
  const results = [];
  for (const item of items) {
    const test = item.test || item;
    const testId = upsertTest(db, test);
    for (const coverage of item.coverage || test.coverage || []) {
      linkCoverage(db, { ...coverage, test_key: coverage.test_key || test.test_key || test.key });
    }
    addEvent(db, "test_added", null, { test_key: test.test_key || test.key }, test.source_ref);
    results.push({ test_key: test.test_key || test.key, test_id: testId });
  }
  return { ok: true, tests: results };
}

function upsertTest(db, test) {
  const testKey = required(test.test_key || test.key, "test_key");
  db.prepare(`
INSERT INTO tests (test_key, name, kind, framework, path, test_identifier, assertion_summary, status, source_refs)
VALUES ($test_key, $name, $kind, $framework, $path, $test_identifier, $assertion_summary, $status, json($source_refs))
ON CONFLICT(test_key) DO UPDATE SET
  name = excluded.name,
  kind = excluded.kind,
  framework = excluded.framework,
  path = excluded.path,
  test_identifier = excluded.test_identifier,
  assertion_summary = excluded.assertion_summary,
  status = excluded.status,
  source_refs = excluded.source_refs,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`).run({
    $test_key: testKey,
    $name: required(test.name, "test.name"),
    $kind: test.kind || "unit",
    $framework: test.framework || null,
    $path: required(test.path, "test.path"),
    $test_identifier: required(test.test_identifier || test.identifier || test.name, "test_identifier"),
    $assertion_summary: required(test.assertion_summary || test.assertion, "assertion_summary"),
    $status: test.status || "active",
    $source_refs: stableJson(test.source_refs || [])
  });
  return idFor(db, "tests", "test_key", testKey);
}

function linkCoveragePayload(db, payload) {
  const items = Array.isArray(payload) ? payload : [payload];
  return { ok: true, coverage: items.map(item => linkCoverage(db, item)) };
}

function linkCoverage(db, coverage) {
  const featureId = idFor(db, "features", "feature_key", required(coverage.feature_key || coverage.feature, "feature_key"));
  const testId = idFor(db, "tests", "test_key", required(coverage.test_key || coverage.test, "test_key"));
  const behaviorId = coverage.behavior_key || coverage.behavior
    ? scopedIdFor(db, "behaviors", "behavior_key", coverage.behavior_key || coverage.behavior, featureId)
    : null;
  const edgeCaseId = coverage.edge_case_key || coverage.edge_key || coverage.edge_case
    ? scopedIdFor(db, "edge_cases", "edge_key", coverage.edge_case_key || coverage.edge_key || coverage.edge_case, featureId)
    : null;
  const coverageType = coverage.coverage_type || (edgeCaseId ? "edge_case" : behaviorId ? "business_rule" : "happy_path");
  db.prepare(`
INSERT INTO coverage_map (feature_id, behavior_id, edge_case_id, test_id, coverage_type, confidence, notes)
VALUES ($feature_id, $behavior_id, $edge_case_id, $test_id, $coverage_type, $confidence, $notes)
ON CONFLICT(feature_id, COALESCE(behavior_id, -1), COALESCE(edge_case_id, -1), test_id, coverage_type)
DO UPDATE SET confidence = excluded.confidence, notes = excluded.notes, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`).run({
    $feature_id: featureId,
    $behavior_id: behaviorId,
    $edge_case_id: edgeCaseId,
    $test_id: testId,
    $coverage_type: coverageType,
    $confidence: coverage.confidence || "medium",
    $notes: coverage.notes || null
  });
  addEvent(db, "coverage_changed", featureId, {
    test_key: coverage.test_key || coverage.test,
    coverage_type: coverageType
  }, coverage.source_ref);
  return { feature_id: featureId, test_id: testId, behavior_id: behaviorId, edge_case_id: edgeCaseId, coverage_type: coverageType };
}

function rebuildFts(db) {
  db.exec(`
DELETE FROM docs_fts;
INSERT INTO docs_fts(entity, entity_id, title, body)
SELECT 'feature', id, name, summary || ' ' || description FROM features
UNION ALL
SELECT 'behavior', id, title, requirement || ' ' || acceptance_criteria FROM behaviors
UNION ALL
SELECT 'edge_case', id, title, scenario || ' ' || expected_behavior FROM edge_cases
UNION ALL
SELECT 'test', id, name, assertion_summary || ' ' || path || ' ' || test_identifier FROM tests;
`);
  return db.prepare("SELECT COUNT(*) AS count FROM docs_fts").get().count;
}

function coverageGaps(db) {
  return {
    summary: runNamedQuery(db, "documentation_health_summary", {}),
    features_missing_tests: runNamedQuery(db, "features_missing_tests", {}),
    behaviors_without_tests: runNamedQuery(db, "behaviors_without_tests", {}),
    edge_cases_without_tests: runNamedQuery(db, "edge_cases_without_tests", {}),
    stale_or_broken_test_links: runNamedQuery(db, "stale_or_broken_test_links", {})
  };
}

function syncTests(db, args) {
  const manifestItems = args.manifest ? JSON.parse(fs.readFileSync(path.resolve(args.manifest), "utf8")) : [];
  const scanItems = args.scan ? scanDocumentationAnnotations(path.resolve(args.root || repoRoot(process.cwd()))) : [];
  const items = [...asArray(manifestItems), ...scanItems];
  const synced = [];
  for (const item of items) {
    const testId = upsertTest(db, item);
    if (item.feature_key || item.feature) linkCoverage(db, item);
    synced.push({ test_key: item.test_key || item.key, test_id: testId });
  }
  return { ok: true, synced };
}

function scanDocumentationAnnotations(root) {
  const files = listFiles(root);
  const items = [];
  for (const file of files) {
    if (!/\b(test|tests|spec|specs)\b|[._-](test|spec)\./i.test(file)) continue;
    const abs = path.join(root, file);
    let content = "";
    try {
      content = fs.readFileSync(abs, "utf8");
    } catch {
      continue;
    }
    content.split(/\r?\n/).forEach((line, index) => {
      const match = line.match(/@documentation-writer\s+(.+)$/);
      if (!match) return;
      const fields = parseKeyValues(match[1]);
      const testKey = fields.test_key || fields.test || slug(`${file}-${index + 1}`);
      items.push({
        test_key: testKey,
        name: fields.name || testKey,
        kind: fields.kind || "unit",
        framework: fields.framework || null,
        path: file,
        test_identifier: fields.identifier || `line:${index + 1}`,
        assertion_summary: fields.assertion || fields.summary || fields.name || testKey,
        feature_key: fields.feature_key || fields.feature,
        behavior_key: fields.behavior_key || fields.behavior,
        edge_case_key: fields.edge_case_key || fields.edge_case || fields.edge,
        coverage_type: fields.coverage_type,
        confidence: fields.confidence || "medium",
        source_refs: [{ path: file, line_start: index + 1, line_end: index + 1, kind: "test" }]
      });
    });
  }
  return items;
}

function generateOverview(root) {
  const files = listFiles(root);
  const filtered = files.filter(file => !isIgnoredPath(file));
  const repository = repoInfo(root);
  const manifests = filtered.filter(isManifest);
  const docs = filtered.filter(file => /\.(md|mdx|rst|adoc)$/i.test(file));
  const tests = filtered.filter(file => /\b(test|tests|spec|specs)\b|[._-](test|spec)\./i.test(file));
  const stack = detectStack(manifests, filtered);
  const runtimeSurfaces = detectRuntimeSurfaces(root, filtered);
  const modules = detectModules(root, filtered);
  const drift = detectDocDrift(root, docs);
  const risks = detectRisks(filtered, docs, tests, modules);
  const sources = uniqueSources([
    ...manifests.slice(0, 12).map(file => source(file, "manifest")),
    ...docs.slice(0, 12).map(file => source(file, "doc")),
    ...modules.flatMap(module => module.sources || [])
  ]);
  return {
    schema_version: "1.0",
    generated_at: new Date().toISOString(),
    repository,
    overview: {
      purpose: inferPurpose(root, docs, manifests),
      stack,
      runtime_surfaces: runtimeSurfaces
    },
    modules,
    documentation_drift: drift,
    risks,
    sources
  };
}

function repoInfo(root) {
  const branch = run("git", ["rev-parse", "--abbrev-ref", "HEAD"], root);
  const commit = run("git", ["rev-parse", "HEAD"], root);
  const dirty = run("git", ["status", "--short"], root);
  return {
    root: ".",
    branch: branch.ok ? branch.stdout.trim() : null,
    commit: commit.ok ? commit.stdout.trim() : null,
    dirty: dirty.ok ? dirty.stdout.trim().length > 0 : true
  };
}

function listFiles(root) {
  const git = run("git", ["ls-files", "--cached", "--others", "--exclude-standard"], root);
  const raw = git.ok && git.stdout.trim() ? git.stdout : run("rg", ["--files"], root).stdout;
  if (raw && raw.trim()) {
    return raw
      .split(/\r?\n/)
      .filter(Boolean)
      .filter(file => fs.existsSync(path.join(root, file)))
      .sort();
  }
  return walk(root).map(file => path.relative(root, file).split(path.sep).join("/")).sort();
}

function walk(dir) {
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".git")) continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...walk(abs));
    else if (entry.isFile()) result.push(abs);
  }
  return result;
}

function isIgnoredPath(file) {
  return /(^|\/)(node_modules|vendor|dist|build|coverage|target|\.next|\.nuxt|\.cache|reports|tmp|temp|__pycache__|\.git)(\/|$)/.test(file);
}

function isManifest(file) {
  return /(^|\/)(package(-lock)?\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|pyproject\.toml|requirements[^/]*\.txt|poetry\.lock|Cargo\.toml|go\.mod|pom\.xml|build\.gradle(\.kts)?|composer\.json|Gemfile|Dockerfile|docker-compose[^/]*\.ya?ml|.*\.csproj|.*\.sln)$/.test(file);
}

function detectStack(manifests, files) {
  const values = new Set();
  for (const file of manifests) {
    if (file.endsWith("package.json")) values.add("Node.js");
    if (file.endsWith("pyproject.toml") || /requirements.*\.txt$/.test(file)) values.add("Python");
    if (file.endsWith("Cargo.toml")) values.add("Rust");
    if (file.endsWith("go.mod")) values.add("Go");
    if (/pom\.xml|build\.gradle/.test(file)) values.add("Java/Kotlin");
    if (/docker-compose|Dockerfile/.test(file)) values.add("Docker");
  }
  if (files.some(file => file.endsWith(".ts") || file.endsWith(".tsx"))) values.add("TypeScript");
  if (files.some(file => file.endsWith(".sql"))) values.add("SQL");
  return [...values].sort();
}

function detectRuntimeSurfaces(root, files) {
  const surfaces = [];
  const packagePath = path.join(root, "package.json");
  if (fs.existsSync(packagePath)) {
    const pkg = JSON.parse(fs.readFileSync(packagePath, "utf8"));
    if (pkg.bin) surfaces.push({ name: "npm CLI", sources: [source("package.json", "manifest")] });
    for (const name of Object.keys(pkg.scripts || {}).sort()) {
      surfaces.push({ name: `npm script: ${name}`, sources: [source("package.json", "manifest")] });
    }
  }
  for (const file of files) {
    if (/docker-compose[^/]*\.ya?ml$/.test(file)) surfaces.push({ name: `compose: ${file}`, sources: [source(file, "config")] });
    if (/^workflows\/.*\.ya?ml$|^\.github\/workflows\/.*\.ya?ml$/.test(file)) surfaces.push({ name: `workflow: ${file}`, sources: [source(file, "config")] });
    if (/^scripts\/.*\.(sh|mjs|js|py|ts)$/.test(file)) surfaces.push({ name: `script: ${file}`, sources: [source(file, "code")] });
  }
  return surfaces.slice(0, 24);
}

function detectModules(root, files) {
  const groups = new Map();
  for (const file of files) {
    if (isIgnoredPath(file)) continue;
    const parts = file.split("/");
    const key = parts.length === 1 ? "." : parts[0];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(file);
  }
  return [...groups.entries()]
    .map(([name, moduleFiles]) => ({
      name: moduleName(name),
      purpose: inferModulePurpose(name, moduleFiles),
      entrypoints: moduleFiles.filter(isEntrypoint).slice(0, 8),
      depends_on: inferModuleDependencies(name, moduleFiles),
      contracts_or_storage: moduleFiles.filter(file => /\.(sql|proto|graphql|graphqls|json|ya?ml|toml)$/.test(file) || /schema|migration|contract/i.test(file)).slice(0, 8),
      confidence: "inferred",
      sources: moduleFiles.slice(0, 3).map(file => source(file, kindFor(file)))
    }))
    .sort((a, b) => moduleRank(b) - moduleRank(a) || a.name.localeCompare(b.name))
    .slice(0, 12);
}

function moduleName(name) {
  return name === "." ? "root files" : name;
}

function moduleRank(module) {
  return module.entrypoints.length * 4 + module.sources.length + module.contracts_or_storage.length * 2;
}

function inferModulePurpose(name, files) {
  const known = {
    bin: "CLI entrypoints and command dispatch.",
    cli: "CLI entrypoints and command dispatch.",
    src: "Application source code.",
    scripts: "Automation and agent-facing operational scripts.",
    skills: "Codex skills and reusable agent instructions.",
    docs: "Project documentation.",
    workflows: "CI and quality workflows.",
    test: "Automated tests.",
    tests: "Automated tests."
  };
  if (known[name]) return known[name];
  if (files.some(file => /docker-compose|Dockerfile/.test(file))) return "Containerized runtime or service configuration.";
  if (files.some(file => /migration|schema|\.sql$/i.test(file))) return "Database schema, migrations, or data contracts.";
  return `Top-level module containing ${files.length} tracked file${files.length === 1 ? "" : "s"}.`;
}

function isEntrypoint(file) {
  return /(^bin\/|^scripts\/|(^|\/)(main|index|server|app|cli)\.(js|ts|mjs|py|go|rs)$|Dockerfile|docker-compose|workflows\/.*\.ya?ml|\.github\/workflows\/.*\.ya?ml)/.test(file);
}

function inferModuleDependencies(name, files) {
  const deps = new Set();
  const joined = files.join("\n");
  if (name !== "skills" && joined.includes("skills/")) deps.add("skills");
  if (name !== "scripts" && joined.includes("scripts/")) deps.add("scripts");
  if (files.some(file => /package\.json|\.js$|\.mjs$|\.ts$/.test(file))) deps.add("Node.js runtime");
  if (files.some(file => /docker-compose|Dockerfile/.test(file))) deps.add("Docker");
  return [...deps].sort();
}

function inferPurpose(root, docs, manifests) {
  const packagePath = path.join(root, "package.json");
  if (fs.existsSync(packagePath)) {
    const pkg = JSON.parse(fs.readFileSync(packagePath, "utf8"));
    if (pkg.description) return { text: pkg.description, confidence: "confirmed", sources: [source("package.json", "manifest")] };
  }
  const readme = docs.find(file => /^readme(\.|$)/i.test(path.basename(file)));
  if (readme) {
    const firstText = fs.readFileSync(path.join(root, readme), "utf8").split(/\r?\n/).find(line => line.trim() && !line.startsWith("#"));
    if (firstText) return { text: firstText.trim(), confidence: "confirmed", sources: [source(readme, "doc")] };
  }
  if (manifests.length) return { text: "Purpose inferred from repository manifests and module layout.", confidence: "inferred", sources: manifests.slice(0, 3).map(file => source(file, "manifest")) };
  return { text: "Purpose unknown from static files.", confidence: "unknown", sources: [] };
}

function detectDocDrift(root, docs) {
  const stale = [];
  const unsupported = [];
  for (const doc of docs) {
    const content = fs.readFileSync(path.join(root, doc), "utf8");
    const dir = path.dirname(doc);
    const linkPattern = /\[[^\]]+\]\(([^)#][^)]+)\)/g;
    for (const match of content.matchAll(linkPattern)) {
      const target = match[1];
      if (/^[a-z]+:\/\//i.test(target)) continue;
      const clean = target.split("#")[0];
      const resolved = path.normalize(path.join(dir, clean)).split(path.sep).join("/");
      if (clean && !fs.existsSync(path.join(root, resolved))) {
        stale.push({ name: `Broken doc link: ${target}`, purpose: `Referenced from ${doc}`, confidence: "stale", sources: [source(doc, "doc")] });
      }
    }
    if (/\bTODO\b|\[TODO\]/.test(content)) {
      unsupported.push({ name: `Unresolved TODO in ${doc}`, purpose: "Documentation contains unfinished claim or placeholder.", confidence: "unsupported", sources: [source(doc, "doc")] });
    }
  }
  return { stale_claims: stale.slice(0, 20), unsupported_claims: unsupported.slice(0, 20), missing_docs: [] };
}

function detectRisks(files, docs, tests, modules) {
  const risks = [];
  if (!docs.some(file => /^readme(\.|$)/i.test(path.basename(file)))) risks.push({ name: "No README found", purpose: "Project purpose may be hard to infer for new agents.", confidence: "confirmed", sources: [] });
  if (!tests.length) risks.push({ name: "No tests detected", purpose: "Overview cannot confirm automated verification coverage.", confidence: "confirmed", sources: [] });
  if (modules.length > 12) risks.push({ name: "Module overview truncated", purpose: "More than 12 module groups were detected; dashboard shows the highest-signal groups.", confidence: "confirmed", sources: [] });
  if (files.some(file => file === "package.json") && !files.some(file => /package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?/.test(file))) {
    risks.push({ name: "No Node lockfile detected", purpose: "Dependency resolution may be less reproducible.", confidence: "confirmed", sources: [source("package.json", "manifest")] });
  }
  return risks;
}

function renderOverview({ jsonPath, templatePath, outPath }) {
  const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  const template = fs.readFileSync(templatePath, "utf8");
  if (!template.includes("__PROJECT_OVERVIEW_JSON__")) fail(`Template missing __PROJECT_OVERVIEW_JSON__: ${templatePath}`);
  const embedded = JSON.stringify(data).replace(/</g, "\\u003c");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, template.replace("__PROJECT_OVERVIEW_JSON__", embedded));
}

function validateOverview(jsonPath, htmlPath) {
  const issues = [];
  let data = null;
  try {
    data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  } catch (error) {
    issues.push(`Invalid JSON: ${error.message}`);
  }
  if (data) {
    if (data.schema_version !== "1.0") issues.push("schema_version must be 1.0");
    if (!Array.isArray(data.modules)) issues.push("modules must be an array");
    const root = repoRoot(process.cwd());
    for (const anchor of collectSources(data)) {
      if (anchor.path && !fs.existsSync(path.join(root, anchor.path))) issues.push(`Missing source path: ${anchor.path}`);
    }
  }
  try {
    const html = fs.readFileSync(htmlPath, "utf8");
    if (html.includes("__PROJECT_OVERVIEW_JSON__")) issues.push("HTML still contains template placeholder");
    if (!html.includes("project-overview-data")) issues.push("HTML missing embedded JSON script");
  } catch (error) {
    issues.push(`Invalid HTML file: ${error.message}`);
  }
  return { ok: issues.length === 0, issues };
}

function collectSources(value, out = []) {
  if (!value || typeof value !== "object") return out;
  if (Array.isArray(value)) {
    for (const item of value) collectSources(item, out);
    return out;
  }
  if (typeof value.path === "string" && typeof value.kind === "string") out.push(value);
  for (const child of Object.values(value)) collectSources(child, out);
  return out;
}

function defaultOverviewTemplate() {
  return path.join(repoRoot(process.cwd()), "skills", "build-codebase-overview", "assets", "project-overview-template.html");
}

function doctor(db) {
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type IN ('table', 'view') ORDER BY name").all().map(row => row.name);
  const missing = ["features", "behaviors", "edge_cases", "tests", "coverage_map", "docs_fts"].filter(table => !tables.includes(table));
  return {
    ok: missing.length === 0,
    path: db.path,
    missing_tables: missing,
    health: missing.length === 0 ? runNamedQuery(db, "documentation_health_summary", {}) : null
  };
}

function inTransaction(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function idFor(db, table, keyColumn, keyValue) {
  const row = db.prepare(`SELECT id FROM ${table} WHERE ${keyColumn} = $value`).get({ $value: keyValue });
  if (!row) fail(`Missing ${table}.${keyColumn}: ${keyValue}`);
  return row.id;
}

function scopedIdFor(db, table, keyColumn, keyValue, featureId) {
  const row = db.prepare(`SELECT id FROM ${table} WHERE ${keyColumn} = $value AND feature_id = $feature_id`).get({ $value: keyValue, $feature_id: featureId });
  if (!row) fail(`Missing ${table}.${keyColumn}: ${keyValue}`);
  return row.id;
}

function addEvent(db, eventType, featureId, details, sourceRef) {
  db.prepare("INSERT INTO doc_events (event_type, feature_id, details, source_ref) VALUES ($event_type, $feature_id, json($details), $source_ref)").run({
    $event_type: eventType,
    $feature_id: featureId,
    $details: stableJson(details || {}),
    $source_ref: sourceRef || null
  });
}

function writeJson(file, data) {
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

function print(value, asJson) {
  if (asJson) process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
  else if (typeof value === "string") process.stdout.write(`${value}\n`);
  else process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

function required(value, name) {
  if (value === undefined || value === null || value === "") fail(`Missing required value: ${name}`);
  return value;
}

function fail(message) {
  process.stderr.write(`entropyguard: ${message}\n`);
  process.exit(1);
}

function stableJson(value) {
  return JSON.stringify(value ?? null);
}

function asArray(value) {
  return Array.isArray(value) ? value : value ? [value] : [];
}

function parseKeyValues(input) {
  const result = {};
  const pattern = /([a-zA-Z0-9_-]+)=("[^"]*"|'[^']*'|[^\s]+)/g;
  for (const match of input.matchAll(pattern)) {
    result[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return result;
}

function slug(input) {
  return String(input).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-");
}

function source(file, kind) {
  return { path: file, line_start: 1, line_end: 1, kind };
}

function kindFor(file) {
  if (isManifest(file)) return "manifest";
  if (/\.(md|mdx|rst|adoc)$/i.test(file)) return "doc";
  if (/\.(ya?ml|toml|json|ini|env)$/i.test(file)) return "config";
  if (/\.(sql|graphql|graphqls|proto)$/i.test(file)) return "schema";
  if (/\b(test|spec)\b/i.test(file)) return "test";
  return "code";
}

function uniqueSources(sources) {
  const seen = new Set();
  return sources.filter(item => {
    const key = `${item.path}:${item.line_start}:${item.kind}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

main().catch(error => fail(error.message));
