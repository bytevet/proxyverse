# Prepare this checkout for development and e2e tests, in the current shell:
#
#   source scripts/dev-env.sh
#
# Installs what's missing (npm packages, Firefox, geckodriver) and points the
# e2e suites at the browsers it finds. Safe to source again: a ready machine
# takes about a second. Works in cloud containers, where the Playwright and
# Mozilla download sites are blocked: Firefox comes from conda-forge there.

_pv_root="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")/.." && pwd)"
_pv_cache="${XDG_CACHE_HOME:-$HOME/.cache}/proxyverse-dev"

_pv_npm() {
  [ "$_pv_root/node_modules/.package-lock.json" -nt "$_pv_root/package-lock.json" ] && return
  echo "dev-env: installing npm packages"
  (cd "$_pv_root" && npm ci --ignore-scripts --no-audit --no-fund) || return
  touch "$_pv_root/node_modules/.package-lock.json"
}

# The Chromium of the locked Playwright version, else the container's own
_pv_chromium() {
  [ -n "$CHROMIUM_PATH" ] && return
  (cd "$_pv_root" && node -e '
    const { chromium } = require("@playwright/test");
    process.exit(require("fs").existsSync(chromium.executablePath()) ? 0 : 1)') && return
  if [ -x /opt/pw-browsers/chromium ]; then
    export CHROMIUM_PATH=/opt/pw-browsers/chromium
  else
    echo "dev-env: no Chromium found, run: npx playwright install chromium" >&2
    return 1
  fi
}

_pv_firefox() {
  command -v firefox >/dev/null && command -v geckodriver >/dev/null && return
  if [ "$(uname -sm)" != "Linux x86_64" ]; then
    echo "dev-env: Firefox or geckodriver isn't on PATH; Selenium will look for them" >&2
    return 0
  fi
  if [ ! -x "$_pv_cache/firefox/bin/geckodriver" ]; then
    echo "dev-env: installing Firefox and geckodriver from conda-forge"
    local pkg=micromamba-2.10.0-1.tar.bz2
    local sha=ac4e93e4e20c41525042e7c789efc6a3a615a954dfed52afebe83ddafe4199ad
    mkdir -p "$_pv_cache/micromamba" &&
      curl -fsSL -o "$_pv_cache/$pkg" "https://conda.anaconda.org/conda-forge/linux-64/$pkg" &&
      echo "$sha  $_pv_cache/$pkg" | sha256sum -c --quiet &&
      tar -xjf "$_pv_cache/$pkg" -C "$_pv_cache/micromamba" bin/micromamba &&
      "$_pv_cache/micromamba/bin/micromamba" create -y -q --no-rc \
        -r "$_pv_cache/micromamba" -p "$_pv_cache/firefox" \
        --override-channels -c conda-forge firefox geckodriver || return
  fi
  export PATH="$_pv_cache/firefox/bin:$PATH"
}

if _pv_npm && _pv_chromium && _pv_firefox; then
  echo "dev-env: ready (Chromium: ${CHROMIUM_PATH:-from Playwright}; Firefox: $(command -v firefox || echo "not on PATH"))"
else
  echo "dev-env: setup failed, see above" >&2
  false
fi
