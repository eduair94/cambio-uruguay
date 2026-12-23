#!/usr/bin/env bash
#
# Deja corriendo el Redis propio de la API (ops/redis/compose.yml, docs/api/REDIS.md). Lo llama
# scripts/deploy-backend.sh en cada deploy: si el contenedor ya está como dice el archivo, no hace
# nada. Sale con 1 si no contesta; el deploy lo avisa y sigue, porque la API anda sin caché.
#
# Sólo toca el proyecto `cambio-redis` de Docker. El Redis compartido del servidor (`redis-104`) es
# de otros proyectos y no guarda en disco: reiniciarlo los vacía a todos.
#
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export CAMBIO_REDIS_DIR="${CAMBIO_REDIS_DIR:-/opt/cambio-redis}"
CAMBIO_REDIS_USER="$(id -u redis):$(id -g redis)"
export CAMBIO_REDIS_USER

log() { printf '\n\033[1;33m[ensure-redis]\033[0m %s\n' "$*"; }

install -d -m 0755 "$CAMBIO_REDIS_DIR"
install -d -m 0700 -o redis -g redis "$CAMBIO_REDIS_DIR/data" "$CAMBIO_REDIS_DIR/run"

timeout 180 docker compose -f "$REPO_DIR/ops/redis/compose.yml" up -d

for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
  if [ "$(timeout 5 docker exec cambio-redis redis-cli -s /run/cambio-redis/redis.sock ping 2>/dev/null)" = "PONG" ]; then
    log "cambio-redis contesta."
    exit 0
  fi
  sleep 1
done
log "cambio-redis no contesta; últimas líneas de su log:"
timeout 10 docker logs --tail 15 cambio-redis 2>&1 || true
exit 1
