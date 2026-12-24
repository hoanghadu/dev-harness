#!/bin/sh
# Ties a Codex review to one request and one state of the code. Read-only. See codex-evidence.mjs.
command -v node >/dev/null 2>&1 || { echo "node is required" >&2; exit 1; }
exec node "$(dirname "$0")/codex-evidence.mjs" "$@"
