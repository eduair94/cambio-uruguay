// Llamados públicos abiertos (pm2 `currency-llamados`, dos veces por día) para
// /llamados-publicos-uruguay. Lee la API pública de Uruguay Concursa, guarda cada llamado que no es
// docente y le pide a Claude (Haiku) qué pide cada uno, con la frase que lo prueba, sólo cuando es nuevo
// o cambió su texto. Cada llamado se guarda apenas está: una corrida cortada no pierde lo ya pagado.
//
// `--dry-run` lee sin base ni IA; `--ai` agrega la lectura; con `--json=<archivo>` deja lo que leería la
// API, que el app muestra en desarrollo con LLAMADOS_PREVIEW_FILE.
import "./sentry_job";
import "dotenv/config";

import fs from "fs";
import { montevideoDay } from "./classes/apikeys/window";
import { appDbConfigured } from "./classes/appdb";
import { readWithClaude } from "./classes/llamados/reading";
import { refreshCalls, type RefreshResult } from "./classes/llamados/refresh";
import { uruguayConcursa } from "./classes/llamados/source";
import { loadCalls, pruneClosed, saveCall, saveMeta, unlistMissing } from "./classes/llamados/store";
import type { PublicCall } from "./classes/llamados/types";

const now = new Date();
const day = montevideoDay(now);

function report(result: RefreshResult): void {
  const { callIds, teaching, readings, pending, failed } = result;
  console.log(
    `[llamados] ${callIds.length} llamados y ${teaching} docentes; ${readings} lecturas nuevas, ` +
      `${pending.length} sin lectura, ${failed.length} detalles sin leer`
  );
}

const metaOf = (result: RefreshResult) => ({
  checkedAt: now.toISOString(),
  calls: result.callIds.length,
  teaching: result.teaching,
});

async function sync(): Promise<void> {
  if (!appDbConfigured()) {
    throw new Error("falta APP_MONGO_URI: los llamados viven en la base del app (el MONGO_URI de app/.env)");
  }
  const result = await refreshCalls({
    day,
    source: uruguayConcursa,
    previous: await loadCalls(),
    read: readWithClaude,
    onCall: saveCall,
  });
  const unlisted = await unlistMissing(result.callIds);
  const pruned = await pruneClosed(now);
  await saveMeta(metaOf(result));
  report(result);
  console.log(`[llamados] ${unlisted} salieron de la lista, ${pruned} viejos borrados`);
}

async function preview(jsonFile: string | undefined): Promise<void> {
  const calls: PublicCall[] = [];
  const result = await refreshCalls({
    day,
    source: uruguayConcursa,
    previous: [],
    read: process.argv.includes("--ai") ? readWithClaude : async () => null,
    onCall: async call => void calls.push(call),
  });
  report(result);
  if (jsonFile) fs.writeFileSync(jsonFile, JSON.stringify({ meta: metaOf(result), calls }, null, 1));
}

const jsonFile = process.argv.find(arg => arg.startsWith("--json="))?.slice("--json=".length);
(process.argv.includes("--dry-run") ? preview(jsonFile) : sync()).then(
  () => process.exit(0),
  error => {
    console.error("[llamados]", error);
    process.exit(1);
  }
);
