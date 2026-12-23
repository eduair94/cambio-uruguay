// Ideas de emprendimientos que se detuvieron (pm2 `currency-incubadoras`, semanal) para
// /ideas-de-negocio-para-retomar-uruguay. Lee las listas y las fichas públicas del CIE de la ORT
// y de ANII (classes/incubadoras/sources/), comprueba si el sitio propio de cada proyecto contesta y
// evalúa con Claude sólo lo que es nuevo o cambió. Cada proyecto se guarda apenas está: una corrida
// cortada no pierde lo ya pagado. Una fuente que falla no frena a la otra, conserva lo guardado y hace
// que la corrida salga con 1.
//
// `--dry-run` lee todo sin base y sin IA; con `--json=<archivo>` deja lo que leería la API, que el app
// muestra en desarrollo con INCUBADORAS_PREVIEW_FILE.
import "./sentry_job";
import "dotenv/config";

import fs from "fs";
import { montevideoDay } from "./classes/apikeys/window";
import { appDbConfigured } from "./classes/appdb";
import { evaluateWithClaude } from "./classes/incubadoras/evaluate";
import { politeHttp } from "./classes/incubadoras/http";
import { refreshSource, type RefreshResult } from "./classes/incubadoras/refresh";
import { REVIEWED } from "./classes/incubadoras/reviewed";
import { SOURCES } from "./classes/incubadoras/sources";
import type { IdeaSource } from "./classes/incubadoras/sources/source";
import { loadProjects, saveCounts, saveProject, unlistMissing } from "./classes/incubadoras/store";
import { INCUBATORS_META_KEY, type IncubatedProject, type IncubatedProjectMeta } from "./classes/incubadoras/types";

const day = montevideoDay(new Date());
const http = politeHttp();

function report(source: IdeaSource, result: RefreshResult): void {
  const { counts, evaluated, pending, failedSheets } = result;
  console.log(
    `[incubadoras] ${source.id}: ${counts.stopped} detenidos, ${counts.finished ?? "?"} terminados, ` +
      `${counts.active ?? "?"} en curso; ${evaluated} evaluados hoy, ${failedSheets.length} fichas sin leer`
  );
  if (pending.length) console.warn(`[incubadoras] ${source.id} sin evaluación vigente: ${pending.join(", ")}`);
}

async function syncSource(source: IdeaSource): Promise<void> {
  const result = await refreshSource(source, {
    day,
    http,
    previous: await loadProjects(source.id),
    reviewed: REVIEWED,
    evaluate: evaluateWithClaude,
    onProject: saveProject,
  });
  const unlisted = await unlistMissing(source.id, result.urls);
  await saveCounts(source.id, result.counts, day);
  report(source, result);
  if (unlisted) console.log(`[incubadoras] ${source.id}: ${unlisted} salieron de la lista`);
}

const projects: IncubatedProject[] = [];
const meta: IncubatedProjectMeta = { key: INCUBATORS_META_KEY, checkedAt: day, counts: {} };

async function previewSource(source: IdeaSource): Promise<void> {
  const result = await refreshSource(source, {
    day,
    http,
    previous: [],
    reviewed: REVIEWED,
    evaluate: async () => null,
    onProject: async project => void projects.push(project),
  });
  meta.counts[source.id] = result.counts;
  report(source, result);
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!dryRun && !appDbConfigured()) {
    throw new Error("falta APP_MONGO_URI: las ideas viven en la base del app (el MONGO_URI de app/.env)");
  }
  const failed: string[] = [];
  for (const source of SOURCES) {
    try {
      await (dryRun ? previewSource(source) : syncSource(source));
    } catch (error) {
      console.error(`[incubadoras] ${source.id} falló:`, error);
      failed.push(source.id);
    }
  }
  const jsonFile = process.argv.find(arg => arg.startsWith("--json="))?.slice("--json=".length);
  if (dryRun && jsonFile) fs.writeFileSync(jsonFile, JSON.stringify({ meta, projects }, null, 1));
  if (failed.length) throw new Error(`fuentes con error: ${failed.join(", ")}`);
}

main().then(
  () => process.exit(0),
  error => {
    console.error("[incubadoras]", error);
    process.exit(1);
  }
);
