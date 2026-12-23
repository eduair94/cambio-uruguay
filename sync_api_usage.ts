// Copia horaria del medidor de uso de la API (pm2 `currency-api-usage`, minuto 7 de cada hora):
// Redis `usage:<día>` → Mongo `api_usage_days`, y `lastUsedAt` de cada clave con uso hoy.
// Ver classes/apikeys/persist.ts y docs/api/API_KEYS.md.
import "./sentry_job";
import "dotenv/config";

import type { RedisLike } from "./classes/apikeys/counters";
import { drainLegacyUsage } from "./classes/apikeys/drain";
import { apiKeyStore, usageDaysRepo } from "./classes/apikeys/mongo";
import { persistUsage } from "./classes/apikeys/persist";
import { MongooseServer, withTimeout } from "./classes/database";
import { redisCache, RedisCacheService } from "./classes/redis_cache";
import { redisTarget } from "./classes/redis_target";

// Lo contado en el Redis anterior se suma al propio antes de copiar. Si ése no contesta, la copia
// sigue igual: lo pendiente queda donde está y lo junta la corrida siguiente.
async function drainLegacy(): Promise<void> {
  const { legacyUrl } = redisTarget();
  const target = redisCache.getClient();
  if (!legacyUrl || !target) return;
  const old = new RedisCacheService(legacyUrl);
  try {
    await withTimeout(old.connect(), 15000);
    const legacy = old.getClient();
    if (!legacy) throw new Error("no conecta");
    const { days, requests } = await drainLegacyUsage({ legacy, target, now: new Date() });
    if (requests) console.log(`[api-usage] del Redis anterior: ${requests} pedidos de ${days.length} días`);
  } catch (e: any) {
    console.warn("[api-usage] no se pudo juntar lo del Redis anterior:", e?.message || e);
  } finally {
    await old.disconnect();
  }
}

async function main(): Promise<void> {
  try {
    await withTimeout(MongooseServer.startConnectionPromise(), 15000);
  } catch (e: any) {
    console.error("[api-usage] no se pudo conectar a MongoDB:", e?.message || e);
    process.exit(1);
  }
  await redisCache.connect();
  const redis = redisCache.getClient() as unknown as RedisLike | null;
  if (!redis) {
    console.error("[api-usage] Redis no disponible: no hay medidor para copiar");
    process.exit(1);
  }
  await drainLegacy();
  const result = await persistUsage({ redis, repo: usageDaysRepo(), store: apiKeyStore(), now: new Date() });
  console.log(`[api-usage] ${result.days.join(" y ")}: ${result.rows} filas, ${result.keysTouched} claves con uso hoy`);
  await redisCache.disconnect();
  process.exit(0);
}

main().catch((e) => {
  console.error("[api-usage] falló la copia", e);
  process.exit(1);
});
