#!/usr/bin/env bash
set -u

MODE="all"
NO_FAIL="false"
FAIL_ON="${QUALITY_FAIL_ON:-high}"
MAX_FINDINGS="${QUALITY_MAX_FINDINGS:-200}"
REPORT_DIR="${QUALITY_REPORT_DIR:-reports/quality_check/latest}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
STARTED_AT="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --all) MODE="all" ;;
    --zap) MODE="zap" ;;
    --sonar) MODE="sonar" ;;
    --no-fail) NO_FAIL="true" ;;
    --fail-on) FAIL_ON="${2:?--fail-on requires a value}"; shift ;;
    --max-findings) MAX_FINDINGS="${2:?--max-findings requires a value}"; shift ;;
    --report-dir) REPORT_DIR="${2:?--report-dir requires a value}"; shift ;;
    -h|--help)
      cat <<'USAGE'
Usage:
  skills/static-codebase-auditor/scripts/quality_check.sh --all
  skills/static-codebase-auditor/scripts/quality_check.sh --zap --no-fail
  skills/static-codebase-auditor/scripts/quality_check.sh --sonar --fail-on critical

Writes reports/quality_check/latest/{summary.json,findings.jsonl,findings.md}.
USAGE
      exit 0
      ;;
    *) echo "quality_check: unknown argument: $1" >&2; exit 2 ;;
  esac
  shift
done

cd "$ROOT"

RAW_DIR="$REPORT_DIR/raw"
ZAP_RAW_DIR="$RAW_DIR/zap"
SONAR_RAW_DIR="$RAW_DIR/sonar"
TMP_DIR="$REPORT_DIR/tmp"
FINDINGS_JSONL="$REPORT_DIR/findings.jsonl"
FINDINGS_MD="$REPORT_DIR/findings.md"
SUMMARY_JSON="$REPORT_DIR/summary.json"
RUN_STATUS="$REPORT_DIR/run-status.jsonl"

rm -rf "$REPORT_DIR"
mkdir -p "$ZAP_RAW_DIR" "$SONAR_RAW_DIR" "$TMP_DIR"
: > "$FINDINGS_JSONL"
: > "$RUN_STATUS"

record_status() {
  local tool="$1"
  local status="$2"
  local message="$3"
  jq -cn --arg tool "$tool" --arg status "$status" --arg message "$message" \
    '{tool:$tool,status:$status,message:$message}' >> "$RUN_STATUS" 2>/dev/null || true
}

has_command() {
  command -v "$1" >/dev/null 2>&1
}

needs_zap() {
  [ "$MODE" = "all" ] || [ "$MODE" = "zap" ]
}

needs_sonar() {
  [ "$MODE" = "all" ] || [ "$MODE" = "sonar" ]
}

preflight_failed="false"
for command_name in jq docker curl; do
  if ! has_command "$command_name"; then
    record_status "preflight" "failed" "missing command: $command_name"
    preflight_failed="true"
  fi
done

if has_command docker && ! docker compose version >/dev/null 2>&1; then
  record_status "preflight" "failed" "docker compose is unavailable"
  preflight_failed="true"
fi

if needs_zap && [ -z "${TARGET_URL:-}" ]; then
  record_status "zap" "skipped" "TARGET_URL is required"
  preflight_failed="true"
fi

if needs_sonar && { [ -z "${SONAR_TOKEN:-}" ] || [ -z "${SONAR_PROJECT_KEY:-}" ]; }; then
  record_status "sonar" "skipped" "SONAR_TOKEN and SONAR_PROJECT_KEY are required"
  preflight_failed="true"
fi

run_zap() {
  if ! needs_zap || [ "$preflight_failed" = "true" ]; then
    return 0
  fi

  set +e
  TARGET_URL="$TARGET_URL" \
  ZAP_REPORT_DIR="/workspace/$ZAP_RAW_DIR" \
  ZAP_WARN_ONLY="${ZAP_WARN_ONLY:-true}" \
  docker compose --profile zap run --rm zap-baseline > "$TMP_DIR/zap.log" 2>&1
  local exit_code=$?
  set -e

  if [ "$exit_code" -eq 0 ] || [ "$exit_code" -eq 1 ] || [ "$exit_code" -eq 2 ]; then
    record_status "zap" "completed" "zap baseline exit code $exit_code"
  else
    record_status "zap" "failed" "zap baseline exit code $exit_code"
  fi

  normalize_zap
}

normalize_zap() {
  local report="$ZAP_RAW_DIR/baseline-report.json"
  if [ ! -s "$report" ]; then
    record_status "zap" "missing_report" "ZAP JSON report not found"
    return 0
  fi

  jq -c '
    def sev:
      (.riskdesc // .risk // "INFO")
      | ascii_upcase
      | if test("HIGH") then "high"
        elif test("MEDIUM|WARN") then "medium"
        elif test("LOW") then "low"
        else "info" end;
    [(.site // [])[]? as $site
      | ($site.alerts // [])[]?
      | select((sev) != "info")
      | (.instances // [{}])[]? as $instance
      | {
          tool: "zap",
          severity: sev,
          rule: ((.pluginid // .alertRef // .alert // "unknown") | tostring),
          issue: (.alert // .name // "ZAP finding"),
          location: (((($instance.method // "GET") | tostring) + " " + (($instance.uri // $site."@name" // "") | tostring)) | sub("[[:space:]]+$"; "")),
          evidence: (($instance.evidence // "") | tostring | .[0:240]),
          remediation: ((.solution // "") | tostring | gsub("[\\r\\n]+"; " ") | .[0:240]),
          fingerprint: ("zap:" + ((.pluginid // .alertRef // .alert // "unknown") | tostring) + ":" + (($instance.uri // $site."@name" // "") | tostring))
        }]
    | unique_by(.fingerprint)
    | .[]' "$report" >> "$FINDINGS_JSONL"
}

run_sonar() {
  if ! needs_sonar || [ "$preflight_failed" = "true" ]; then
    return 0
  fi

  local host_url="${SONAR_HOST_URL:-http://127.0.0.1:9000}"
  set +e
  docker compose up -d sonarqube-db sonarqube > "$TMP_DIR/sonar-up.log" 2>&1
  local up_code=$?
  set -e
  if [ "$up_code" -ne 0 ]; then
    record_status "sonar" "failed" "failed to start SonarQube"
    return 0
  fi

  wait_for_sonar "$host_url"

  set +e
  SONAR_TOKEN="$SONAR_TOKEN" \
  SONAR_PROJECT_KEY="$SONAR_PROJECT_KEY" \
  SONAR_PROJECT_NAME="${SONAR_PROJECT_NAME:-$SONAR_PROJECT_KEY}" \
  docker compose --profile scanner run --rm sonar-scanner > "$TMP_DIR/sonar-scanner.log" 2>&1
  local scan_code=$?
  set -e

  if [ -f ".scannerwork/report-task.txt" ]; then
    cp ".scannerwork/report-task.txt" "$SONAR_RAW_DIR/report-task.txt"
    wait_for_sonar_task "$host_url" || true
  fi

  fetch_sonar_issues "$host_url" || true
  if [ "$scan_code" -eq 0 ]; then
    record_status "sonar" "completed" "sonar scanner completed"
  else
    record_status "sonar" "failed" "sonar scanner exit code $scan_code"
  fi
  normalize_sonar
}

wait_for_sonar() {
  local host_url="$1"
  local attempts=60
  while [ "$attempts" -gt 0 ]; do
    if curl -fsS "$host_url/api/system/status" > "$TMP_DIR/sonar-status.json" 2>/dev/null; then
      if jq -e '.status == "UP"' "$TMP_DIR/sonar-status.json" >/dev/null 2>&1; then
        return 0
      fi
    fi
    attempts=$((attempts - 1))
    sleep 2
  done
  record_status "sonar" "warning" "SonarQube readiness check timed out"
  return 1
}

wait_for_sonar_task() {
  local host_url="$1"
  local ce_task_id
  ce_task_id="$(awk -F= '$1 == "ceTaskId" {print $2}' "$SONAR_RAW_DIR/report-task.txt" | tail -n 1)"
  [ -n "$ce_task_id" ] || return 1
  local attempts=60
  while [ "$attempts" -gt 0 ]; do
    curl -fsS -H "Authorization: Bearer $SONAR_TOKEN" \
      "$host_url/api/ce/task?id=$ce_task_id" > "$SONAR_RAW_DIR/ce-task.json" 2>/dev/null || true
    if jq -e '.task.status == "SUCCESS" or .task.status == "FAILED" or .task.status == "CANCELED"' "$SONAR_RAW_DIR/ce-task.json" >/dev/null 2>&1; then
      return 0
    fi
    attempts=$((attempts - 1))
    sleep 2
  done
  return 1
}

fetch_sonar_issues() {
  local host_url="$1"
  curl -fsS -H "Authorization: Bearer $SONAR_TOKEN" \
    --get "$host_url/api/issues/search" \
    --data-urlencode "componentKeys=$SONAR_PROJECT_KEY" \
    --data-urlencode "resolved=false" \
    --data-urlencode "ps=500" > "$SONAR_RAW_DIR/issues.json"
}

normalize_sonar() {
  local report="$SONAR_RAW_DIR/issues.json"
  if [ ! -s "$report" ]; then
    record_status "sonar" "missing_report" "Sonar issues report not found"
    return 0
  fi

  jq -c '
    def sev:
      (.severity // .impactSeverity // "INFO")
      | ascii_upcase
      | if . == "BLOCKER" or . == "CRITICAL" then "critical"
        elif . == "MAJOR" or . == "HIGH" then "high"
        elif . == "MINOR" or . == "MEDIUM" then "medium"
        elif . == "INFO" then "info"
        else ascii_downcase end;
    [(.issues // [])[]?
      | select((.status // "OPEN") != "RESOLVED")
      | select((sev) != "info")
      | {
          tool: "sonar",
          severity: sev,
          rule: ((.rule // "unknown") | tostring),
          issue: ((.message // "Sonar finding") | tostring | gsub("[\\r\\n]+"; " ")),
          location: (((.component // "") | sub("^[^:]+:"; "")) + ":" + (((.line // .textRange.startLine // 1) | tostring))),
          fingerprint: ("sonar:" + ((.rule // "unknown") | tostring) + ":" + ((.component // "") | tostring) + ":" + (((.line // .textRange.startLine // 1) | tostring)))
        }]
    | unique_by(.fingerprint)
    | .[]' "$report" >> "$FINDINGS_JSONL"
}

severity_rank() {
  case "$1" in
    critical) echo 4 ;;
    high) echo 3 ;;
    medium) echo 2 ;;
    low) echo 1 ;;
    none) echo 99 ;;
    *) echo 3 ;;
  esac
}

write_reports() {
  local threshold
  threshold="$(severity_rank "$FAIL_ON")"
  local sorted="$TMP_DIR/findings.sorted.jsonl"
  if [ -s "$FINDINGS_JSONL" ]; then
    jq -sc --argjson max "$MAX_FINDINGS" '
      def rank: if .severity == "critical" then 0 elif .severity == "high" then 1 elif .severity == "medium" then 2 elif .severity == "low" then 3 else 4 end;
      sort_by(rank, .tool, .rule, .location) | .[:$max] | .[]
    ' "$FINDINGS_JSONL" > "$sorted"
    mv "$sorted" "$FINDINGS_JSONL"
  fi

  local fail_count=0
  if [ -s "$FINDINGS_JSONL" ] && [ "$FAIL_ON" != "none" ]; then
    fail_count="$(jq -s --argjson threshold "$threshold" '
      def rank: if .severity == "critical" then 4 elif .severity == "high" then 3 elif .severity == "medium" then 2 elif .severity == "low" then 1 else 0 end;
      map(select(rank >= $threshold)) | length
    ' "$FINDINGS_JSONL")"
  fi

  jq -n \
    --arg schema_version "1.0" \
    --arg generated_at "$STARTED_AT" \
    --arg mode "$MODE" \
    --arg target_url "${TARGET_URL:-}" \
    --arg sonar_project_key "${SONAR_PROJECT_KEY:-}" \
    --arg fail_on "$FAIL_ON" \
    --arg findings_jsonl "$FINDINGS_JSONL" \
    --arg findings_md "$FINDINGS_MD" \
    --slurpfile findings "$FINDINGS_JSONL" \
    --slurpfile statuses "$RUN_STATUS" \
    --argjson fail_count "$fail_count" '
      def count_for($tool; $severity): ($findings | map(select(.tool == $tool and .severity == $severity)) | length);
      {
        schema_version: $schema_version,
        generated_at: $generated_at,
        mode: $mode,
        target_url: $target_url,
        sonar_project_key: $sonar_project_key,
        fail_on: $fail_on,
        counts: {
          zap: {critical: count_for("zap"; "critical"), high: count_for("zap"; "high"), medium: count_for("zap"; "medium"), low: count_for("zap"; "low")},
          sonar: {critical: count_for("sonar"; "critical"), high: count_for("sonar"; "high"), medium: count_for("sonar"; "medium"), low: count_for("sonar"; "low")}
        },
        statuses: $statuses,
        report_files: {findings_jsonl: $findings_jsonl, findings_md: $findings_md},
        fail_count: $fail_count
      }' > "$SUMMARY_JSON"

  {
    echo "# quality_check"
    echo
    echo "mode: $MODE"
    [ -n "${TARGET_URL:-}" ] && echo "target: $TARGET_URL"
    [ -n "${SONAR_PROJECT_KEY:-}" ] && echo "sonar_project: $SONAR_PROJECT_KEY"
    echo "fail_on: $FAIL_ON"
    echo
    jq -r '.counts | "findings: zap=(c:\(.zap.critical) h:\(.zap.high) m:\(.zap.medium) l:\(.zap.low)) sonar=(c:\(.sonar.critical) h:\(.sonar.high) m:\(.sonar.medium) l:\(.sonar.low))"' "$SUMMARY_JSON"
    echo
    if jq -e '.statuses | length > 0' "$SUMMARY_JSON" >/dev/null; then
      echo "statuses:"
      jq -r '.statuses[] | "- [\(.tool)][\(.status)] \(.message)"' "$SUMMARY_JSON"
      echo
    fi
    if [ -s "$FINDINGS_JSONL" ]; then
      jq -r 'to_entries[] | "\(.key + 1). [\(.value.tool)][\(.value.severity)][\(.value.rule)] \(.value.issue)\n   Location: \(.value.location)"' < <(jq -s '.' "$FINDINGS_JSONL")
    else
      echo "No findings."
    fi
  } > "$FINDINGS_MD"

  if [ "$preflight_failed" = "true" ]; then
    return 2
  fi
  if [ "$fail_count" -gt 0 ] && [ "$NO_FAIL" != "true" ]; then
    return 1
  fi
  return 0
}

set -e
run_zap
run_sonar
write_reports
exit_code=$?
if [ "$NO_FAIL" = "true" ] && [ "$exit_code" -eq 1 ]; then
  exit 0
fi
exit "$exit_code"
