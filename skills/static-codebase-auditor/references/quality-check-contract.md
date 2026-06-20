# quality_check Contract

## Goal

`quality_check` is an iterative AI-agent tool. It must run ZAP and Sonar, delete old temporary output from its own report directory, preserve raw scanner artifacts separately, and write minimal reports that contain only the problem and where it is.

The script should be deterministic, quiet by default, and safe to rerun while an agent is fixing findings.

## Command Interface

Preferred script path:

```bash
skills/static-codebase-auditor/scripts/quality_check.sh --all
skills/static-codebase-auditor/scripts/quality_check.sh --zap
skills/static-codebase-auditor/scripts/quality_check.sh --sonar
skills/static-codebase-auditor/scripts/quality_check.sh --all --no-fail
```

Environment:

```bash
TARGET_URL=http://host.docker.internal:3000
SONAR_TOKEN=...
SONAR_PROJECT_KEY=entropyguard
SONAR_PROJECT_NAME=EntropyGuard
SONAR_HOST_URL=http://127.0.0.1:9000
QUALITY_REPORT_DIR=reports/quality_check/latest
```

The script should always write reports before exiting, including when a scanner returns a non-zero status.

## Directory Layout

```text
reports/quality_check/latest/
  summary.json
  findings.jsonl
  findings.md
  raw/
    zap/
      baseline-report.json
      baseline-report.md
      baseline-report.html
    sonar/
      issues.json
      report-task.txt
      ce-task.json
```

On each run, delete only `reports/quality_check/latest` or the configured `QUALITY_REPORT_DIR`. Do not delete parent directories, historical archives, or unrelated reports.

## Existing Tool Wrappers

Use the repository wrappers when present:

```bash
TARGET_URL="$TARGET_URL" \
ZAP_REPORT_DIR=/workspace/reports/quality_check/latest/raw/zap \
ZAP_WARN_ONLY=true \
docker compose --profile zap run --rm zap-baseline
```

```bash
docker compose up -d sonarqube-db sonarqube

SONAR_TOKEN="$SONAR_TOKEN" \
SONAR_PROJECT_KEY="$SONAR_PROJECT_KEY" \
SONAR_PROJECT_NAME="${SONAR_PROJECT_NAME:-$SONAR_PROJECT_KEY}" \
docker compose --profile scanner run --rm sonar-scanner
```

After SonarScanner runs, read `.scannerwork/report-task.txt`, wait for the CE task through the Sonar API, then fetch unresolved issues:

```bash
curl -sf \
  -H "Authorization: Bearer $SONAR_TOKEN" \
  --get "$SONAR_HOST_URL/api/issues/search" \
  --data-urlencode "componentKeys=$SONAR_PROJECT_KEY" \
  --data-urlencode "resolved=false" \
  --data-urlencode "ps=500"
```

## Minimal JSONL Finding

Each line in `findings.jsonl` must be one issue:

```json
{"tool":"sonar","severity":"CRITICAL","rule":"typescript:S2245","issue":"Use a cryptographically secure random generator","location":"src/auth/token.ts:42","fingerprint":"sonar:typescript:S2245:src/auth/token.ts:42"}
```

Fields:

- `tool`: `zap` or `sonar`.
- `severity`: normalized scanner severity.
- `rule`: scanner rule ID.
- `issue`: short title.
- `location`: `path:line`, URL, route, or endpoint.
- `fingerprint`: stable dedupe key.
- `evidence`: optional short excerpt, redacted and capped.
- `remediation`: optional scanner remediation, capped.

## summary.json

```json
{
  "schema_version": "1.0",
  "generated_at": "2026-06-15T00:00:00.000Z",
  "target_url": "http://host.docker.internal:3000",
  "sonar_project_key": "entropyguard",
  "counts": {
    "zap": {"critical": 0, "high": 1, "medium": 3, "low": 0},
    "sonar": {"critical": 2, "high": 4, "medium": 10, "low": 3}
  },
  "report_files": {
    "findings_jsonl": "reports/quality_check/latest/findings.jsonl",
    "findings_md": "reports/quality_check/latest/findings.md"
  },
  "exit_code": 1
}
```

## Noise Removal

Remove or suppress before writing minimal reports:

- PASS, INFO, IGNORE, resolved, closed, accepted, and duplicate findings.
- Stack traces, Docker progress logs, scanner banners, telemetry, timing tables, and dependency download logs.
- Request and response bodies unless a short excerpt is required to identify the issue.
- Cookies, authorization headers, tokens, session IDs, API keys, and CSRF values.
- Timestamps and random IDs from fingerprints.
- Long remediation articles; keep at most one sentence or a URL if needed.

## Exit Codes

Recommended script exit codes:

- `0`: no findings at or above the fail threshold.
- `1`: findings at or above the fail threshold.
- `2`: preflight or configuration failure.
- `3`: scanner execution failed, but partial reports were written.

ZAP baseline can return `2` for warnings. The orchestrator must still finish Sonar and report generation before deciding its own exit code.

## Improvements

- Add `--fail-on critical|high|medium|low|none`, defaulting to `high`.
- Add `--max-findings N` to cap AI context while preserving raw files.
- Add `--format jsonl|md|both`, defaulting to both.
- Add a checked-in suppression file only if every suppression requires a rule, location, reason, owner, and expiry date.
- Export optional SARIF for GitHub code scanning, but keep JSONL as the agent's primary report.
- Include a preflight target readiness check for `TARGET_URL`.
