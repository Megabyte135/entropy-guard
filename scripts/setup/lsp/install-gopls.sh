#!/usr/bin/env bash
set -euo pipefail

module="golang.org/x/tools/gopls"

if ! command -v go >/dev/null 2>&1; then
  echo "install-gopls: Go is required to install ${module}@latest" >&2
  echo "Install Go first: https://go.dev/doc/install" >&2
  exit 1
fi

go install "${module}@latest"

gobin="$(go env GOBIN 2>/dev/null || true)"
if [ -z "$gobin" ]; then
  gopath="$(go env GOPATH 2>/dev/null || true)"
  gobin="${gopath:-$HOME/go}/bin"
fi

if command -v gopls >/dev/null 2>&1; then
  echo "gopls installed: $(command -v gopls)"
elif [ -x "$gobin/gopls" ]; then
  echo "gopls installed: $gobin/gopls"
  echo "Add $gobin to PATH if your MCP client cannot find gopls." >&2
else
  echo "install-gopls: installation finished but gopls was not found in PATH or $gobin" >&2
  exit 1
fi
