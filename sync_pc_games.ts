// Los requisitos de los juegos de PC (pm2 `currency-pc-games`), para decir en /computadoras-usadas-uruguay
// qué computadora corre cada uno. Ver `classes/pcgames/` y docs/app/COMPUTADORAS.md, «¿Corre este juego?».
//
// Cada ficha se guarda al leerla: un corte no pierde lo hecho y la corrida siguiente sigue donde quedó. Una
// lectura fallida no borra la buena. Los niveles se rehacen en cada corrida desde el texto guardado.
//
// `--dry-run` lee la lista y 5 fichas, las imprime y no escribe en la base; con `--json=<archivo>` guarda
// `--limit` fichas para la vista previa del app (`PC_GAMES_PREVIEW_FILE`). `--limit=N` fichas por corrida.
import "./sentry_job";
import "dotenv/config";
import { writeFileSync } from "node:fs";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { PcGameModel } from "./classes/models/PcGame";
import { dueSteamIds, freeSlug, gameSlug, levelsOf, officialDoc, steamDoc, type OfficialGame } from "./classes/pcgames/build";
import official from "./classes/pcgames/official.json";
import { EXTRA_STEAM_IDS, readSteamGame, topSteamIds } from "./classes/pcgames/steam";
import type { PcGameDoc } from "./classes/pcgames/types";

/** Cuántos de los más vendidos se siguen. Medido: del puesto 3.000 en adelante son juegos que casi nadie busca. */
const TOP_GAMES = 3_000;
const PER_RUN = 400;
/** Steam corta en unos 200 pedidos cada 5 minutos: 1,6 s deja aire. */
const PAUSE_MS = 1_600;
const MAX_FAILURES_IN_A_ROW = 5;

const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
type Stored = PcGameDoc & { skipped?: true };

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const limit = Number(process.argv.find((arg) => arg.startsWith("--limit="))?.slice(8)) || PER_RUN;
  if (dryRun) {
    const json = process.argv.find((arg) => arg.startsWith("--json="))?.slice(7);
    const top = await topSteamIds(200, pause);
    const count = Math.min(limit, json ? 200 : 5);
    console.log(`[pc-games] ${top.length} juegos en la lista; leo ${count}`);
    const docs = (official as OfficialGame[]).map(officialDoc);
    const taken = new Set(docs.map((doc) => doc.slug));
    for (const [index, id] of top.slice(0, count).entries()) {
      const game = await readSteamGame(id);
      const slug = game && freeSlug(game.name, id, taken);
      if (slug) docs.push(steamDoc(id, game, index + 1, slug, new Date().toISOString()));
      if (!json) console.log(id, JSON.stringify(slug ? docs.at(-1) : null));
      if (slug) taken.add(slug);
      await pause();
    }
    if (json) writeFileSync(json, JSON.stringify(docs));
    process.exit(0);
  }
  if (!appDbConfigured()) {
    console.error("[pc-games] APP_MONGO_URI no está definida. No se corre.");
    process.exit(1);
  }
  await appConnection().asPromise();
  const now = new Date();
  const stored = (await PcGameModel.find({}).select({ _id: 0, __v: 0 }).lean()) as unknown as Stored[];
  const bySteam = new Map(stored.flatMap((doc) => (doc.steamId ? [[doc.steamId, doc] as const] : [])));
  const taken = new Set(stored.map((doc) => doc.slug));

  // 1. Los que no están en Steam, del archivo versionado. Si Steam también lo tiene, vale el del editor.
  const manual = (official as OfficialGame[]).map(officialDoc);
  const manualSlugs = new Set(manual.map((doc) => doc.slug));
  for (const doc of manual) {
    await PcGameModel.updateOne({ slug: doc.slug }, { $set: doc }, { upsert: true });
    taken.add(doc.slug);
  }

  // 2. Rehacer niveles y puesto de lo guardado, escribiendo sólo lo que cambió.
  const top = await topSteamIds(TOP_GAMES, pause);
  const ranks = new Map(top.map((id, index) => [id, index + 1]));
  const changes = stored.flatMap((doc) => {
    if (doc.skipped || !doc.steamId) return [];
    const levels = levelsOf(doc.fields);
    const rank = ranks.get(doc.steamId) ?? (top.length >= TOP_GAMES / 2 ? Math.max(doc.rank, top.length + 1) : doc.rank);
    const same = JSON.stringify(levels) === JSON.stringify({ min: doc.min, rec: doc.rec, comparable: doc.comparable });
    return same && rank === doc.rank ? [] : [{ updateOne: { filter: { slug: doc.slug }, update: { $set: { ...levels, rank } } } }];
  });
  if (changes.length) await PcGameModel.bulkWrite(changes as never, { ordered: false });

  // 3. Leer lo que falta y lo vencido.
  const due = dueSteamIds([...EXTRA_STEAM_IDS, ...top], new Map([...bySteam].map(([id, doc]) => [id, doc.readAt])), now, limit);
  let read = 0;
  let skipped = 0;
  let failed = 0;
  let inARow = 0;
  for (const id of due) {
    try {
      const answer = await readSteamGame(id);
      const game = answer && manualSlugs.has(gameSlug(answer.name)) ? null : answer;
      const known = bySteam.get(id);
      const readAt = new Date().toISOString();
      if (game) {
        const slug = known && !known.skipped ? known.slug : freeSlug(game.name, id, taken);
        taken.add(slug);
        await PcGameModel.updateOne({ steamId: id }, { $set: steamDoc(id, game, ranks.get(id) ?? known?.rank ?? TOP_GAMES, slug, readAt), $unset: { skipped: 1 } }, { upsert: true });
        read++;
      } else {
        // Una ficha buena que Steam deja de mostrar conserva sus requisitos: el juego sigue existiendo.
        await PcGameModel.updateOne({ steamId: id }, known && !known.skipped ? { $set: { readAt } } : { $set: { slug: `omitido-${id}`, skipped: true, comparable: false, readAt } }, { upsert: true });
        skipped++;
      }
      inARow = 0;
    } catch (error) {
      failed++;
      if (++inARow >= MAX_FAILURES_IN_A_ROW) {
        console.warn(`[pc-games] ${inARow} fallas seguidas (${(error as Error).message}): sigue la próxima corrida`);
        break;
      }
    }
    await pause();
  }
  const comparable = await PcGameModel.countDocuments({ comparable: true });
  console.log(`[pc-games] ${read} leídos, ${skipped} omitidos, ${failed} fallidos de ${due.length}; ${changes.length} rehechos; ${comparable} juegos comparables`);
  // Steam caído del todo: ni la lista ni una ficha.
  process.exit(!top.length && !read ? 1 : 0);
}

main().catch((error) => {
  console.error("[pc-games]", error);
  process.exit(1);
});
