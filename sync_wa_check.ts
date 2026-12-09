// ¿Los teléfonos de las mesas de contactos (autos y viviendas) tienen WhatsApp? Barrido con la API
// del WhatsApp Checker (clave propia de este sitio en `WHATSAPP_CHECKER_KEY`) → APP DB
// `phonewachecks`, que las mesas cruzan por número. Ver docs/app/CONTACTOS_WHATSAPP.md.
//
// Inerte sin la clave: sale con 0 y una línea en el log. `--dry-run` consulta hasta 20 números y no
// escribe; `--limit=N` cambia el tope de la corrida.
import "./sentry_job";
import "dotenv/config";
import { appDbConfigured } from "./classes/appdb";
import { BATCH_SIZE, CheckerError, checkBatch, checkerConfig } from "./classes/wacheck/client";
import {
  contactPhones, countByStatus, ensureIndexes, loadFailingSince, loadRecords, saveHealth, saveRecords,
} from "./classes/wacheck/store";
import { checkerNumber, nextRecord, pickDue, readVerdict, type CheckerEntry, type WaCheckRecord } from "./classes/wacheck/verdict";

const number = (name: string, fallback: number): number => {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};
const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const limitArg = args.find(arg => arg.startsWith("--limit="));
const LIMIT = dryRun ? 20 : limitArg ? Math.max(1, Number(limitArg.split("=")[1]) || 1) : number("WA_CHECK_MAX", 6000);
/** El rol de la clave admite un pedido cada 0,5 s; con 0,7 s nunca se cobra un 429. */
const GAP_MS = number("WA_CHECK_GAP_MS", 700);
/** Reloj de pared: la corrida horaria no se pisa con la siguiente. */
const MAX_MINUTES = number("WA_CHECK_MAX_MINUTES", 40);
/** Tres lotes seguidos sin un solo veredicto = el checker está caído; no tiene sentido seguir. */
const DEAD_BATCHES = 3;

async function main(): Promise<void> {
  const config = checkerConfig();
  if (!config) {
    console.log("[contactos-whatsapp] sin WHATSAPP_CHECKER_KEY: nada que hacer");
    return;
  }
  if (!appDbConfigured()) throw new Error("falta APP_MONGO_URI");
  if (process.env.WA_CHECK_ENABLED === "0") {
    console.log("[contactos-whatsapp] apagado (WA_CHECK_ENABLED=0)");
    return;
  }

  const started = Date.now();
  if (!dryRun) await ensureIndexes();
  const { phones, bySource, optedOut } = await contactPhones();
  const records = await loadRecords(phones);
  const due = pickDue(phones, records, started, Number.MAX_SAFE_INTEGER);
  const queue = due.slice(0, LIMIT);
  console.log(
    `[contactos-whatsapp] ${phones.length} números (autos ${bySource.autos}, ML ${bySource.autosMl}, viviendas ${bySource.viviendas}; ${optedOut} con baja), ` +
      `${records.size} ya guardados, ${due.length} para consultar, esta corrida ${queue.length}${dryRun ? " (dry-run)" : ""}`
  );

  const stats = { checked: 0, yes: 0, no: 0, failed: 0 };
  let deadStreak = 0;
  let note: string | null = null;
  let fatal: CheckerError | null = null;

  for (let i = 0; i < queue.length; i += BATCH_SIZE) {
    if (Date.now() - started > MAX_MINUTES * 60_000) {
      note = `cortado por reloj a los ${MAX_MINUTES} min`;
      break;
    }
    if (i) await sleep(GAP_MS);
    const batch = queue.slice(i, i + BATCH_SIZE);
    const numbers = batch.map(phone => checkerNumber(phone)!);
    let answers: Map<string, CheckerEntry>;
    try {
      answers = await checkBatch(config, numbers);
    } catch (error) {
      if (error instanceof CheckerError && !error.retryable) {
        fatal = error;
        note = `el checker rechazó el pedido (¿la clave?): ${error.message}`;
        break;
      }
      answers = new Map();
    }

    const nowIso = new Date().toISOString();
    const next: WaCheckRecord[] = [];
    let settled = 0;
    for (const phone of batch) {
      const verdict = readVerdict(answers.get(checkerNumber(phone)!));
      if (verdict.status) {
        settled++;
        stats[verdict.status]++;
      } else stats.failed++;
      next.push(nextRecord(phone, records.get(phone), verdict, nowIso));
    }
    stats.checked += batch.length;
    if (dryRun) {
      for (const record of next) console.log(`  ${record.phone.slice(0, 7)}… ${record.status ?? `sin veredicto (${record.lastError})`}`);
    } else await saveRecords(next);

    deadStreak = settled ? 0 : deadStreak + 1;
    if (deadStreak >= DEAD_BATCHES) {
      note = `${DEAD_BATCHES} lotes seguidos sin veredicto: el checker no contesta`;
      break;
    }
  }

  console.log(
    `[contactos-whatsapp] consultados ${stats.checked}: con WhatsApp ${stats.yes}, sin WhatsApp ${stats.no}, sin veredicto ${stats.failed}` +
      `${note ? ` — ${note}` : ""} (${Math.round((Date.now() - started) / 1000)} s)`
  );
  if (dryRun) return;

  const broken = Boolean(fatal) || (stats.checked > 0 && stats.yes + stats.no === 0);
  const previousFailing = await loadFailingSince();
  await saveHealth({
    lastRunAt: new Date().toISOString(),
    checked: stats.checked,
    settled: stats.yes + stats.no,
    failed: stats.failed,
    due: Math.max(0, due.length - stats.checked),
    totals: await countByStatus(),
    note,
    failingSince: broken ? previousFailing ?? new Date().toISOString() : null,
  });
  if (broken) process.exitCode = 1;
}

main()
  .catch(error => {
    console.error("[contactos-whatsapp] falló:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => setTimeout(() => process.exit(), 250));
