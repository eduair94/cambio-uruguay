// Qué opinan de cada modelo de auto quienes lo tienen (pm2 `currency-car-reviews`, dos veces por día).
//
// Lee hilos públicos de comunidades de autos de Uruguay, Argentina, Brasil y Chile por la API oficial de
// Reddit, y Claude Haiku (en la OMEN 15, con el plan del dueño) separa las opiniones de quien tiene o tuvo
// el auto. NO publica nada en Reddit, no guarda nombres y borra cada texto al clasificarlo. Con eso y los
// votos del sitio arma `carreviewreports`; `currency-autos` copia el puntaje a cada aviso.
// Ver docs/app/AUTOS.md, «Puntaje de dueños».
//
// Flags:
//   --score-only   rehace los puntajes con lo guardado, sin leer ni preguntar
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { buildCarDictionary } from "./classes/autos/catalog/dictionary";
import { loadKnownCars } from "./classes/autos/newStore";
import { loadVocabularies } from "./classes/autos/store";
import { REVIEW_LIMITS, refreshCarReviews } from "./classes/carreviews/refresh";
import { reviewStore } from "./classes/carreviews/store";
import { askWork } from "./classes/claude_work/queue";
import { fetchComments, redditConfigured, searchPostsOrNull } from "./classes/reddit";

/** Un diccionario más chico que esto es una lectura rota: ningún comentario encontraría su auto. */
const MIN_DICTIONARY_MODELS = 200;

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI no está configurado: las opiniones viven en la base del app");
  if (!redditConfigured()) throw new Error("faltan REDDIT_CLIENT_ID / REDDIT_CLIENT_SECRET");
  const secret = process.env.API_ADMIN_TOKEN;
  if (!secret) throw new Error("falta API_ADMIN_TOKEN: sin él no se puede guardar una huella en lugar del nombre");
  const dictionary = buildCarDictionary(await loadKnownCars(), await loadVocabularies());
  if (dictionary.models.length < MIN_DICTIONARY_MODELS) throw new Error(`el diccionario de autos tiene ${dictionary.models.length} modelos`);

  const scoreOnly = process.argv.includes("--score-only");
  const summary = await refreshCarReviews(
    {
      search: (sub, query) => searchPostsOrNull(sub, query, { t: "all", sort: "relevance", maxPages: 1 }),
      comments: (sub, postId) => fetchComments(sub, postId, undefined, 0),
      ask: async question => (await askWork({ ...question, model: "haiku", web: false }))?.value ?? null,
      store: reviewStore,
      now: () => new Date(),
      log: line => console.log(`[car-reviews] ${line}`),
    },
    dictionary,
    { secret, limits: scoreOnly ? { ...REVIEW_LIMITS, redditCalls: 0, questionsPerRun: 0 } : REVIEW_LIMITS },
  );
  console.log(`[car-reviews] ${JSON.stringify(summary)}`);
  if (summary.silentSubs.length) throw new Error(`no contestó ninguna búsqueda: r/${summary.silentSubs.join(", r/")} (¿cerrada, o cambió de nombre? classes/carreviews/themes.ts)`);
  if (summary.redditDown) throw new Error("Reddit no contestó las búsquedas de tres modelos seguidos; los puntajes sí se rehicieron");
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    console.error("[car-reviews]", error?.message || error);
    process.exit(1);
  });
