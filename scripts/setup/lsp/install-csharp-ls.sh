#!/usr/bin/env bash
set -euo pipefail

package="csharp-ls"

if ! command -v dotnet >/dev/null 2>&1; then
  echo "install-csharp-ls: .NET SDK is required to install ${package}" >&2
  echo "Install the .NET SDK first: https://dotnet.microsoft.com/download" >&2
  exit 1
fi

if dotnet tool list --global | awk 'NR > 2 {print $1}' | grep -qx "$package"; then
  dotnet tool update --global "$package"
else
  dotnet tool install --global "$package"
fi

tool_path="$HOME/.dotnet/tools/csharp-ls"
if command -v csharp-ls >/dev/null 2>&1; then
  echo "csharp-ls installed: $(command -v csharp-ls)"
elif [ -x "$tool_path" ]; then
  echo "csharp-ls installed: $tool_path"
  echo "Add $HOME/.dotnet/tools to PATH if your MCP client cannot find csharp-ls." >&2
else
  echo "install-csharp-ls: installation finished but csharp-ls was not found" >&2
  exit 1
fi
