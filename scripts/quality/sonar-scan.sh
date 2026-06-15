#!/bin/sh
set -eu

: "${SONAR_TOKEN:?SONAR_TOKEN is required}"
: "${SONAR_PROJECT_KEY:?SONAR_PROJECT_KEY is required}"

SONAR_HOST_URL="${SONAR_HOST_URL:-http://sonarqube:9000}"
SONAR_PROJECT_NAME="${SONAR_PROJECT_NAME:-$SONAR_PROJECT_KEY}"
SONAR_PROJECT_BASEDIR="${SONAR_PROJECT_BASEDIR:-/workspace}"
SONAR_SOURCES="${SONAR_SOURCES:-.}"

set -- \
  sonar-scanner \
  -Dsonar.projectKey="$SONAR_PROJECT_KEY" \
  -Dsonar.projectName="$SONAR_PROJECT_NAME" \
  -Dsonar.projectBaseDir="$SONAR_PROJECT_BASEDIR" \
  -Dsonar.sources="$SONAR_SOURCES" \
  -Dsonar.host.url="$SONAR_HOST_URL" \
  -Dsonar.token="$SONAR_TOKEN" \
  "$@"

if [ -n "${SONAR_PROJECT_VERSION:-}" ]; then
  set -- "$@" "-Dsonar.projectVersion=$SONAR_PROJECT_VERSION"
fi

exec "$@"
