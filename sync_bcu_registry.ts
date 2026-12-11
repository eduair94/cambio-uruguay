// Registro del BCU de casas de cambio y empresas de servicios financieros (pm2
// `currency-bcu-registry`, diario 11:19 UTC). Guarda quién está habilitado, sus sucursales y el
// historial de altas, bajas, aperturas, cierres y mudanzas, y mantiene `bcu_suc` (el mapa) de las
// casas que el sitio sigue. Sin LLM. Una lectura incompleta nunca da de baja nada.
// `--dry-run` lee y compara sin escribir.
import "./sentry_job";
import "dotenv/config";

import { REGISTRY_CACHE_KEY } from "./classes/bcuregistry/api";
import { refreshRegistry } from "./classes/bcuregistry/refresh";
import { redisCache } from "./classes/redis_cache";
import { MongooseServer, withTimeout } from "./classes/database";

async function main(): Promise<void> {
  try {
    await withTimeout(MongooseServer.startConnectionPromise(), 15000);
  } catch (e: any) {
    console.error("[bcu-registry] cannot reach MongoDB — refusing to run silently:", e?.message || e);
    process.exit(1);
  }
  const dryRun = process.argv.includes("--dry-run");
  const geoArg = process.argv.find((a) => a.startsWith("--geocode="));
  const meta = await refreshRegistry({
    dryRun,
    geocodeMax: geoArg ? Number(geoArg.split("=")[1]) : undefined,
    syncTracked: !process.argv.includes("--no-tracked"),
  });
  if (!dryRun) await dropApiCache();
  const failedTracked = meta.trackedSynced.filter((t) => t.error);
  for (const t of failedTracked) console.error(`[bcu-registry] bcu_suc ${t.origin}: ${t.error}`);
  const listFailed = Object.values(meta.lists).some((l) => l?.error);
  process.exit(listFailed ? 1 : 0);
}

// La API guarda la respuesta 30 min: sin esto, la primera lectura del día (o una vacía, antes del
// primer guardado) se serviría hasta que venza. Redis caído no frena el job.
async function dropApiCache(): Promise<void> {
  try {
    if (!redisCache.isEnabled()) return;
    if (!(await withTimeout(redisCache.connect(), 5000))) return;
    await redisCache.del(REGISTRY_CACHE_KEY);
    await redisCache.disconnect();
  } catch (e: any) {
    console.warn("[bcu-registry] no pude borrar la caché de la API:", e?.message || e);
  }
}

main().catch((e) => {
  console.error("[bcu-registry] sync failed", e);
  process.exit(1);
});
