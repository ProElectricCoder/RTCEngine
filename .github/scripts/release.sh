#!/usr/bin/env bash
# Releases v$ENGINE_VERSION if it does not exist yet: builds engine.min.js, sets the package.json version,
# commits both, then tags that commit. Notes come from the engine.js header.
set -euo pipefail
v=$(sed -n "s/^export const ENGINE_VERSION = '\([0-9.]*\)';.*/\1/p" engine.js)
[ -n "$v" ] || { echo "ENGINE_VERSION not found"; exit 1; }
grep -q "Chat Engine v$v\$" engine.js || { echo "header title does not say v$v"; exit 1; }
notes=$(awk -v v="v$v:" '$2==v{on=1} on && $2!=v && ($2 ~ /^v[0-9]+\./ || $1=="*/"){exit} on{sub(/^ \* ?/,""); print}' engine.js)
[ -n "$notes" ] || { echo "no changelog entry for v$v in the engine.js header"; exit 1; }
if [ "${1:-}" = "--notes" ]; then printf '%s\n' "$notes"; exit 0; fi
if gh release view "v$v" >/dev/null 2>&1; then echo "v$v already released"; exit 0; fi
npx -y esbuild@0.25.0 engine.js --minify --format=esm --outfile=engine.min.js \
	"--banner:js=/*! RTCEngine v$v | MIT License | Copyright (c) 2026 CodeQuasar */"
node --check engine.min.js
python3 .github/scripts/changelog.py
npm version "$v" --no-git-tag-version --allow-same-version >/dev/null
git add engine.min.js package.json CHANGELOG.md
if ! git diff --cached --quiet; then
	git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit -m "Build v$v"
	git push
fi
gh release create "v$v" engine.js engine.min.js engine.d.ts LICENSE --target "$(git rev-parse HEAD)" --title "v$v" --notes "$notes"
