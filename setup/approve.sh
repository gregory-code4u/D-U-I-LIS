#!/usr/bin/env bash
# Owner only. SHA = the full commit id that you have actually reviewed.
set -euo pipefail
PR=${1:?usage: bash setup/approve.sh PR_NUMBER SHA}
SHA=${2:?full 40-character SHA required}
[[ $SHA =~ ^[0-9a-f]{40}$ ]] || { echo "need a full SHA"; exit 1; }
[ -t 0 ] || { echo "run this yourself in a terminal"; exit 1; }
read -rp "Type the first 8 characters of the reviewed SHA: " c
[ "$c" = "${SHA:0:8}" ] || { echo "not approved"; exit 1; }
L="cg-ok-$SHA"
gh label create "$L" --force
gh pr edit "$PR" --remove-label "$L" >/dev/null 2>&1 || true
gh pr edit "$PR" --add-label "$L"
