#!/usr/bin/env bash
#
# Zero-downtime deploy for the cambio-uruguay root Express backend (pm2 cluster,
# 2 instances of currency-server) plus the other root-scoped pm2 jobs.
#
# Why this exists: until now the backend deployed BY HAND on the VPS (ssh in,
# git pull, npm install, npm run build, pm2 restart) — a stale `dist/` has
# silently broken scrapers in production before (memory/backend-deploy-dist.md).
# This mirrors app/scripts/deploy.sh's zero-downtime shape:
#   1. its own flock so two backend deploys can never race EACH OTHER,
#   2. discard the tracked churn `npm install` leaves behind, then ff-only pull
#      (same fix app/scripts/deploy.sh applies for app/package-lock.json — see
#      the note on that step below for why it's currently a defensive no-op
#      here rather than a proven bug),
#   3. build into a STAGING dir (dist_staging) so the live dist/ keeps serving
#      requests, untouched, while tsc compiles,
#   4. sanity-check the staging build has real entry points before touching
#      anything live — a failed build must NEVER take the API down,
#   5. atomically swap dist_staging into dist,
#   6. `pm2 reload` currency-server (rolling, now that it's cluster mode — see
#      ecosystem.config.js) so instances cycle one at a time and the API never
#      502s,
#   7. start any OTHER root-scoped pm2 app declared in ecosystem.config.js that
#      isn't registered yet (currency-aduana is brand new and has never been
#      started on the server) — apps already running are left exactly as they
#      are; the bots/ apps (own cwd, own build) are out of scope,
#   8. `pm2 save` so the process list survives a reboot,
#   9. hand over to scripts/deploy-mcp.sh, which builds and reloads the MCP (mcp/) only when its
#      own fingerprint changed (since 2026-12-03; before, the MCP deployed by hand).
#
# IMPORTANT — the build happens HERE, on the server, not in CI. `npm run build`
# (tsc -p tsconfig.production.json) needs sheet_key.json — gitignored Google
# Sheets credentials that exist only on the VPS. Putting that credential in a
# GitHub secret so CI could build instead would be worse than building here.
#
# Race note: this script's flock only serializes backend deploys against EACH
# OTHER (e.g. two pushes to main close together). It does NOT by itself stop
# this script and app/scripts/deploy.sh from touching the same git tree at the
# same time — they intentionally hold DIFFERENT lock files (see LOCK below), so
# flock alone cannot provide that mutual exclusion. That guarantee instead comes
# from .github/workflows/deploy.yml sequencing the two deploy jobs (the app's
# `deploy` job `needs` the backend one) so their SSH sessions never overlap.
#
# Usage (on the server): cd /root/cambio-uruguay && bash scripts/deploy-backend.sh
#
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"   # repo root
PM2_NAME="currency-server"
# Root-scoped pm2 apps only (no `cwd` override to ./mcp or ./bots in
# ecosystem.config.js — those are a separate deploy surface, out of scope here).
# currency-server is handled separately below (reload, not a plain start-if-missing).
OTHER_APPS=(currency-sync currency-aduana currency-aduana-daily currency-sheet currency-banks-news currency-figures currency-costs currency-financing currency-bcu-rates currency-bcu-registry currency-lrm currency-ine-rents currency-loans currency-loan-tiers currency-predictions currency-explain currency-scenarios currency-bankos currency-kingui currency-discounts-refresh currency-chair-tiers currency-chairs currency-chairs-hourly currency-equipar currency-equipar-hourly currency-movilidad currency-movilidad-hourly currency-movilidad-specs currency-equipar-specs currency-phones currency-phones-hourly currency-rentals currency-rentals-hourly currency-property-opportunities currency-property-opportunities-hourly currency-terrenos currency-depositos currency-seasonal-rentals currency-autos currency-autos-hourly currency-autos-guide currency-autos-0km currency-autos-ncap currency-autos-electricos currency-autos-models currency-autos-care currency-autos-parts currency-repuestos currency-autos-detail currency-ml-contacts currency-property-contacts currency-wa-check currency-advert-contacts currency-rentals-detail currency-rentals-ml-detail currency-rentals-casasweb-detail currency-photo-facts currency-rental-twins currency-rental-reactions currency-property-services currency-property-zones currency-property-zones-hourly currency-power-outages currency-water-interruptions currency-site-analytics currency-gsc currency-search-demand currency-tiktok-demand currency-tiktok-uy currency-video-pages currency-reddit-opportunities currency-car-questions currency-car-reviews currency-revenue-plan currency-store-profiles currency-store-reddit currency-temas-analysis currency-rag-index currency-reddit-bot currency-reddit-bot-watch currency-reddit-stats currency-content-gaps currency-trends currency-videos currency-social-images currency-regional currency-regional-history currency-precios currency-combustibles currency-charruadevs currency-price-events currency-price-events-hourly currency-market-series currency-market-trends currency-property-panel currency-agency-business currency-price-changes currency-transporte currency-motos currency-motos-hourly currency-motos-detail currency-computadoras currency-computadoras-hourly currency-computadoras-photos currency-computadoras-eeuu currency-pc-games currency-cortacesped currency-solar currency-contenedores currency-tecnologia currency-fb-photos currency-fb-sold currency-closed-listings currency-fb-groups currency-fb-groups-reply currency-api-usage currency-competitor-monitor currency-mail-health currency-data-freshness currency-creator-report currency-useful-apps currency-incubadoras currency-llamados currency-feedback-answer currency-apps-uy currency-armadores currency-desarmaderos currency-negocios currency-negocios-nichos currency-residenciales currency-productos-vida currency-emprendimientos currency-autotranslate currency-usage-insights currency-salario-real currency-bankos-brands currency-bankos-logos currency-bank-benefits currency-directory-views)
STAGING="$REPO_DIR/dist_staging"
PREV="$REPO_DIR/dist_prev"
LOCK="/tmp/cambio-uruguay-backend-deploy.lock"

log() { printf '\n\033[1;36m[deploy-backend]\033[0m %s\n' "$*"; }

# `--force` (input `force` del workflow_dispatch): compilar y recargar aunque la huella de más abajo
# coincida con la del dist/ vivo.
FORCE_BUILD=0
for arg in "$@"; do
  if [ "$arg" = "--force" ]; then FORCE_BUILD=1; fi
done

# npm install y tsc corren con prioridad baja: comparten el box con la API, el sitio y ~260 jobs de
# pm2, y con el box ocioso `nice` no cuesta nada. `nice` siempre existe (coreutils), así que el
# arreglo nunca queda vacío: en el bash 4.2 de CentOS 7 un arreglo vacío con `set -u` aborta.
LOW_PRIORITY=(nice -n 10)
if command -v ionice >/dev/null 2>&1; then
  LOW_PRIORITY+=(ionice -c2 -n7)
fi

# 1. Serialize backend deploys — fail fast if one is already running. Deliberately
# a DIFFERENT lock file from app/scripts/deploy.sh's (/tmp/cambio-uruguay-deploy.lock)
# — see the race note above for how app-vs-backend ordering is actually guaranteed.
exec 9>"$LOCK"
if ! flock -n 9; then
  echo "[deploy-backend] another backend deploy holds the lock ($LOCK); aborting." >&2
  exit 1
fi

# Secrets that CI delivers on stdin (since 2026-12-08). The forced command of the CI deploy key
# (ci-deploy-gate on the server) only lets this exact script run, so a credential cannot travel as
# a separate ssh command; it comes in the script's own stdin, one `NAME=value` line, and is written
# to a gitignored file in the repo root, 0600, atomically, never echoed:
# - DOLAR_AHORA_REFRESH_TOKEN → `dolarahora_refresh_token`, the Firebase refresh token of the
#   DólarAhora scraping account (classes/cambios/dolarahora.ts).
# - CREATOR_REPORT_CONFIG (base64 of the JSON) → `creator_report.json`, the recipients of the
#   monthly creator report (classes/creatorreport/recipients.ts; docs/app/CREATOR_REPORT.md).
# - BREVO_API_KEY → `brevo_api_key`, the contacts-only key of the promotional list, read at
#   runtime by the app (app/server/utils/brevo.ts; docs/app/USUARIOS_Y_APORTES.md).
# - FEEDBACK_REPLY_COPY (one to three addresses, comma-separated) → `feedback_reply_copy`, who
#   gets a hidden copy of every answer to the suggestion box besides the box itself
#   (app/server/utils/feedbackReply.ts). The owner's addresses never go in the repo: it is public.
# - ML_COOKIES_<N> (base64 of the cookie JSON array, N = 2..9) → `ml-cookies-<N>.json`, the session
#   of one more Mercado Libre account for the phone reveals (classes/autos/contacts/mlAccounts.ts;
#   docs/app/AUTOS_CONTACTOS.md). The main account stays in `ml-cookies.json`, put there by hand.
# - DATAFORSEO_AUTH (the Basic header value: base64 of `login:password`) → `dataforseo_auth`, the
#   paid results-page provider of the weekly demand queue (classes/demand/dataforseo.ts). Without
#   the file that job keeps using the local search server.
# - IGAPI_KEY (the Bearer key of cambio's own client of the owner's Instagram API) → `igapi_key`,
#   read by currency-bankos-logos (classes/bankoslogos/instagram.ts). Without the file that job
#   takes logos from the brands' websites and from Tengui only.
# - CLAUDE_CLI_API_KEY (this project's key of the owner's Claude gateway) → `claude_cli_api_key`,
#   read by classes/claude_gateway.ts. Without the file currency-feedback-answer does nothing.
# - GEMINI_API_KEY → `gemini_api_key`, this project's own Gemini key (classes/gemini.ts), read on
#   every call and preferred over the one in `.env`.
# Run by hand from a terminal, the `read` gives up after 10 s and nothing changes. A change to this
# block takes effect on the deploy AFTER the one that ships it (bash already read the old copy).

# write_ci_secret <file name> <content>: atomic 0600 write, skipped when the content is the same.
write_ci_secret() {
  local name="$1" content="$2" file tmp
  file="$REPO_DIR/$1"
  if [ -f "$file" ] && [ "$(cat "$file")" = "$content" ]; then
    log "$name unchanged"
    return
  fi
  tmp="$(umask 077 && mktemp "$file.XXXXXX")"
  printf '%s\n' "$content" > "$tmp"
  chmod 600 "$tmp"
  mv -f "$tmp" "$file"
  log "$name updated from CI"
}

# TYPES_CHECKED=<commit> comes in the same way, although it is no secret: the CI key cannot pass a new
# argument. It is the commit whose types CI checked (job `backend-types`); see the tsc step below.
TYPES_CHECKED=""

if [ ! -t 0 ]; then
  while IFS= read -r -t 10 secret_line; do
    case "$secret_line" in
      TYPES_CHECKED=*)
        secret_value="${secret_line#TYPES_CHECKED=}"
        if [[ "$secret_value" =~ ^[0-9a-f]{40}$ ]]; then
          TYPES_CHECKED="$secret_value"
        fi
        ;;
      DOLAR_AHORA_REFRESH_TOKEN=*)
        secret_value="${secret_line#DOLAR_AHORA_REFRESH_TOKEN=}"
        if [[ "$secret_value" =~ ^[A-Za-z0-9_-]{20,}$ ]]; then
          write_ci_secret dolarahora_refresh_token "$secret_value"
        else
          log "DOLAR_AHORA_REFRESH_TOKEN from CI does not look like a refresh token; left unchanged"
        fi
        ;;
      DATAFORSEO_AUTH=*)
        secret_value="${secret_line#DATAFORSEO_AUTH=}"
        if [[ "$secret_value" =~ ^[A-Za-z0-9+/]{16,}={0,2}$ ]]; then
          write_ci_secret dataforseo_auth "$secret_value"
        else
          log "DATAFORSEO_AUTH from CI does not look like a Basic credential; left unchanged"
        fi
        ;;
      IGAPI_KEY=*)
        secret_value="${secret_line#IGAPI_KEY=}"
        if [[ "$secret_value" =~ ^[A-Za-z0-9_.-]{16,200}$ ]]; then
          write_ci_secret igapi_key "$secret_value"
        else
          log "IGAPI_KEY from CI does not look like an API key; left unchanged"
        fi
        ;;
      CLAUDE_CLI_API_KEY=*)
        secret_value="${secret_line#CLAUDE_CLI_API_KEY=}"
        if [[ "$secret_value" =~ ^[A-Za-z0-9_.-]{16,300}$ ]]; then
          write_ci_secret claude_cli_api_key "$secret_value"
        else
          log "CLAUDE_CLI_API_KEY from CI does not look like an API key; left unchanged"
        fi
        ;;
      GEMINI_API_KEY=*)
        secret_value="${secret_line#GEMINI_API_KEY=}"
        if [[ "$secret_value" =~ ^[A-Za-z0-9_.-]{30,200}$ ]]; then
          write_ci_secret gemini_api_key "$secret_value"
        else
          log "GEMINI_API_KEY from CI does not look like an API key; left unchanged"
        fi
        ;;
      CREATOR_REPORT_CONFIG=*)
        secret_value="${secret_line#CREATOR_REPORT_CONFIG=}"
        secret_json=""
        # Base64 of a JSON object with a `recipients` object; anything else leaves the file alone.
        if [[ "$secret_value" =~ ^[A-Za-z0-9+/]{16,}={0,2}$ ]]; then
          secret_json="$(printf '%s' "$secret_value" | base64 -d 2>/dev/null | node -e '
            let raw = "";
            process.stdin.on("data", (d) => (raw += d)).on("end", () => {
              try {
                const cfg = JSON.parse(raw);
                const r = cfg && cfg.recipients;
                if (!r || typeof r !== "object" || Array.isArray(r)) process.exit(1);
                process.stdout.write(JSON.stringify(cfg, null, 2));
              } catch {
                process.exit(1);
              }
            });
          ' 2>/dev/null)" || secret_json=""
        fi
        if [ -n "$secret_json" ]; then
          write_ci_secret creator_report.json "$secret_json"
        else
          log "CREATOR_REPORT_CONFIG from CI is not base64 of a JSON with a recipients object; left unchanged"
        fi
        ;;
      ML_COOKIES_[2-9]=*)
        secret_name="${secret_line%%=*}"
        secret_value="${secret_line#*=}"
        secret_json=""
        # Base64 of a JSON array with Mercado Libre session cookies; anything else leaves the file alone.
        if [[ "$secret_value" =~ ^[A-Za-z0-9+/]{16,}={0,2}$ ]]; then
          secret_json="$(printf '%s' "$secret_value" | base64 -d 2>/dev/null | node -e '
            let raw = "";
            process.stdin.on("data", (d) => (raw += d)).on("end", () => {
              try {
                const cookies = JSON.parse(raw);
                const ml = Array.isArray(cookies)
                  ? cookies.filter((c) => c && typeof c.name === "string" && typeof c.value === "string"
                      && /mercadolibre\.com\.uy$/i.test(String(c.domain || "")))
                  : [];
                if (ml.length < 5) process.exit(1);
                process.stdout.write(JSON.stringify(cookies));
              } catch {
                process.exit(1);
              }
            });
          ' 2>/dev/null)" || secret_json=""
        fi
        if [ -n "$secret_json" ]; then
          write_ci_secret "ml-cookies-${secret_name#ML_COOKIES_}.json" "$secret_json"
        else
          log "$secret_name from CI is not base64 of a Mercado Libre cookie array; left unchanged"
        fi
        ;;
      BREVO_API_KEY=*)
        secret_value="${secret_line#BREVO_API_KEY=}"
        if [[ "$secret_value" =~ ^xkeysib-[A-Za-z0-9-]{20,}$ ]]; then
          write_ci_secret brevo_api_key "$secret_value"
        else
          log "BREVO_API_KEY from CI does not look like a Brevo API key; left unchanged"
        fi
        ;;
      FEEDBACK_REPLY_COPY=*)
        secret_value="${secret_line#FEEDBACK_REPLY_COPY=}"
        if [[ "$secret_value" =~ ^[^@,[:space:]]+@[^@,[:space:]]+\.[^@,[:space:]]+(,[^@,[:space:]]+@[^@,[:space:]]+\.[^@,[:space:]]+){0,2}$ ]]; then
          write_ci_secret feedback_reply_copy "$secret_value"
        else
          log "FEEDBACK_REPLY_COPY from CI is not one to three comma-separated addresses; left unchanged"
        fi
        ;;
    esac
  done || true
  unset secret_line secret_name secret_value secret_json
fi

cd "$REPO_DIR"

log "Pulling latest main…"
# `npm install` (below, on prior deploys) can regenerate package-lock.json. At
# the repo root that file is fully gitignored (unlike app/package-lock.json,
# which is deliberately un-ignored and committed), so this is a defensive no-op
# today, not a proven bug here — kept for symmetry with app/scripts/deploy.sh
# and so the script stays correct if a root lockfile is ever committed later.
git -C "$REPO_DIR" checkout -- package-lock.json 2>/dev/null || true
# app/package-lock.json IS tracked, and the app deploy's `npm install` can leave it modified. This
# script now pulls before the app deploy does (since 2026-12-29), so it restores the file itself: a
# merge that touches the lockfile would otherwise abort this pull.
git -C "$REPO_DIR" checkout -- app/package-lock.json 2>/dev/null || true
git -C "$REPO_DIR" pull --ff-only origin main

# Bash keeps reading THIS script from the inode it opened, so everything above ran from the
# pre-pull copy — including the OTHER_APPS list. A pm2 app added in the very commit being
# deployed was therefore not in the list until the NEXT deploy (currency-rentals-detail,
# 2026-09-22, had to be started by hand). Re-read the list from the file the pull just wrote.
# shellcheck disable=SC1090
source <(grep -m1 '^OTHER_APPS=(' "$REPO_DIR/scripts/deploy-backend.sh")

# El Redis propio de la API, antes de recargarla: decide a cuál conectarse al arrancar. Una falla no
# frena el deploy. `9>&-`: ningún hijo hereda el candado de deploys.
bash "$REPO_DIR/scripts/ensure-redis.sh" 9>&- || log "!!! el Redis propio no quedó arriba (el deploy sigue; ver docs/api/REDIS.md)"

# Huella de lo que compila tsc y de lo que lee la API al arrancar; si coincide con la del dist/ vivo
# no hay nada que compilar ni que recargar.
#
# El workflow_dispatch del automerge llama a este script en CADA PR, toque o no el backend (de los 40
# PRs anteriores al 2026-11-23, 19 sólo tocaban `app/`), y una ráfaga de merges encola varios runs
# sobre el mismo `main`. Cada uno pagaba npm install + tsc (~70 s) + un reload de la API.
#
# Entra todo lo versionado en la raíz salvo las superficies que este script no despliega (app/,
# mcp/, bots/ tienen su build) y lo que no es código (docs/, .github/, .claude/, *.md) — de más es
# un build innecesario, nunca uno de menos. Más los dos archivos fuera de git que el build o la API
# leen: `.env` y `sheet_key.json` (sólo sus hashes, nunca el contenido), y la versión de Node. La
# huella vive en dist/ y se escribe al candidato antes del swap: viaja con el build que describe.
#
# Lo que nunca se saltea: el registro de los jobs de pm2 de más abajo (un job que quedó "se recrea
# en el próximo deploy" tiene que recrearse en el próximo deploy, compile o no) y el reload de la
# API si alguna de sus instancias no está online.
BUILD_STAMP=".build-fingerprint"
backend_fingerprint() {
  local tree node_version env_sum=none sheet_sum=none
  command -v sha256sum >/dev/null 2>&1 || return 0
  tree="$(git -C "$REPO_DIR" ls-tree HEAD 2>/dev/null |
    awk -F '\t' '$2 !~ /^(app|docs|mcp|bots|\.github|\.claude)$/ && $2 !~ /\.md$/')" || return 0
  [ -n "$tree" ] || return 0
  node_version="$(node --version 2>/dev/null)" || return 0
  if [ -f "$REPO_DIR/.env" ]; then
    env_sum="$(sha256sum "$REPO_DIR/.env" | cut -d' ' -f1)"
  fi
  if [ -f "$REPO_DIR/sheet_key.json" ]; then
    sheet_sum="$(sha256sum "$REPO_DIR/sheet_key.json" | cut -d' ' -f1)"
  fi
  printf '%s\nnode=%s env=%s sheet=%s\n' "$tree" "$node_version" "$env_sum" "$sheet_sum" |
    sha256sum | cut -d' ' -f1
}
FINGERPRINT="$(backend_fingerprint || true)"
LIVE_FINGERPRINT="$(cat "$REPO_DIR/dist/$BUILD_STAMP" 2>/dev/null || true)"
SKIP_BUILD=0
if [ "$FORCE_BUILD" = "1" ]; then
  log "--force: se compila y se recarga aunque la huella coincida."
elif [ -n "$FINGERPRINT" ] && [ "$FINGERPRINT" = "$LIVE_FINGERPRINT" ] &&
  [ -f "$REPO_DIR/dist/index.js" ] && [ -f "$REPO_DIR/dist/sync.js" ]; then
  SKIP_BUILD=1
  log "Backend sin cambios respecto del dist/ vivo (huella ${FINGERPRINT:0:12}); se saltean npm install, tsc y el swap."
fi

if [ "$SKIP_BUILD" != "1" ]; then
  log "Installing deps (no-audit)…"
  "${LOW_PRIORITY[@]}" npm install --no-audit --no-fund

  log "Building into staging dir ($STAGING) — live dist/ keeps serving…"
  rm -rf "$STAGING"
  # El tope de Node por defecto (2 GB) dejó de alcanzar el 22/12/2026: dos deploys seguidos murieron con
  # «JavaScript heap out of memory» y el backend mergeado quedó sin publicar.
  #
  # Si CI ya compiló ESTE commit, `transpile-backend.mjs` traduce sólo los archivos que cambiaron y
  # copia el resto del dist/ vivo: CI comprobó que sale lo mismo que con tsc, que en este box tardaba
  # 193 s. Cualquier otro caso (una corrida a mano, `main` que avanzó con otro merge) compila todo.
  if [ -n "$TYPES_CHECKED" ] && [ "$TYPES_CHECKED" = "$(git -C "$REPO_DIR" rev-parse HEAD)" ]; then
    log "Tipos revisados en CI para ${TYPES_CHECKED:0:12}: se traduce sólo lo que cambió."
    "${LOW_PRIORITY[@]}" node scripts/transpile-backend.mjs --out "$STAGING" --reuse "$REPO_DIR/dist"
  else
    "${LOW_PRIORITY[@]}" env NODE_OPTIONS="--max-old-space-size=4096" \
      npx tsc -p tsconfig.production.json --outDir "$STAGING"
  fi

  # Sanity: the staging build must have real entry points before we swap. A
  # failed/partial build must never take the live API down.
  if [ ! -f "$STAGING/index.js" ] || [ ! -f "$STAGING/sync.js" ]; then
    echo "[deploy-backend] staging build incomplete ($STAGING/index.js or $STAGING/sync.js missing); aborting, live dist/ untouched." >&2
    exit 1
  fi
  if [ -n "$FINGERPRINT" ]; then
    printf '%s\n' "$FINGERPRINT" >"$STAGING/$BUILD_STAMP"
  fi

  log "Swapping staging build into dist/…"
  rm -rf "$PREV"
  [ -d "$REPO_DIR/dist" ] && mv "$REPO_DIR/dist" "$PREV"
  mv "$STAGING" "$REPO_DIR/dist"
fi

# Todas las instancias de la API online y tantas como pide ecosystem.config.js. Sólo decide si un
# deploy SIN build puede dejar la API como está; ante cualquier duda (pm2 ilegible) dice que no.
api_settled() {
  pm2 jlist 2>/dev/null | PM2_APP_NAME="$PM2_NAME" node -e '
    let raw = "";
    process.stdin.on("data", (d) => (raw += d)).on("end", () => {
      try {
        const name = process.env.PM2_APP_NAME;
        const app = require(process.argv[1] + "/ecosystem.config.js").apps.find((a) => a.name === name);
        const procs = JSON.parse(raw || "[]").filter((p) => p.name === name);
        const wanted = (app && app.instances) || 1;
        const online = procs.filter((p) => p.pm2_env && p.pm2_env.status === "online").length;
        process.exit(procs.length === wanted && online === wanted ? 0 : 1);
      } catch (e) {
        process.exit(1);
      }
    });
  ' "$REPO_DIR"
}

reload_api() {
  log "Checking $PM2_NAME's registered pm2 topology…"
  # `pm2 reload ecosystem.config.js --only …` — even passing the ecosystem file, NOT
  # just a bare `pm2 reload <name>` — re-reads env vars and the script path, but pm2
  # does NOT use it to change exec_mode or instance count of an ALREADY-REGISTERED
  # process: those live in pm2's own stored process config and only change via `pm2
  # delete` + `pm2 start` (or `pm2 scale`). currency-server is moving from fork/
  # 1-instance to cluster/2-instances (see ecosystem.config.js) — on a server where
  # it's still registered as fork/1, a plain reload would silently keep it that way
  # forever, and every "rolling" reload after that would actually be a hard restart
  # with a downtime blip. Detect the mismatch and fix it once, on purpose.
  #
  # No `jq` assumed on the VPS — parse `pm2 jlist` and ecosystem.config.js with node,
  # which is guaranteed present (it's what runs pm2 and this app). `pm2 jlist` emits
  # one array entry PER OS PROCESS, so a 2-instance cluster app appears as two entries
  # sharing the same `name` — counting matches gives the actual running instance count.
  CURRENT_TOPOLOGY="$(pm2 jlist | PM2_APP_NAME="$PM2_NAME" node -e '
    let data = "";
    process.stdin.on("data", (d) => { data += d; });
    process.stdin.on("end", () => {
      try {
        const list = JSON.parse(data);
        const procs = list.filter((p) => p.name === process.env.PM2_APP_NAME);
        if (procs.length === 0) {
          process.stdout.write("absent");
        } else {
          const mode = (procs[0].pm2_env && procs[0].pm2_env.exec_mode) || "unknown";
          process.stdout.write(mode + " " + procs.length);
        }
      } catch (e) {
        process.stdout.write("parse_error");
      }
    });
  ')"
  DESIRED_TOPOLOGY="$(PM2_APP_NAME="$PM2_NAME" node -e '
    const cfg = require("./ecosystem.config.js");
    const app = cfg.apps.find((a) => a.name === process.env.PM2_APP_NAME);
    if (!app) { process.stdout.write("missing_from_config"); process.exit(0); }
    const mode = app.exec_mode === "cluster" ? "cluster_mode" : "fork_mode";
    const instances = app.instances || 1;
    process.stdout.write(mode + " " + instances);
  ')"
  log "  registered: ${CURRENT_TOPOLOGY} | desired: ${DESIRED_TOPOLOGY}"

  if pm2 describe "$PM2_NAME" >/dev/null 2>&1; then
    if [ "$CURRENT_TOPOLOGY" = "$DESIRED_TOPOLOGY" ]; then
      log "Reloading $PM2_NAME (rolling, zero-downtime)…"
      # pm2 rechaza una recarga mientras otra está en curso («Reload already in progress, please
      # try again in 14 seconds»): el frontend recarga su propio cluster segundos antes y las dos
      # se cruzan. El 2026-11-30 eso cortó este script DESPUÉS del swap: dist/ quedó con el build
      # nuevo y su huella, la API siguió con el código viejo, y el deploy siguiente —misma huella—
      # no tenía por qué recargarla. Se reintenta; es una espera de segundos, no una falla.
      reloaded=0
      for attempt in 1 2 3 4; do
        if pm2 reload ecosystem.config.js --only "$PM2_NAME" --update-env; then
          reloaded=1
          break
        fi
        [ "$attempt" = "4" ] || { log "  pm2 no pudo recargar (intento $attempt de 4); se reintenta en 20 s…"; sleep 20; }
      done
      if [ "$reloaded" != "1" ]; then
        # Sin recarga, la huella de dist/ mentiría: se borra para que el próximo deploy recompile
        # y vuelva a intentar, en vez de dar por desplegado un código que la API no está corriendo.
        rm -f "$REPO_DIR/dist/$BUILD_STAMP"
        echo "[deploy-backend] pm2 no recargó $PM2_NAME después de 4 intentos; se borró la huella para que el próximo deploy lo repita." >&2
        exit 1
      fi
    else
      # Mismatch (or the topology couldn't be determined — "parse_error"/"absent" despite
      # `pm2 describe` succeeding, e.g. a pm2 output-format change). Fail safe: delete and
      # re-start from the ecosystem file rather than risk a silent reload-no-op. This is a
      # ONE-TIME event — once registered as cluster/2, every future deploy takes the branch
      # above (true rolling reload, no restart blip).
      log "!!! ONE-TIME TOPOLOGY CONVERSION for $PM2_NAME: registered as '${CURRENT_TOPOLOGY}', ecosystem.config.js now wants '${DESIRED_TOPOLOGY}'. 'pm2 reload' cannot change exec_mode/instances on a running app, so this WILL cost one brief restart (not rolling) — every deploy after this one is zero-downtime again."
      pm2 delete "$PM2_NAME"
      pm2 start ecosystem.config.js --only "$PM2_NAME"
    fi
  else
    log "  $PM2_NAME not registered yet — starting for the first time…"
    pm2 start ecosystem.config.js --only "$PM2_NAME"
  fi
}

if [ "$SKIP_BUILD" = "1" ] && api_settled; then
  log "$PM2_NAME: mismo build y todas sus instancias online — no se recarga."
else
  reload_api
fi

# pm2 keeps the script/interpreter with which an app was registered, just like
# its cron. Migrate ONLY the two rental launchers; changing ecosystem.config.js
# alone would leave existing jobs bypassing their shared lock indefinitely.
rental_recreate="$(pm2 jlist 2>/dev/null | node -e '
  const path = require("path");
  const wanted = require(process.argv[1] + "/ecosystem.config.js").apps;
  const names = ["currency-rentals", "currency-rentals-hourly"];
  let raw = "";
  process.stdin.on("data", (chunk) => (raw += chunk)).on("end", () => {
    const live = JSON.parse(raw || "[]");
    const changed = names.filter((name) => {
      const configured = wanted.find((app) => app.name === name);
      const current = live.find((app) => app.name === name);
      if (!configured || !current) return false;
      return path.resolve(current.pm2_env.pm_exec_path) !== path.resolve(process.argv[1], configured.script)
        || path.basename(current.pm2_env.exec_interpreter || "node") !== path.basename(configured.interpreter || "node");
    });
    process.stdout.write(changed.join(" "));
  });
' "$REPO_DIR")"
if [[ -n "$rental_recreate" ]]; then
  log "Rental launcher changed ($rental_recreate); waiting for both jobs to finish before migration…"
  rental_wait_started=$SECONDS
  while true; do
    active_rentals="$(pm2 jlist 2>/dev/null | node -e '
      let raw = "";
      process.stdin.on("data", (chunk) => (raw += chunk)).on("end", () => {
        const active = JSON.parse(raw || "[]").filter((app) =>
          ["currency-rentals", "currency-rentals-hourly"].includes(app.name)
          && ["online", "launching", "stopping", "waiting restart"].includes(app.pm2_env && app.pm2_env.status));
        process.stdout.write(active.map((app) => app.name).join(" "));
      });
    ')"
    [[ -z "$active_rentals" ]] && break
    if (( SECONDS - rental_wait_started >= 3600 )); then
      echo "[deploy-backend] rental launcher migration timed out; $active_rentals remains untouched. Retry after it finishes." >&2
      exit 1
    fi
    log "  Waiting for $active_rentals (no running rental sync is interrupted)…"
    sleep 10
  done
  # Remove all old launchers BEFORE starting either replacement: otherwise the
  # first new wrapper could overlap with the other still-running legacy script.
  for rental_app in $rental_recreate; do
    pm2 delete "$rental_app" >/dev/null 2>&1 || true
  done
fi

log "Ensuring other backend pm2 apps are registered…"
# These are cron-restart / one-shot jobs (currency-sync, currency-sheet already
# run today; currency-aduana never has), not long-running request handlers, so
# they don't need a rolling reload — only "start it if pm2 doesn't know about it
# yet". Apps already running pick up the fresh dist/ on their own next
# cron/restart cycle, exactly as before this script existed.
# …with ONE exception: what pm2 froze when the app was first started. pm2 keeps the
# cron expression, the script path, the interpreter and the args it was started
# with, so editing any of those in ecosystem.config.js and pushing does NOT change
# what runs on the VPS — the file says one thing, the box does another, and nothing
# anywhere reports the difference. Bit twice: moving a job from */20 to */10 (the
# deploy went green and the job kept its old schedule) and putting
# currency-autos-detail behind a flock wrapper (the file said
# scripts/run-autos-detail.sh, the box kept running dist/sync_autos_detail.js, so
# the lock simply did not exist). So each registered app's live signature — cron,
# script, interpreter and args — is compared against the file, and only the ones
# that drifted are re-created.
#
# Una sola foto de pm2 y una sola pasada de node para todas las apps. El bucle anterior lanzaba por
# app un `pm2 describe`, un `pm2 jlist` y dos node (~0,8 s): con ~85 apps eran 70 s de cada deploy
# del backend (run 45235277631) para concluir "leaving as-is" 85 veces. Una línea por app, con los
# campos separados por \037 y no por tab, porque `read` junta tabs seguidos y un estado vacío
# correría las columnas: nombre, acción (ok | missing | drift), estado en pm2, firma viva y firma
# del archivo (cron_restart, script, intérprete y args, como antes).
REGISTRATION_PLAN="$(pm2 jlist 2>/dev/null | node -e '
  const path = require("path");
  const repo = process.argv[1];
  const names = process.argv.slice(2);
  const apps = require(repo + "/ecosystem.config.js").apps;
  const sep = "\x1f";
  let raw = "";
  process.stdin.on("data", (chunk) => (raw += chunk)).on("end", () => {
    const list = JSON.parse(raw || "[]");
    const rows = names.map((name) => {
      const live = list.find((entry) => entry.name === name);
      if (!live) return [name, "missing"];
      const app = apps.find((entry) => entry.name === name);
      if (!app) return [name, "ok"];
      const wantedArgs = Array.isArray(app.args) ? app.args.join(" ") : String(app.args || "");
      const wanted = [
        String(app.cron_restart || ""),
        path.posix.normalize(String(app.script || "")),
        String(app.interpreter || "node"),
        wantedArgs.trim(),
      ].join("|");
      if (!live.pm2_env) return [name, "drift", "", "", wanted];
      const env = live.pm2_env;
      // pm2 stores the script as an absolute path; the file declares it relative to the repo.
      const script = path.posix.relative(repo, String(env.pm_exec_path || ""));
      const interpreter = path.posix.basename(String(env.exec_interpreter || "node"));
      const liveArgs = Array.isArray(env.args) ? env.args.join(" ") : String(env.args || "");
      const current = [
        String(env.cron_restart || ""),
        script,
        interpreter === "none" ? "bash" : interpreter,
        liveArgs.trim(),
      ].join("|");
      return wanted === current ? [name, "ok"] : [name, "drift", String(env.status || ""), current, wanted];
    });
    process.stdout.write(rows.map((row) => row.join(sep)).join("\n") + "\n");
  });
' "$REPO_DIR" "${OTHER_APPS[@]}" 2>/dev/null || true)"
# Sin foto legible de pm2 (jlist o el ecosystem fallaron) no se compara nada: cada app cae al camino
# mínimo y seguro de abajo, arrancar sólo lo que pm2 no tiene registrado. Antes, la misma falla daba
# una firma viva vacía para TODAS las apps y las recreaba a todas.
if [ -z "$REGISTRATION_PLAN" ]; then
  log "  No se pudo leer pm2 en una pasada; sólo se arrancan las apps que falten."
  REGISTRATION_PLAN="$(printf '%s\037unknown\n' "${OTHER_APPS[@]}")"
fi

registered_ok=0
while IFS=$'\037' read -r -u 3 app action status live wanted; do
  [ -n "$app" ] || continue
  # Los dos lanzadores de alquileres tienen su propia migración más arriba, que espera a que la
  # corrida en curso termine antes de recrear. No se tocan acá.
  if [[ "$app" == "currency-rentals" || "$app" == "currency-rentals-hourly" ]]; then
    continue
  fi
  case "$action" in
    ok)
      registered_ok=$((registered_ok + 1))
      ;;
    missing)
      log "  $app: not registered — starting for the first time…"
      pm2 start ecosystem.config.js --only "$app"
      ;;
    drift)
      # Recrear mata la corrida en curso, y estos jobs guardan al final: si está trabajando, espera
      # al próximo deploy. Lo peor que pasa es que siga una hora con lo viejo, dicho en voz alta.
      if [[ "$status" == "online" || "$status" == "launching" ]]; then
        log "  $app: cambió lo que pm2 congeló pero está corriendo ($status) — se recrea en el próximo deploy."
      else
        log "  $app: cambió lo que pm2 congeló ('$live' -> '$wanted') — recreando…"
        pm2 delete "$app" >/dev/null 2>&1 || true
        pm2 start ecosystem.config.js --only "$app"
      fi
      ;;
    *)
      if pm2 describe "$app" >/dev/null 2>&1; then
        registered_ok=$((registered_ok + 1))
      else
        log "  $app: not registered — starting for the first time…"
        pm2 start ecosystem.config.js --only "$app"
      fi
      ;;
  esac
done 3<<<"$REGISTRATION_PLAN"
log "  $registered_ok apps already registered, left as-is."

# Apps que salieron de ecosystem.config.js: pm2 las seguiría corriendo con su cron congelado, porque
# el registro de arriba sólo arranca y recrea. Se borran acá, una vez, si siguen registradas.
# - currency-ml-contacts-properties: desde el 12/12/2026 viviendas va en currency-ml-contacts.
RETIRED_APPS=(currency-ml-contacts-properties currency-debt-relief)
# Igual que OTHER_APPS: la lista que vale es la que trajo el pull, no la de esta copia.
# shellcheck disable=SC1090
source <(grep -m1 '^RETIRED_APPS=(' "$REPO_DIR/scripts/deploy-backend.sh")
for app in "${RETIRED_APPS[@]}"; do
  if pm2 describe "$app" >/dev/null 2>&1; then
    log "  $app: ya no está en ecosystem.config.js — se borra de pm2."
    pm2 delete "$app" >/dev/null 2>&1 || true
  fi
done

log "Persisting pm2 process list (survives a reboot)…"
pm2 save

log "Cleaning previous build…"
rm -rf "$PREV"

# 8b. Las fichas de /apps-hechas-en-uruguay versionadas en classes/apps-uy/fichas/ (las suma, entre otros,
# el ejecutor diario cuando alguien propone una app por el buzón) se cargan en la base ahora, para que la
# ficha esté en línea cuando el deploy termina. Sólo escribe Mongo, sin Chrome; una falla no frena el deploy.
log "Fichas versionadas de apps hechas en Uruguay…"
node "$REPO_DIR/dist/sync_apps_uy.js" --seed-only || log "!!! las fichas de apps no se cargaron (el deploy sigue)"
# Y la captura de las fichas que todavía no tienen ninguna (una recién sumada esperaba al job semanal
# de los martes y quedaba días sin imagen). Con Chrome, así que va en segundo plano y suelto de la
# sesión: el deploy no espera ni se cae por él, y el job ya tiene su tope de 15 minutos y cierra su
# Chrome en `finally`. `9>&-`: sin eso el hijo heredaría el candado de deploys y el próximo abortaría.
# Sin fichas sin captura no abre Chrome y termina en un segundo.
log "Capturas de las fichas que no tienen (en segundo plano, log en ~/.pm2/logs/currency-apps-uy-missing-shots.log)…"
setsid nohup node "$REPO_DIR/dist/sync_apps_uy.js" --missing-shots \
  >>"$HOME/.pm2/logs/currency-apps-uy-missing-shots.log" 2>&1 </dev/null 9>&- &

# 9. El MCP (mcp/, pm2 currency-mcp) tiene su build y su huella en su propio script. Va al final a
# propósito: una falla del MCP deja el job en rojo pero nunca frena la API ni los jobs. Se llama con
# bash y no con source para que corra la copia que el pull acaba de escribir, no la de este inodo.
if [ "$FORCE_BUILD" = "1" ]; then
  bash "$REPO_DIR/scripts/deploy-mcp.sh" --force
else
  bash "$REPO_DIR/scripts/deploy-mcp.sh"
fi
pm2 save >/dev/null

log "Deploy complete: $(git -C "$REPO_DIR" rev-parse --short HEAD)"
