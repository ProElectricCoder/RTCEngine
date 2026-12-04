#!/usr/bin/env bash
# Creates GitHub release v$ENGINE_VERSION if it does not exist yet. Notes come from the engine.js header.
set -euo pipefail
v=$(sed -n "s/^export const ENGINE_VERSION = '\([0-9.]*\)';.*/\1/p" engine.js)
[ -n "$v" ] || { echo "ENGINE_VERSION not found"; exit 1; }
grep -q "Chat Engine v$v\$" engine.js || { echo "header title does not say v$v"; exit 1; }
notes=$(awk -v v="v$v:" '$2==v{on=1} on && $2!=v && ($2 ~ /^v[0-9]+\./ || $1=="*/"){exit} on{sub(/^ \* ?/,""); print}' engine.js)
[ -n "$notes" ] || { echo "no changelog entry for v$v in the engine.js header"; exit 1; }
if [ "${1:-}" = "--notes" ]; then printf '%s\n' "$notes"; exit 0; fi
if gh release view "v$v" >/dev/null 2>&1; then echo "v$v already released"; exit 0; fi
gh release create "v$v" engine.js LICENSE --target "$GITHUB_SHA" --title "v$v" --notes "$notes"
