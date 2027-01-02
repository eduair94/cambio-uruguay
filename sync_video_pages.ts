// Una página por video y el resumen de cada semana (pm2 `currency-video-pages`, cada tres horas).
//
// Toma los videos de YouTube de `currency-videos` y los clips de `currency-tiktok-uy`, lee lo que se dice en cada uno
// (`videotranscripts`, lo trae la OMEN 15) y le pide a Claude, con el plan del dueño, un resumen que el código
// comprueba contra el texto. Publica /videos/<slug> y, los lunes, /videos/semana/<slug>.
// Ver docs/app/VIDEO_PAGINAS.md.
//
// Flags:
//   --dry-run   pregunta y muestra, sin guardar
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { askWork } from "./classes/claude_work/queue";
import { stillThere } from "./classes/videopages/alive";
import { refreshVideoPages } from "./classes/videopages/refresh";
import { videoPagesStore } from "./classes/videopages/store";

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI no está configurado: las páginas de los videos viven en la base del app");
  const dryRun = process.argv.includes("--dry-run");
  const log = (line: string): void => console.log(`[video-pages] ${line}`);
  const show = async (what: unknown): Promise<void> => log(`DRY RUN ${JSON.stringify(what)}`);
  const summary = await refreshVideoPages({
    store: dryRun ? { ...videoPagesStore, countFailure: async () => undefined, updatePage: async () => undefined, addPage: show, addWeek: show, countWeekFailure: async () => undefined } : videoPagesStore,
    ask: async question => (await askWork({ ...question, model: "sonnet", web: false }))?.value ?? null,
    stillThere,
    now: () => new Date(),
    log,
  });
  log(JSON.stringify(summary));
  if (!summary.videos) throw new Error("no hay ningún video guardado: ¿corre currency-videos?");
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    console.error("[video-pages]", error?.message || error);
    process.exit(1);
  });
