// Ideas de emprendimientos que se detuvieron (pm2 `currency-incubadoras`, semanal) para
// /ideas-de-negocio-para-retomar-uruguay y la página de cada proyecto. Lee las listas y las fichas
// públicas del CIE de la ORT y de ANII (classes/incubadoras/sources/), comprueba si el sitio propio de
// cada proyecto contesta y le pide a Claude, sólo por lo nuevo o lo que cambió, la evaluación de la idea
// y la investigación de qué pasó con el proyecto. Cada proyecto se guarda apenas está: una corrida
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
import { evaluateWithClaude, evaluationHash } from "./classes/incubadoras/evaluate";
import { politeHttp } from "./classes/incubadoras/http";
import { keeper } from "./classes/incubadoras/keeper";
import { PageSlugs } from "./classes/incubadoras/pageSlug";
import { readArchive, readCitedPage } from "./classes/incubadoras/pages";
import { refreshSource, type RefreshDeps, type RefreshResult } from "./classes/incubadoras/refresh";
import { researchHash, researchProject } from "./classes/incubadoras/research";
import { REVIEWED } from "./classes/incubadoras/reviewed";
import { SOURCES } from "./classes/incubadoras/sources";
import type { IdeaSource } from "./classes/incubadoras/sources/source";
import { loadPageSlugs, loadProjects, saveCounts, saveProject, unlistMissing } from "./classes/incubadoras/store";
import { INCUBATORS_META_KEY, type IncubatedProject, type IncubatedProjectMeta } from "./classes/incubadoras/types";

const MAX_EVALUATIONS = 20;
const MAX_RESEARCHES = 5;
/** Un proyecto se vuelve a investigar al año: puede haber salido una nota, o haber vuelto. */
const RESEARCH_DAYS = 365;

const dryRun = process.argv.includes("--dry-run");
const now = new Date();
const day = montevideoDay(now);
const http = politeHttp();

const evaluations = keeper({
  hashOf: evaluationHash,
  dayOf: evaluation => evaluation.evaluatedAt,
  reviewed: REVIEWED.evaluations,
  ask: sheet => evaluateWithClaude(sheet, day),
  budget: dryRun ? 0 : MAX_EVALUATIONS,
});
const dossiers = keeper({
  hashOf: researchHash,
  dayOf: dossier => dossier.researchedAt,
  reviewed: REVIEWED.dossiers,
  ask: sheet => researchProject(sheet, { day, readPage: readCitedPage, archiveOf: readArchive }),
  budget: dryRun ? 0 : MAX_RESEARCHES,
  staleBefore: montevideoDay(new Date(now.getTime() - RESEARCH_DAYS * 86_400_000)),
});

const refresh = (
  source: IdeaSource,
  deps: Pick<RefreshDeps, "previous" | "pageSlugs" | "onProject">
): Promise<RefreshResult> => refreshSource(source, { day, http, evaluations, dossiers, ...deps });

function report(source: IdeaSource, { counts, failedSheets }: RefreshResult): void {
  console.log(
    `[incubadoras] ${source.id}: ${counts.stopped} detenidos, ${counts.finished ?? "?"} terminados, ` +
      `${counts.active ?? "?"} en curso; ${failedSheets.length} fichas sin leer`
  );
}

function reportQuestions(): void {
  for (const [label, { asked, pending }] of Object.entries({ evaluaciones: evaluations, investigaciones: dossiers })) {
    console.log(`[incubadoras] ${label}: ${asked} preguntas a la IA, ${pending.length} pendientes ${pending.join(", ")}`.trim());
  }
}

async function syncSource(source: IdeaSource, pageSlugs: PageSlugs): Promise<void> {
  const result = await refresh(source, { previous: await loadProjects(source.id), pageSlugs, onProject: saveProject });
  const unlisted = await unlistMissing(source.id, result.urls);
  await saveCounts(source.id, result.counts, day);
  report(source, result);
  if (unlisted) console.log(`[incubadoras] ${source.id}: ${unlisted} salieron de la lista`);
}

const projects: IncubatedProject[] = [];
const meta: IncubatedProjectMeta = { key: INCUBATORS_META_KEY, checkedAt: day, counts: {} };

async function previewSource(source: IdeaSource, pageSlugs: PageSlugs): Promise<void> {
  const result = await refresh(source, { previous: [], pageSlugs, onProject: async project => void projects.push(project) });
  meta.counts[source.id] = result.counts;
  report(source, result);
}

async function main(): Promise<void> {
  if (!dryRun && !appDbConfigured()) {
    throw new Error("falta APP_MONGO_URI: las ideas viven en la base del app (el MONGO_URI de app/.env)");
  }
  const failed: string[] = [];
  const pageSlugs = dryRun ? new PageSlugs() : await loadPageSlugs();
  for (const source of SOURCES) {
    try {
      await (dryRun ? previewSource(source, pageSlugs) : syncSource(source, pageSlugs));
    } catch (error) {
      console.error(`[incubadoras] ${source.id} falló:`, error);
      failed.push(source.id);
    }
  }
  reportQuestions();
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
