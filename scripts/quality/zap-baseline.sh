#!/bin/sh
set -eu

: "${TARGET_URL:?TARGET_URL is required}"

REPORT_DIR="${ZAP_REPORT_DIR:-/workspace/reports/zap}"
HTML_REPORT="${ZAP_HTML_REPORT:-$REPORT_DIR/baseline-report.html}"
MD_REPORT="${ZAP_MD_REPORT:-$REPORT_DIR/baseline-report.md}"
JSON_REPORT="${ZAP_JSON_REPORT:-$REPORT_DIR/baseline-report.json}"
MAX_SPIDER_MINS="${ZAP_MAX_SPIDER_MINS:-1}"
MAX_TOTAL_MINS="${ZAP_MAX_TOTAL_MINS:-10}"

mkdir -p "$REPORT_DIR"

set -- \
  zap-baseline.py \
  -t "$TARGET_URL" \
  -m "$MAX_SPIDER_MINS" \
  -T "$MAX_TOTAL_MINS" \
  -r "$HTML_REPORT" \
  -w "$MD_REPORT" \
  -J "$JSON_REPORT" \
  "$@"

if [ -n "${ZAP_CONFIG_FILE:-}" ]; then
  set -- "$@" -c "$ZAP_CONFIG_FILE"
fi

if [ -n "${ZAP_CONTEXT_FILE:-}" ]; then
  set -- "$@" -n "$ZAP_CONTEXT_FILE"
fi

if [ -n "${ZAP_USER:-}" ]; then
  set -- "$@" -U "$ZAP_USER"
fi

if [ "${ZAP_INCLUDE_AJAX_SPIDER:-false}" = "true" ]; then
  set -- "$@" -j
fi

if [ "${ZAP_INCLUDE_ALPHA_RULES:-false}" = "true" ]; then
  set -- "$@" -a
fi

if [ "${ZAP_WARN_ONLY:-false}" = "true" ]; then
  set -- "$@" -I
fi

exec "$@"
