// ¿Qué nombres de inmobiliaria son la misma? Pregunta por cada par en duda a Claude, con búsqueda en la
// web, y completa classes/propertypanel/reviewedLinks.json. Después hay que LEER el diff. Sólo lee la base.
//
//   npm run panel_agency_links                  → cuenta los pares pendientes, no pregunta
//   npm run panel_agency_links -- --ask=150     → pregunta hasta 150
//   … --recheck                                 → vuelve a comprobar todas las respuestas guardadas
//   … --market=<archivo>                        → los datos de un archivo, no de la base
//
// Pregunta con el Claude CLI (el plan de la sesión abierta), nunca con una clave de API. Cada respuesta se
// guarda en .scratch/data/agency-links apenas llega, antes de comprobarla: cortarlo a la mitad no pierde
// nada, y volver a correrlo repite la comprobación sin volver a preguntar.
import "dotenv/config";
import dotenv from "dotenv";
dotenv.config({ path: "app/.env", quiet: true });
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { appConnection } from "../../classes/appdb";
import { loadContactOptOuts } from "../../classes/autos/store";
import { askClaudeCli } from "../../classes/claude_cli";
import { readCitedPage } from "../../classes/incubadoras/pages";
import { loadAgencyContacts, loadBusinesses } from "../../classes/propertypanel/businessStore";
import { LINK_SCHEMA, LINK_SYSTEM, linkPrompt, pendingPairs, type AgencyLink, type LinkAnswer } from "../../classes/propertypanel/links";
import { judgeLink, latestLinks, linkQuestions, REVIEWED_LINKS, type AskLink, type LinkMarket } from "../../classes/propertypanel/linkStore";
import { PANEL_AGENCIES, PANEL_ROWS } from "../../classes/propertypanel/store";

const CONCURRENCY = 5;
const ANSWERS = path.resolve(".scratch/data/agency-links"), REVIEWED = path.resolve("classes/propertypanel/reviewedLinks.json");
const option = (name: string): string | undefined => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

async function market(): Promise<LinkMarket> {
  const file = option("market");
  if (file) {
    const saved = JSON.parse(fs.readFileSync(file, "utf8"));
    return { ...saved, optedOut: new Set(saved.optedOut) };
  }
  process.env.APP_MONGO_URI = process.env.APP_MONGO_URI || process.env.MONGO_URI;
  await appConnection().asPromise();
  const db = appConnection().db!, options = { maxTimeMS: 90_000, batchSize: 5_000 };
  const [agencies, adverts, contacts, businesses, optedOut] = await Promise.all([
    db.collection(PANEL_AGENCIES).find({}, { ...options, projection: { _id: 0 } }).toArray(),
    db.collection(PANEL_ROWS).find({ agencyId: { $ne: null } }, { ...options, projection: { _id: 0, agencyId: 1, agencyBasis: 1, department: 1, neighborhood: 1, listingId: 1, home: 1 } }).toArray(),
    loadAgencyContacts(), loadBusinesses(), loadContactOptOuts(),
  ]);
  return { agencies, adverts, contacts, businesses, optedOut } as unknown as LinkMarket;
}

const answerFile = (prompt: string): string => path.join(ANSWERS, `${crypto.createHash("sha256").update(prompt).digest("hex").slice(0, 16)}.json`);
const ask: AskLink = async prompt => {
  const file = answerFile(prompt);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  const reply = await askClaudeCli<LinkAnswer>(prompt, { system: LINK_SYSTEM, schema: LINK_SCHEMA, web: true, model: "sonnet", timeoutMs: 480_000 }).catch(error => {
    if (error?.constructor?.name === "ClaudePlanLimit") throw error;
    console.warn(`sin respuesta: ${(error as Error).message.slice(0, 160)}`);
    return null;
  });
  if (!reply?.value) return null;
  const kept = { value: reply.value, pages: reply.pages, prompt };
  fs.writeFileSync(file, JSON.stringify(kept, null, 1));
  return kept;
};

async function main(): Promise<void> {
  const started = Date.now(), { pairs, sideOf, sharedHomes } = linkQuestions(await market());
  const today = new Date().toISOString().slice(0, 10), recheck = process.argv.includes("--recheck");
  const pending = recheck ? pairs : pendingPairs(pairs, REVIEWED_LINKS, today);
  console.log(`${pairs.length} pares en duda, ${pending.length} sin respuesta, ${Date.now() - started} ms`);
  const max = recheck ? pairs.length : Number(option("ask") ?? 0), queue = pending.slice(0, max), links: AgencyLink[] = [...REVIEWED_LINKS];
  if (!max) for (const { a, b, reasons } of pending) console.log(`${reasons.join("+")}\t${a.name} (${a.adverts}) ~ ${b.name} (${b.adverts})`);
  fs.mkdirSync(ANSWERS, { recursive: true });
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    for (let pair = queue.shift(); pair; pair = queue.shift()) {
      const a = sideOf(pair.a.id), b = sideOf(pair.b.id), shared = sharedHomes(pair.a.id, pair.b.id);
      const link = await judgeLink(pair, a, b, shared, today, ask, url => readCitedPage(url, "live"));
      if (!link) continue;
      links.push(link);
      const rows = latestLinks(links).sort((x, y) => x.a.localeCompare(y.a) || x.b.localeCompare(y.b));
      fs.writeFileSync(REVIEWED, `[\n${rows.map(row => `  ${JSON.stringify(row)}`).join(",\n")}\n]\n`);
      const said = JSON.parse(fs.readFileSync(answerFile(linkPrompt(a, b, shared)), "utf8")).value as LinkAnswer;
      console.log(`${link.verdict}${said.verdict === link.verdict ? "" : ` (dijo ${said.verdict})`}\t${pair.a.name} ~ ${pair.b.name}\t${link.url ?? (link.homes ? `${link.homes} viviendas en común` : "")}\t${said.reason.slice(0, 220)}\t[quedan ${queue.length}]`);
    }
  }));
}

main().then(() => process.exit(0)).catch(error => { console.error(error); process.exit(1); });
