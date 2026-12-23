import { existsSync } from "node:fs";

/** El socket del Redis propio de la API, en su mismo servidor (ops/redis/compose.yml). */
export const LOCAL_REDIS_SOCKET = "/opt/cambio-redis/run/redis.sock";

/**
 * A qué Redis conectarse: el propio si su socket existe; si no (desarrollo, CI, contenedor sin
 * levantar), el de `REDIS_URL`. `legacyUrl` es el de `REDIS_URL` cuando NO es el que se usa: ahí
 * pueden quedar conteos del medidor por juntar (classes/apikeys/drain.ts).
 */
export function redisTarget(
  redisUrl = process.env.REDIS_URL,
  exists: (path: string) => boolean = existsSync
): { url?: string; legacyUrl?: string } {
  return exists(LOCAL_REDIS_SOCKET) ? { url: LOCAL_REDIS_SOCKET, legacyUrl: redisUrl } : { url: redisUrl };
}
