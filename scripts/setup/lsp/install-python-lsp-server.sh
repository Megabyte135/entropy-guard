#!/usr/bin/env bash
set -euo pipefail

python_bin="${PYTHON_BIN:-}"
if [ -z "$python_bin" ]; then
  if command -v python3 >/dev/null 2>&1; then
    python_bin="python3"
  elif command -v python >/dev/null 2>&1; then
    python_bin="python"
  else
    echo "install-python-lsp-server: Python is required" >&2
    echo "Install Python first: https://www.python.org/downloads/" >&2
    exit 1
  fi
fi

venv_dir="${ENTROPYGUARD_PYLSP_VENV:-$HOME/.local/share/entropyguard/lsp/python-lsp-server}"

if ! "$python_bin" -m venv "$venv_dir"; then
  echo "install-python-lsp-server: failed to create venv at $venv_dir" >&2
  echo "Install the Python venv module for your distribution and retry." >&2
  exit 1
fi

"$venv_dir/bin/python" -m pip install --upgrade pip setuptools wheel
"$venv_dir/bin/python" -m pip install --upgrade "python-lsp-server[all]"

user_bin="$HOME/.local/bin"
link_path="$user_bin/pylsp"

if command -v pylsp >/dev/null 2>&1; then
  echo "pylsp installed: $(command -v pylsp)"
elif [ ! -e "$link_path" ] || [ -L "$link_path" ]; then
  mkdir -p "$user_bin"
  ln -sfn "$venv_dir/bin/pylsp" "$link_path"
  echo "pylsp installed: $link_path"
  echo "Add $user_bin to PATH if your MCP client cannot find pylsp." >&2
elif [ -x "$venv_dir/bin/pylsp" ]; then
  echo "pylsp installed: $venv_dir/bin/pylsp"
  echo "$link_path already exists and is not a symlink; add $venv_dir/bin to PATH if your MCP client cannot find pylsp." >&2
else
  echo "install-python-lsp-server: installation finished but pylsp was not found" >&2
  exit 1
fi
