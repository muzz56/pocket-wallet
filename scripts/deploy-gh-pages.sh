#!/usr/bin/env bash
# Export the Expo web build and publish dist/ to the gh-pages branch, which GitHub Pages serves.
# Uses whatever git credentials you already have for the origin remote.
set -euo pipefail

cd "$(dirname "$0")/.."
remote_url="$(git remote get-url origin)"
source_sha="$(git rev-parse --short HEAD)"
# Reuse this repo's commit identity so the deploy commit never picks up a global one.
author_name="$(git config user.name)"
author_email="$(git config user.email)"

npm run typecheck
rm -rf dist
npx expo export -p web   # experiments.baseUrl in app.json is /pocket-wallet
# Pages has no SPA fallback: serve the app for unknown paths so deep links work.
cp dist/index.html dist/404.html
# Skip Jekyll so the _expo/ folder is served.
touch dist/.nojekyll

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp -R dist/. "$tmp"
cd "$tmp"
git init -q -b gh-pages
git config user.name "$author_name"
git config user.email "$author_email"
git add -A
git commit -q -m "Deploy built site from ${source_sha}"
git push -f "$remote_url" gh-pages:gh-pages
echo "Published ${source_sha} to gh-pages"
