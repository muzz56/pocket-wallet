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
# Pages has no SPA fallback. Give each fixed route its own copy of the app so a
# reload there returns 200, and use 404.html as the catch-all (e.g. /asset/<coin>,
# /demo/tx/<id>), which loads the same app and lets the router read the URL.
for route in markets alerts settings lot alert csv \
  demo demo/activity demo/cash demo/business demo/settings demo/trade demo/send demo/receive \
  demo/scan demo/cash-transfer demo/pay-merchant \
  demo/coin/NVA demo/coin/LMN demo/coin/ORB demo/coin/EMB demo/coin/PUSD \
  asset/bitcoin asset/ethereum asset/solana asset/chainlink asset/usd-coin asset/dogecoin asset/cardano asset/avalanche-2; do
  mkdir -p "dist/$route"
  cp dist/index.html "dist/$route/index.html"
  # Pages serves /<route> from <route>.html directly; without it, /markets
  # costs a 301 to /markets/ before anything loads.
  cp dist/index.html "dist/$route.html"
done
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
