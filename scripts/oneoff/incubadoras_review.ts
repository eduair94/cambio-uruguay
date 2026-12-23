// Evalúa las fichas que todavía no están en classes/incubadoras/reviewedEvaluations.json y guarda cada
// respuesta apenas llega: cortarlo a la mitad no pierde nada de lo pagado. Después hay que LEER el diff.
//
//   npm run incubadoras_review             → sólo lo que falta
//   npm run incubadoras_review -- <clave>  → rehace esas (`cie-ort:<slug>`, `anii:<slug>`)
//
// Gasta crédito de la API de Claude (Opus, unos centavos de dólar por ficha). No toca ninguna base.
import "dotenv/config";
import { anthropicConfigured, anthropicUsage } from "../../classes/anthropic";
import { evaluateWithClaude, evaluationHash } from "../../classes/incubadoras/evaluate";
import { politeHttp } from "../../classes/incubadoras/http";
import { REVIEWED, saveReviewed } from "../../classes/incubadoras/reviewed";
import { SOURCES } from "../../classes/incubadoras/sources";
import { projectKey, type ProjectSheet } from "../../classes/incubadoras/types";

const CONCURRENCY = 6;
const keyOf = (sheet: ProjectSheet): string => projectKey(sheet.source, sheet.slug);

async function readSheets(): Promise<ProjectSheet[]> {
  const http = politeHttp();
  const sheets: ProjectSheet[] = [];
  for (const source of SOURCES) {
    for (const url of (await source.readList(http)).urls) {
      const sheet = source.parseSheet(await http.get(url), url);
      if (sheet) sheets.push(sheet);
    }
  }
  return sheets;
}

async function main(): Promise<void> {
  if (!anthropicConfigured()) throw new Error("no hay ninguna clave de Claude configurada (ver classes/anthropic.ts)");
  const redo = new Set(process.argv.slice(2));
  const day = new Date().toISOString().slice(0, 10);
  const evaluations = { ...REVIEWED };
  const isDue = (sheet: ProjectSheet): boolean =>
    redo.size ? redo.has(keyOf(sheet)) : evaluations[keyOf(sheet)]?.hash !== evaluationHash(sheet);

  const queue = (await readSheets()).filter(isDue);
  console.log(`${queue.length} fichas para evaluar`);

  const missing: string[] = [];
  const worker = async (): Promise<void> => {
    for (let sheet = queue.shift(); sheet; sheet = queue.shift()) {
      const evaluation = await evaluateWithClaude(sheet, day);
      if (!evaluation) {
        missing.push(keyOf(sheet));
        continue;
      }
      evaluations[keyOf(sheet)] = evaluation;
      saveReviewed(evaluations);
      console.log(`listo ${keyOf(sheet)}`);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const usd = anthropicUsage().reduce((sum, row) => sum + row.costUsd, 0);
  console.log(`total ${Object.keys(evaluations).length} · sin respuesta: ${missing.join(", ") || "ninguna"} · US$ ${usd.toFixed(2)}`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
