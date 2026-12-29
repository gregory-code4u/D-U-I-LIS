#!/usr/bin/env bash
# Non-destructive check: verifies that the current directory cannot be written to.
# Run INSIDE the intended read-only container, from the project root.
set -euo pipefail
TARGET=${1:-.}
[ -d "$TARGET" ] || { echo "ERROR: directory not found: $TARGET" >&2; exit 2; }
PROBE="$TARGET/.code-guard-write-test-$$"
if ( umask 077; : > "$PROBE" ) 2>/dev/null; then
  rm -f -- "$PROBE"
  echo "FAIL: directory is writable. Do not give an AI agent access to this environment."
  exit 1
else
  echo "PASS: write probe was denied. This checks only this path in this environment."
fi
