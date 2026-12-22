// ¿Los teléfonos de las mesas de contactos (autos y viviendas) tienen WhatsApp? Barrido con la API
// del WhatsApp Checker (clave propia de este sitio en `WHATSAPP_CHECKER_KEY`) → APP DB
// `phonewachecks`, que las mesas cruzan por número. Ver docs/app/CONTACTOS_WHATSAPP.md.
//
// Después de los veredictos lee el PERFIL de los números con WhatsApp (`GET /number/{n}`: nombre,
// «info», foto y el perfil comercial de las empresas), que es lo que muestra el popup de las mesas.
//
// Inerte sin la clave: sale con 0 y una línea en el log. `--dry-run` consulta hasta 20 números y 3
// perfiles y no escribe; `--limit=N` cambia el tope de veredictos de la corrida.
import "./sentry_job";
import "dotenv/config";
import { appDbConfigured } from "./classes/appdb";
import { BATCH_SIZE, CheckerError, checkBatch, checkerConfig, fetchProfile, type CheckerConfig } from "./classes/wacheck/client";
import { nextProfileState, pickProfile, pickProfilesDue } from "./classes/wacheck/profile";
import {
  contactPhones, countByStatus, countProfiles, ensureIndexes, loadFailingSince, loadRecords, saveHealth, saveProfileStates,
  saveRecords, type StoredWaCheck,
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
/** Perfiles por corrida: ~800 números con WhatsApp se leen enteros en unas horas y después sólo
 *  los nuevos y los que cumplen el mes. Cada uno es un pedido aparte, que puede ir a WhatsApp. */
const PROFILE_MAX = dryRun ? 3 : number("WA_PROFILE_MAX", 150);
const PROFILE_GAP_MS = number("WA_PROFILE_GAP_MS", 1500);
/** Cinco perfiles seguidos sin respuesta = el checker no contesta perfiles; se sigue la hora que viene. */
const DEAD_PROFILES = 5;

interface ProfileRun {
  read: number;
  failed: number;
  note: string | null;
  fatal: CheckerError | null;
}

/** Lee los perfiles que tocan y los guarda de a uno: un corte a mitad no pierde lo leído. */
async function readProfiles(config: CheckerConfig, records: Map<string, StoredWaCheck>, started: number): Promise<ProfileRun> {
  const queue = pickProfilesDue(records.values(), Date.now(), PROFILE_MAX);
  const run: ProfileRun = { read: 0, failed: 0, note: null, fatal: null };
  let streak = 0;
  console.log(`[contactos-whatsapp] perfiles para leer esta corrida: ${queue.length}`);
  for (const [index, phone] of queue.entries()) {
    if (Date.now() - started > MAX_MINUTES * 60_000) {
      run.note = `perfiles cortados por reloj a los ${MAX_MINUTES} min`;
      break;
    }
    if (index) await sleep(PROFILE_GAP_MS);
    const previous = records.get(phone);
    let result: { profile: ReturnType<typeof pickProfile> } | { error: string };
    try {
      result = { profile: pickProfile(await fetchProfile(config, checkerNumber(phone)!)) };
      run.read++;
      streak = 0;
    } catch (error) {
      if (error instanceof CheckerError && !error.retryable) {
        run.fatal = error;
        run.note = `el checker rechazó el pedido de perfil (¿la clave?): ${error.message}`;
        break;
      }
      result = { error: error instanceof Error ? error.message : String(error) };
      run.failed++;
      streak++;
    }
    const state = nextProfileState(previous, result, new Date().toISOString());
    if (dryRun) {
      const profile = state.profile;
      // Sin nombres en el log: sólo qué clase de cuenta es y qué trajo.
      console.log(
        `  ${phone.slice(0, 7)}… ${"error" in result ? `sin perfil (${result.error})` : profile ? `${profile.isBusiness ? "empresa" : "personal"}, foto ${profile.photoUrl ? "sí" : "no"}, info ${profile.about ? "sí" : "no"}` : "ya no está en WhatsApp"}`
      );
    } else await saveProfileStates([{ phone, state }]);
    if (streak >= DEAD_PROFILES) {
      run.note = `${DEAD_PROFILES} perfiles seguidos sin respuesta`;
      break;
    }
  }
  return run;
}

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
    `[contactos-whatsapp] ${phones.length} números (autos ${bySource.autos}, ML ${bySource.autosMl}, viviendas ${bySource.viviendas}, productos ${bySource.productos}; ${optedOut} con baja), ` +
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
    // El veredicto nuevo, con el perfil que ya estaba: es lo que decide qué perfiles leer después.
    for (const record of next) records.set(record.phone, { ...records.get(record.phone), ...record });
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
  const profiles = fatal ? { read: 0, failed: 0, note: null, fatal: null } : await readProfiles(config, records, started);
  console.log(
    `[contactos-whatsapp] perfiles leídos ${profiles.read}, sin respuesta ${profiles.failed}${profiles.note ? ` — ${profiles.note}` : ""}`
  );
  if (dryRun) return;

  const broken = Boolean(fatal || profiles.fatal) || (stats.checked > 0 && stats.yes + stats.no === 0);
  const previousFailing = await loadFailingSince();
  await saveHealth({
    lastRunAt: new Date().toISOString(),
    checked: stats.checked,
    settled: stats.yes + stats.no,
    failed: stats.failed,
    due: Math.max(0, due.length - stats.checked),
    totals: await countByStatus(),
    profiles: { read: profiles.read, failed: profiles.failed, ...(await countProfiles()) },
    note: [note, profiles.note].filter(Boolean).join(" · ") || null,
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
