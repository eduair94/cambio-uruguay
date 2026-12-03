#!/usr/bin/env bash
#
# Deploy of the hosted MCP server (pm2 `currency-mcp`, mcp/, https://mcp.cambio-uruguay.com/mcp).
#
# Until 2026-12-03 the MCP deployed BY HAND (mcp/DEPLOY.md): a merged change to mcp/ reached
# production only when someone remembered to ssh in. scripts/deploy-backend.sh now calls this
# script at its end, after the `git pull`, so it always runs the copy that was just pulled.
#
# Same shape as the backend deploy, at the MCP's scale:
#   1. a fingerprint of what it builds (the git tree of mcp/ and the Node version): when it matches
#      the one of the live mcp/dist/ and the app is online there is nothing to do, which is what
#      happens on almost every deploy (the automerge dispatches the deploy for every PR);
#   2. npm install + tsc into mcp/dist_staging, so the live dist/ keeps serving while it compiles;
#   3. sanity check of the candidate, then swap dist_staging -> dist (the old one kept as dist_prev);
#   4. reload currency-mcp and check /health; if it does not answer, the previous build goes back
#      and the deploy fails loudly instead of leaving the endpoint down.
#
# It never touches the API or the jobs, and a failure here exits non-zero AFTER the backend is
# already deployed: the workflow goes red and the live MCP keeps its previous build.
#
# Usage (on the server, normally from deploy-backend.sh): bash scripts/deploy-mcp.sh [--force]
#
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MCP_DIR="$REPO_DIR/mcp"
PM2_NAME="currency-mcp"
STAGING="$MCP_DIR/dist_staging"
PREV="$MCP_DIR/dist_prev"
BUILD_STAMP=".build-fingerprint"
HEALTH_URL="${MCP_HEALTH_URL:-http://127.0.0.1:8788/health}"

log() { printf '\n\033[1;35m[deploy-mcp]\033[0m %s\n' "$*"; }

FORCE_BUILD=0
for arg in "$@"; do
  if [ "$arg" = "--force" ]; then FORCE_BUILD=1; fi
done

LOW_PRIORITY=(nice -n 10)
if command -v ionice >/dev/null 2>&1; then
  LOW_PRIORITY+=(ionice -c2 -n7)
fi

mcp_fingerprint() {
  local tree node_version
  command -v sha256sum >/dev/null 2>&1 || return 0
  tree="$(git -C "$REPO_DIR" rev-parse HEAD:mcp 2>/dev/null)" || return 0
  node_version="$(node --version 2>/dev/null)" || return 0
  printf 'mcp=%s node=%s\n' "$tree" "$node_version" | sha256sum | cut -d' ' -f1
}

mcp_online() {
  pm2 jlist 2>/dev/null | PM2_APP_NAME="$PM2_NAME" node -e '
    let raw = "";
    process.stdin.on("data", (d) => (raw += d)).on("end", () => {
      try {
        const procs = JSON.parse(raw || "[]").filter((p) => p.name === process.env.PM2_APP_NAME);
        process.exit(procs.length && procs.every((p) => p.pm2_env && p.pm2_env.status === "online") ? 0 : 1);
      } catch (e) {
        process.exit(1);
      }
    });
  '
}

healthy() {
  local attempt
  for attempt in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
    if curl -fsS --max-time 3 "$HEALTH_URL" >/dev/null 2>&1; then return 0; fi
    sleep 2
  done
  return 1
}

restart_mcp() {
  cd "$REPO_DIR"
  if pm2 describe "$PM2_NAME" >/dev/null 2>&1; then
    pm2 reload ecosystem.config.js --only "$PM2_NAME" --update-env
  else
    pm2 start ecosystem.config.js --only "$PM2_NAME"
  fi
}

FINGERPRINT="$(mcp_fingerprint || true)"
LIVE_FINGERPRINT="$(cat "$MCP_DIR/dist/$BUILD_STAMP" 2>/dev/null || true)"
if [ "$FORCE_BUILD" != "1" ] && [ -n "$FINGERPRINT" ] && [ "$FINGERPRINT" = "$LIVE_FINGERPRINT" ] &&
  [ -f "$MCP_DIR/dist/index.js" ] && mcp_online; then
  log "MCP sin cambios respecto del dist/ vivo (huella ${FINGERPRINT:0:12}) y online; nada que hacer."
  exit 0
fi

log "Instalando dependencias del MCP…"
cd "$MCP_DIR"
# npm install, not npm ci: mcp/package-lock.json is gitignored. It can rewrite package.json
# (key order); the tracked file goes back right after so the next `git pull --ff-only` is not blocked.
"${LOW_PRIORITY[@]}" npm install --no-audit --no-fund
git -C "$REPO_DIR" checkout -- mcp/package.json 2>/dev/null || true

log "Compilando en $STAGING (el dist/ vivo sigue sirviendo)…"
rm -rf "$STAGING"
"${LOW_PRIORITY[@]}" npx tsc -p tsconfig.json --outDir "$STAGING"
if [ ! -f "$STAGING/index.js" ] || [ ! -f "$STAGING/server.js" ]; then
  echo "[deploy-mcp] build incompleto ($STAGING/index.js o server.js faltan); el MCP vivo no se tocó." >&2
  exit 1
fi
if [ -n "$FINGERPRINT" ]; then
  printf '%s\n' "$FINGERPRINT" >"$STAGING/$BUILD_STAMP"
fi

log "Cambiando el build y recargando $PM2_NAME…"
rm -rf "$PREV"
if [ -d "$MCP_DIR/dist" ]; then mv "$MCP_DIR/dist" "$PREV"; fi
mv "$STAGING" "$MCP_DIR/dist"
restart_mcp

if ! healthy; then
  echo "[deploy-mcp] $PM2_NAME no contesta $HEALTH_URL con el build nuevo; se vuelve al anterior." >&2
  if [ -d "$PREV" ]; then
    rm -rf "$MCP_DIR/dist"
    mv "$PREV" "$MCP_DIR/dist"
    # Sin huella: el próximo deploy vuelve a intentar con el código de ese momento.
    rm -f "$MCP_DIR/dist/$BUILD_STAMP"
    restart_mcp || true
  fi
  exit 1
fi

rm -rf "$PREV"
log "MCP desplegado: $(curl -fsS --max-time 3 "$HEALTH_URL" 2>/dev/null || echo 'sin respuesta')"
