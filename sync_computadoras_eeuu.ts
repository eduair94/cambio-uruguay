// Cuánto salen en EE.UU. los procesadores, placas, memorias y discos que se usan para armar una PC
// (pm2 `currency-computadoras-eeuu`), para decir en `/armar-pc-uruguay` qué conviene traer en un envío
// de hasta US$ 200. Ver `classes/computadoras/abroad.ts` y docs/app/COMPUTADORAS.md.
//
// Cada corrida recoge lo que pidió la anterior y pide lo que venció. Los pedidos se guardan apenas se
// pagan: un corte entre los dos pasos no pierde plata. Con el tope del mes alcanzado sigue recogiendo
// y deja de pedir. INERTE sin `DATAFORSEO_AUTH` (o el archivo que escribe el deploy).
//
// `--dry-run` imprime a quién le tocaría y no gasta ni escribe.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { ABROAD_MODELS_PER_RUN, ABROAD_MONTHLY_USD, ABROAD_TASK_USD, abroadAlive, abroadDue, abroadQuery, abroadSearches, abroadTargets, credibleAbroad, mergeAbroad, readAbroadResults } from "./classes/computadoras/abroad";
import { fetchAbroadTask, postAbroadTasks } from "./classes/computadoras/sources/dataforseo";
import { loadMeta, loadPublishedParts, saveMeta } from "./classes/computadoras/store";
import { ABROAD_ID, ABROAD_TASKS_ID, BUILD_GRID_ID, type AbroadPrice, type AbroadTask, type AbroadTasks, type BuildGrid } from "./classes/computadoras/types";
import { dataForSeoAuth } from "./classes/demand/dataforseo";

const PARALLEL = 5;

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!appDbConfigured()) {
    console.error("[computadoras-eeuu] APP_MONGO_URI no está definida. No se corre.");
    process.exit(1);
  }
  const auth = dataForSeoAuth();
  if (!auth && !dryRun) {
    console.log("[computadoras-eeuu] sin credencial de DataForSEO: no hay de dónde leer.");
    process.exit(0);
  }
  await appConnection().asPromise();
  const now = new Date();
  const at = now.toISOString();
  const month = at.slice(0, 7);
  const [offers, grid, storedPrices, storedTasks] = await Promise.all([
    loadPublishedParts(),
    loadMeta<BuildGrid>(BUILD_GRID_ID),
    loadMeta<{ prices: AbroadPrice[] }>(ABROAD_ID),
    loadMeta<AbroadTasks>(ABROAD_TASKS_ID),
  ]);
  const targets = abroadTargets(offers, grid);
  const labels = new Map(targets.map((target) => [target.slug, target.label]));
  const tasks: AbroadTasks = { pending: abroadAlive(storedTasks?.pending ?? [], now), asked: storedTasks?.asked ?? {}, spend: storedTasks?.spend ?? {} };
  if (dryRun) {
    const due = abroadDue(targets, tasks, now);
    console.log(`[computadoras-eeuu] ${targets.length} modelos, ${tasks.pending.length} pedidos en vuelo, tocaría preguntar por ${due.length}: ${due.map((target) => target.slug).join(", ")}`);
    process.exit(0);
  }

  // 1. Recoger.
  const read: AbroadPrice[] = [];
  const waiting: AbroadTask[] = [];
  let done = 0;
  let failed = 0;
  for (let index = 0; index < tasks.pending.length; index += PARALLEL) {
    await Promise.all(
      tasks.pending.slice(index, index + PARALLEL).map(async (task) => {
        const answer = await fetchAbroadTask(task, auth!);
        if (answer.state === "waiting") waiting.push(task);
        else if (answer.state === "failed") failed++;
        else {
          done++;
          read.push(...readAbroadResults(answer.items, task.source, at.slice(0, 10), labels));
        }
      })
    );
  }
  const prices = credibleAbroad(mergeAbroad(storedPrices?.prices ?? [], read, now), offers);
  if (done) await saveMeta(ABROAD_ID, { generatedAt: at, prices }, at);
  tasks.pending = waiting;
  await saveMeta(ABROAD_TASKS_ID, tasks, at);
  console.log(`[computadoras-eeuu] recogidos ${done} pedidos (${failed} fallidos, ${waiting.length} en cola): ${read.length} precios leídos, ${prices.length} vigentes de ${new Set(prices.map((row) => row.slug)).size} modelos`);

  // 2. Pedir lo que venció, hasta donde alcance el mes.
  const cap = Number(process.env.COMPUTADORAS_US_MONTHLY_USD) || ABROAD_MONTHLY_USD;
  const room = Math.max(0, cap - (tasks.spend[month] ?? 0));
  const perModel = ABROAD_TASK_USD.google * 2 + ABROAD_TASK_USD.amazon;
  const due = abroadDue(targets, tasks, now, Math.min(ABROAD_MODELS_PER_RUN, Math.floor(room / perModel)));
  if (!due.length) {
    console.log(`[computadoras-eeuu] nada para pedir${room < perModel ? `: se llegó al tope de US$ ${cap} del mes` : ""}`);
    process.exit(0);
  }
  let accepted = 0;
  for (const { search, targets: asked } of abroadSearches(due)) {
    const posted = await postAbroadTasks(search === "amazon" ? "amazon" : "google", asked.map(({ slug, label }) => ({ slug, query: abroadQuery(slug, label, search) })), auth!, at);
    if (posted.error) console.error(`[computadoras-eeuu] ${search}: ${posted.error}`);
    accepted += posted.tasks.length;
    tasks.pending.push(...posted.tasks);
    for (const task of posted.tasks) tasks.asked[task.slug] = at;
    tasks.spend[month] = Number(((tasks.spend[month] ?? 0) + posted.costUsd).toFixed(4));
    // Ya está pago: queda guardado antes de seguir.
    await saveMeta(ABROAD_TASKS_ID, tasks, at);
  }
  console.log(`[computadoras-eeuu] pedidos ${due.length} modelos · US$ ${tasks.spend[month]} de ${cap} en ${month}`);
  process.exit(accepted ? 0 : 1);
}

main().catch((error) => {
  console.error(`[computadoras-eeuu] falló: ${String((error as Error)?.message || "Error").slice(0, 300)}`);
  process.exit(1);
});
