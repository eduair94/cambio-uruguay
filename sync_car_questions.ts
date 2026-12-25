// Las preguntas de compra de r/AutosUy, contestadas con los avisos del directorio
// (pm2 `currency-car-questions`, diario 10:47 UTC, después de la diaria de autos).
//
// Publica en /autos-usados-uruguay/preguntas/<slug>. NO publica nada en Reddit: las cuentas del sitio
// están suspendidas desde el 7/10/2026. Ver docs/app/PREGUNTAS_AUTOS.md.
//
// Flags:
//   --dry-run          lee, clasifica e imprime; no escribe
//   --days=N           días de hilos que se leen (365)
//   --classify-max=N   hilos nuevos que se clasifican como máximo (400)
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { classifyBatch } from "./classes/carquestions/classify";
import { refreshCarQuestions } from "./classes/carquestions/refresh";
import { loadQuestionCatalog, mongoQuestionStore, QUESTIONS_PATH } from "./classes/carquestions/store";
import { geminiCapped } from "./classes/gemini";
import { llmConfigured } from "./classes/llm";
import { notifyAdmin } from "./classes/notify";
import { fetchNewPostsSince, redditConfigured } from "./classes/reddit";

const SUB = "AutosUy";
const SITE = "https://cambio-uruguay.com";

function flagValue(name: string): number | undefined {
  const raw = process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split("=")[1];
  const value = Number(raw);
  return raw && Number.isInteger(value) && value > 0 ? value : undefined;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI no está configurado: el catálogo de autos y las preguntas viven en la base del app");
  if (!redditConfigured()) throw new Error("faltan REDDIT_CLIENT_ID / REDDIT_CLIENT_SECRET");
  if (!llmConfigured()) {
    if (!geminiCapped()) throw new Error("no hay ningún modelo configurado para clasificar los hilos");
    console.warn("[car-questions] sin modelo hasta el mes que viene (tope de gasto): se recalculan las respuestas y los hilos nuevos esperan");
  }

  const summary = await refreshCarQuestions(
    {
      fetchThreads: (since) => fetchNewPostsSince(SUB, since, { maxPages: 10 }),
      loadCatalog: () => loadQuestionCatalog(),
      classify: (posts, models) => classifyBatch(posts, models, new Date().getFullYear()),
      store: mongoQuestionStore,
    },
    { dryRun, days: flagValue("days"), classifyMax: flagValue("classify-max") }
  );

  const { byKind } = summary;
  console.log(
    `[car-questions] ${summary.fetched} hilos, ${summary.classified} clasificados ` +
      `(${byKind.search} búsquedas, ${byKind.compare} comparaciones, ${byKind.covered} con página, ${byKind.other} de otra cosa), ` +
      `${summary.questions} preguntas, ${summary.indexable} con respuesta, ${summary.linked} hilos enlazados${dryRun ? " (DRY RUN)" : ""}`
  );
  for (const slug of summary.created) console.log(`  + ${QUESTIONS_PATH}/${slug}`);
  if (dryRun) for (const row of summary.answers) console.log(`  ${row.indexable ? "sí" : "no"}\t${row.asks}\t${row.total ?? "-"}\t${row.slug}`);
  if (summary.aborted) throw new Error(`no se escribió nada: ${summary.aborted}`);
  if (!summary.fetched) throw new Error(`r/${SUB} no devolvió hilos (¿credenciales o Reddit caído?); las respuestas sí se recalcularon`);
  if (summary.failedBatches && !summary.classified && !geminiCapped()) throw new Error(`el modelo no contestó ningún lote (${summary.failedBatches})`);

  if (!dryRun && summary.created.length) {
    const links = summary.created.slice(0, 5).map((slug) => `• ${SITE}${QUESTIONS_PATH}/${slug}`).join("\n");
    await notifyAdmin(`*Preguntas de autos: ${summary.created.length} páginas nuevas*\n${links.replace(/_/g, "\\_")}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("[car-questions]", error?.message || error);
    process.exit(1);
  });
