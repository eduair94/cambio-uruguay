// Completa la tanda revisada (classes/incubadoras/reviewed*.json) con lo que falta y guarda cada
// respuesta apenas llega: cortarlo a la mitad no pierde nada de lo pagado. Después hay que LEER el diff.
//
//   npm run incubadoras_review -- evaluations            → las evaluaciones que faltan
//   npm run incubadoras_review -- dossiers               → las investigaciones que faltan
//   npm run incubadoras_review -- dossiers <clave>…      → rehace esas, sin volver a pagar las ya contestadas (`cie-ort:<slug>`, `anii:<slug>`)
//
// Gasta crédito de la API de Claude (Opus): unos centavos de dólar por evaluación y unos 30 por
// investigación, que además necesita ANTHROPIC_GROUNDED=1. No toca ninguna base.
import "dotenv/config";
import fs from "fs";
import path from "path";
import { anthropicConfigured, anthropicUsage, claudeGroundedEnabled } from "../../classes/anthropic";
import { evaluateWithClaude, evaluationHash } from "../../classes/incubadoras/evaluate";
import { politeHttp } from "../../classes/incubadoras/http";
import { readArchive, readCitedPage } from "../../classes/incubadoras/pages";
import { askClaudeFindings, researchHash, researchProject, type AskFindings } from "../../classes/incubadoras/research";
import { REVIEWED, saveReviewed, type Reviewed } from "../../classes/incubadoras/reviewed";
import { SOURCES } from "../../classes/incubadoras/sources";
import type { IdeaSource } from "../../classes/incubadoras/sources/source";
import { projectKey, type Dossier, type EvaluationRecord, type ProjectSheet } from "../../classes/incubadoras/types";

const CONCURRENCY = 6;
const keyOf = (sheet: ProjectSheet): string => projectKey(sheet.source, sheet.slug);

interface Task<T> {
  hashOf: (sheet: ProjectSheet) => string;
  run: (sheet: ProjectSheet, day: string) => Promise<T | null>;
}

// Lo que contestó la IA se guarda antes de comprobarlo: si se corrige verify.ts, volver a correr con la
// misma clave rehace la comprobación sin pagar otra vez.
const ANSWERS_DIR = path.resolve(".scratch/data/incubadoras-answers");

function rememberedAsk(sheet: ProjectSheet): AskFindings {
  const file = path.join(ANSWERS_DIR, `${sheet.source}-${sheet.slug}-${researchHash(sheet)}.json`);
  return async prompt => {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
    const reply = await askClaudeFindings(prompt);
    if (reply) {
      fs.mkdirSync(ANSWERS_DIR, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(reply, null, 1));
    }
    return reply;
  };
}

const TASKS: { evaluations: Task<EvaluationRecord>; dossiers: Task<Dossier> } = {
  evaluations: { hashOf: evaluationHash, run: evaluateWithClaude },
  dossiers: {
    hashOf: researchHash,
    run: (sheet, day) => 
      researchProject(sheet, { day, readPage: readCitedPage, archiveOf: readArchive, ask: rememberedAsk(sheet) }),
  },
};

async function readSheets(source: IdeaSource): Promise<ProjectSheet[]> {
  const http = politeHttp();
  const sheets: ProjectSheet[] = [];
  for (const url of (await source.readList(http)).urls) {
    const sheet = source.parseSheet(await http.get(url), url);
    if (sheet) sheets.push(sheet);
  }
  return sheets;
}

async function complete<K extends keyof Reviewed>(kind: K, redo: ReadonlySet<string>): Promise<void> {
  const { hashOf, run } = TASKS[kind] as Task<Reviewed[K][string]>;
  const day = new Date().toISOString().slice(0, 10);
  const records = { ...REVIEWED[kind] } as Record<string, Reviewed[K][string]>;
  const isDue = (sheet: ProjectSheet): boolean => {
    // Lo que el sitio no publica (cannabis, apuestas) no se investiga.
    if (kind === "dossiers" && REVIEWED.evaluations[keyOf(sheet)]?.outOfScope) return false;
    return redo.size ? redo.has(keyOf(sheet)) : records[keyOf(sheet)]?.hash !== hashOf(sheet);
  };

  const queue = (await Promise.all(SOURCES.map(readSheets))).flat().filter(isDue);
  console.log(`${queue.length} fichas pendientes`);

  const missing: string[] = [];
  const worker = async (): Promise<void> => {
    for (let sheet = queue.shift(); sheet; sheet = queue.shift()) {
      const record = await run(sheet, day);
      if (!record) {
        missing.push(keyOf(sheet));
        continue;
      }
      records[keyOf(sheet)] = record;
      saveReviewed(kind, records as Reviewed[K]);
      console.log(`listo ${keyOf(sheet)} · quedan ${queue.length}`);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const usd = anthropicUsage().reduce((sum, row) => sum + row.costUsd, 0);
  console.log(`total ${Object.keys(records).length} · sin respuesta: ${missing.join(", ") || "ninguna"} · US$ ${usd.toFixed(2)}`);
}

async function main(): Promise<void> {
  const [kind, ...keys] = process.argv.slice(2);
  if (kind !== "evaluations" && kind !== "dossiers") throw new Error("falta decir qué completar: evaluations o dossiers");
  if (!anthropicConfigured()) throw new Error("no hay ninguna clave de Claude configurada (ver classes/anthropic.ts)");
  if (kind === "dossiers" && !claudeGroundedEnabled()) throw new Error("la búsqueda web necesita ANTHROPIC_GROUNDED=1");
  await complete(kind, new Set(keys));
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
