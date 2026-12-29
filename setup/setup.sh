#!/usr/bin/env bash
# Run once by the repository owner, after the files are on the default branch.
set -euo pipefail
R=${1:?usage: bash setup/setup.sh OWNER/REPO}
cd "$(dirname "$0")"
gh api "repos/$R/contents/.github/workflows/code-guard.yml" --silent
read -rp "Change security settings of $R? [y/N] " a; [ "$a" = y ] || exit 1
gh api -X PUT "repos/$R/actions/permissions/workflow" -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false
gh api -X POST "repos/$R/rulesets" --input ruleset-branch.json --silent
gh api -X POST "repos/$R/rulesets" --input ruleset-tags.json --silent
echo "Done. Now configure the Actions policy (README_RU.md, section GitHub, step 3)."
