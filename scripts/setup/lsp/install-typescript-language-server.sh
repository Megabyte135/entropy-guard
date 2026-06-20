#!/usr/bin/env bash
set -euo pipefail

if ! command -v npm >/dev/null 2>&1; then
  echo "install-typescript-language-server: npm is required" >&2
  echo "Install Node.js/npm first: https://nodejs.org/" >&2
  exit 1
fi

npm install -g typescript typescript-language-server

if command -v typescript-language-server >/dev/null 2>&1; then
  echo "typescript-language-server installed: $(command -v typescript-language-server)"
else
  npm_bin="$(npm bin -g 2>/dev/null || true)"
  echo "install-typescript-language-server: installation finished but typescript-language-server was not found in PATH" >&2
  if [ -n "$npm_bin" ]; then
    echo "Add $npm_bin to PATH if your MCP client cannot find typescript-language-server." >&2
  fi
  exit 1
fi
