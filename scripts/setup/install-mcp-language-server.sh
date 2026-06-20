#!/usr/bin/env bash
set -euo pipefail

repo="github.com/isaacphi/mcp-language-server"

if ! command -v go >/dev/null 2>&1; then
  echo "install-mcp-language-server: Go is required to install ${repo}@latest" >&2
  echo "Install Go first: https://go.dev/doc/install" >&2
  exit 1
fi

go install "${repo}@latest"

gobin="$(go env GOBIN 2>/dev/null || true)"
if [ -z "$gobin" ]; then
  gopath="$(go env GOPATH 2>/dev/null || true)"
  gobin="${gopath:-$HOME/go}/bin"
fi

if command -v mcp-language-server >/dev/null 2>&1; then
  echo "mcp-language-server installed: $(command -v mcp-language-server)"
elif [ -x "$gobin/mcp-language-server" ]; then
  echo "mcp-language-server installed: $gobin/mcp-language-server"
  echo "Add $gobin to PATH if your MCP client cannot find mcp-language-server." >&2
else
  echo "install-mcp-language-server: installation finished but mcp-language-server was not found in PATH or $gobin" >&2
  exit 1
fi
