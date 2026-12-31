// ¿Qué avisos de `/alquileres-uruguay` son la misma vivienda? EN SOMBRA: compara las fotos de los
// avisos con los mismos datos (classes/rentals/twins.ts) y guarda los grupos en colecciones privadas.
// No une tarjetas, no cambia URLs ni alertas y ninguna API lo lee. Qué falta para publicarlo:
// docs/app/RENTALS.md, "La misma vivienda por sus fotos".
//
// Incremental: cada foto se baja una vez, en su versión chica, y queda su huella. Una corrida baja
// hasta `RENTAL_TWINS_PHOTOS` y decide sólo los pares con todas sus fotos leídas; el resto espera.
// Los portales de redes y Facebook no entran: tienen una sola foto y su URL vence.
//
//   --dry-run   cuenta pares y fotos pendientes; no baja ni escribe nada.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { downloadPrints } from "./classes/rentals/twinDownload";
import { loadPrints, loadTwinAdverts, renewPrints, saveGroups, savePrints, saveTwinMeta } from "./classes/rentals/twinStore";
import { photoQueue, twinCandidates, twinGroups, twinPhotos, twinProvable, twinSharedBuildings, twinVerdict, twinWitnesses, type TwinAdvert, type TwinEdge } from "./classes/rentals/twins";

const number = (name: string, fallback: number): number => {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};

async function main(): Promise<void> {
  if (process.env.RENTAL_TWINS_ENABLED === "0") return console.log("[rental-twins] apagado (RENTAL_TWINS_ENABLED=0)");
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const dryRun = process.argv.includes("--dry-run");
  await appConnection().asPromise();
  const now = new Date();

  const adverts = await loadTwinAdverts(now);
  const sharedBuildings = twinSharedBuildings(adverts);
  const candidates = twinCandidates(adverts);
  // Sólo los pares que una foto puede probar: las demás fotos se bajarían para nada.
  const pairs = candidates.filter(([a, b]) => twinProvable(a, b, sharedBuildings));
  const involved = new Map<string, TwinAdvert>();
  for (const pair of candidates) for (const advert of pair) involved.set(advert.id, advert);
  // Las huellas de TODOS los avisos: el que delata una foto del edificio no suele formar par.
  const loadedAt = Date.now();
  const { prints, waiting, retrying, aging } = await loadPrints(adverts.flatMap(advert => advert.images), now);
  const loadPrintsMs = Date.now() - loadedAt;

  const judge = (): TwinEdge[] => {
    const photos = twinPhotos(adverts, prints);
    return candidates.map(([a, b]) => ({ a: a.id, b: b.id, verdict: twinVerdict(a, b, photos, sharedBuildings) }));
  };
  /** Los avisos que podrían desmentir lo probado hasta ahora, de a uno para la cola de fotos. */
  const witnessesOf = (edges: readonly TwinEdge[]): Array<[TwinAdvert, TwinAdvert]> => {
    const proven = edges.filter(edge => edge.verdict.level === "same").map(edge => [involved.get(edge.a)!, involved.get(edge.b)!] as const);
    return twinWitnesses(proven, adverts).map(advert => [advert, advert]);
  };

  // Primero los testigos de lo ya probado: una unión sin confirmar vale menos que una menos.
  const witnesses = witnessesOf(judge());
  const queue = [...new Set([...photoQueue(witnesses, prints, waiting, retrying), ...photoQueue(pairs, prints, waiting, retrying)])];
  const summary = { adverts: adverts.length, pairs: candidates.length, provable: pairs.length, witnesses: witnesses.length, prints: prints.size, photosWaiting: waiting.size, queue: queue.length, loadPrintsMs };
  if (dryRun) return console.log(`[rental-twins] prueba ${JSON.stringify({ ...summary, rssMb: Math.round(process.memoryUsage().rss / 1_048_576), ms: Date.now() - now.getTime() })}`);
  await renewPrints(aging, now);

  const hosts = await downloadPrints(queue.slice(0, number("RENTAL_TWINS_PHOTOS", 4_000)), {
    deadline: Date.now() + number("RENTAL_TWINS_MINUTES", 12) * 60_000,
    knownGood: [...prints].filter(([, print]) => print).map(([url]) => url),
    save: async rows => {
      for (const { url, print } of rows) if (print !== undefined) prints.set(url, print);
      await savePrints(rows, now);
    },
  });

  const started = Date.now();
  const edges = judge();
  const verdicts: Record<string, number> = {};
  for (const { verdict } of edges) verdicts[`${verdict.level}: ${verdict.reason}`] = (verdicts[`${verdict.level}: ${verdict.reason}`] ?? 0) + 1;
  const groups = twinGroups(involved, edges);
  await saveGroups(groups, edges, involved, now);
  const result = {
    ...summary,
    // Mientras falten fotos de los pares o de sus testigos, una foto del edificio puede no haberse
    // visto todavía: los grupos son provisorios y no se revisan a mano hasta que esto sea verdadero.
    settled: photoQueue([...pairs, ...witnessesOf(edges)], prints).length === 0,
    hosts: Object.fromEntries(hosts),
    groups: groups.length,
    advertsInGroups: groups.reduce((sum, group) => sum + group.ids.length, 0),
    verdicts,
    judgeMs: Date.now() - started,
    ms: Date.now() - now.getTime(),
    rssMb: Math.round(process.memoryUsage().rss / 1_048_576),
  };
  await saveTwinMeta(result, now);
  console.log(`[rental-twins] ${JSON.stringify(result)}`);
  const broken = [...hosts].filter(([, host]) => host.down).map(([name, host]) => `${name} ${host.failed}/${host.tried}`);
  if (broken.length) throw new Error(`no se pudieron bajar las fotos de ${broken.join(", ")}`);
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    console.error("[rental-twins] fallo", error instanceof Error ? error.message : error);
    process.exit(1);
  });
