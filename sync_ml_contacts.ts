// Revela el teléfono de los avisos de Mercado Libre con sesiones del dueño y lo guarda: autos en
// `carcontactml` (sync_autos.ts lo mezcla al publicar), viviendas en `propertycontacts` (la mesa de
// leads). Ver docs/app/AUTOS_CONTACTOS.md y docs/app/PROPERTY_LEADS.md.
//
// Lo que hace falta tener presente:
//   * el número sale del gesto "Ver teléfono" (WhatsApp) del propio aviso; la API pública no lo trae;
//   * mintear el token de reCAPTCHA por fuera da 403, así que se toca el botón y se lee la respuesta;
//   * el cupo es de la CUENTA y rueda: un número cada 24 h (medido 9–12/12/2026). Por eso hay varias
//     cuentas (`ml-cookies.json` + `ml-cookies-<N>.json`), cada una espera su ventana
//     (classes/autos/contacts/mlAccounts.ts) y el job corre seguido: una corrida sin cuenta libre
//     termina sin abrir Chrome;
//   * autos y viviendas comparten el cupo: cada revelación va al vertical que hace más que no recibe;
//   * el proxy es el mismo de autos, y sin él el sitio levanta un muro de riesgo desde el VPS.
import "./sentry_job";
import "dotenv/config";
import { appDbConfigured } from "./classes/appdb";
import { carContactHash } from "./classes/autos/contacts/optout";
import { openMlSession, pageIsAnonymous, passRiskWall, revealMlPhone } from "./classes/autos/contacts/mlSession";
import {
  accountFreeAt, emptyAccountState, loadSessionAccounts, pickVertical, type MlVertical,
} from "./classes/autos/contacts/mlAccounts";
import {
  loadCatalogKeys, loadContactOptOuts, loadMlAccountsState, loadMlContacts, loadMlContactTargets,
  mlContactStillPending, pruneMlContacts, sameMlCar, saveMlAccountsState, saveMlContact, saveMlContactsHealth, type MlContactTarget,
} from "./classes/autos/store";
import {
  ML_HEALTH_KEY, mlPropertyTargets, saveContact as savePropertyContact, saveHealth as savePropertyHealth,
  type ContactTarget,
} from "./classes/propertycontacts/store";
import type { CarContactRecord } from "./classes/autos/contacts/build";

const number = (name: string, fallback: number): number => {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};
const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
// Pasa por alto la espera de cada cuenta: para probar a mano una cuenta recién cargada.
const ignoreWindow = args.has("--ignore-window");
const limitArg = process.argv.find(arg => arg.startsWith("--limit="));
const LIMIT = limitArg ? Math.max(1, Number(limitArg.split("=")[1]) || 1) : number("ML_CONTACTS_MAX", 40);
const GAP_MS = number("ML_CONTACTS_GAP_MS", 3000);
const REFRESH_DAYS = number("ML_CONTACTS_REFRESH_DAYS", 14);

type Target = { vertical: "cars"; car: MlContactTarget } | { vertical: "properties"; property: ContactTarget };
const urlOf = (target: Target): string => (target.vertical === "cars" ? target.car.permalink : target.property.url);

async function loadQueues(): Promise<Record<MlVertical, Target[]>> {
  const fresh = new Set(
    (await loadMlContacts())
      .filter(record => Date.now() - Date.parse(record.observedAt) < REFRESH_DAYS * 86_400_000)
      .map(record => record.key),
  );
  return {
    cars: (await loadMlContactTargets(LIMIT, fresh)).map(car => ({ vertical: "cars" as const, car })),
    properties: (await mlPropertyTargets(LIMIT)).map(property => ({ vertical: "properties" as const, property })),
  };
}

async function saveReveal(target: Target, phone: CarContactRecord["phones"][number], observedAt: string): Promise<void> {
  if (dryRun) return;
  if (target.vertical === "properties") {
    const property = target.property;
    await savePropertyContact({
      listingId: property.listingId,
      propertyKey: property.propertyKey,
      operation: property.operation,
      url: property.url,
      agency: property.agency,
      sellerType: property.sellerType,
      phone: phone.value,
      origin: "ml_session",
      observedAt,
      propertyLastSeen: property.propertyLastSeen,
    });
    return;
  }
  const record: CarContactRecord = {
    key: target.car.key,
    source: "mercadolibre",
    sellerType: target.car.sellerType,
    origin: "ml_session",
    phones: [phone],
    sourceUrl: target.car.permalink,
    observedAt,
    dealer: null,
    accountTwins: null,
  };
  await saveMlContact(record, observedAt);
}

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("falta APP_MONGO_URI");
  if (process.env.ML_CONTACTS_ENABLED === "0") {
    console.log("[ml-contactos] apagado (ML_CONTACTS_ENABLED=0)");
    return;
  }
  // Hasta el 12/12/2026 viviendas era otro app de pm2 con este mismo script; ahora las dos van en la
  // misma corrida. Si el app viejo sigue registrado en el VPS, no gasta cupo ni compite.
  if (process.argv.some(arg => arg.startsWith("--vertical="))) {
    console.log("[ml-contactos] --vertical ya no se usa: autos y viviendas van en currency-ml-contacts");
    return;
  }
  // Un clic consume cupo aunque no se guarde su respuesta. El diagnóstico sólo lee la cola.
  if (dryRun) {
    const queues = await loadQueues();
    console.log(`[ml-contactos] simulación sin abrir ML: autos ${queues.cars.length}, viviendas ${queues.properties.length}`);
    return;
  }
  const accounts = loadSessionAccounts();
  if (!accounts.length) {
    console.log("[ml-contactos] sin cookies: copiá ml-cookies.json al servidor");
    await saveMlContactsHealth({ sessionInvalidAt: new Date().toISOString(), note: "sin cookies" }, new Date().toISOString());
    process.exitCode = 1;
    return;
  }

  const state = await loadMlAccountsState();
  const startedAt = Date.now();
  const ready = accounts.filter(
    account => ignoreWindow || accountFreeAt(state.accounts[account.label] ?? emptyAccountState(), account.changedAt, startedAt) === 0,
  );
  if (!ready.length) {
    const next = Math.min(
      ...accounts.map(account => accountFreeAt(state.accounts[account.label] ?? emptyAccountState(), account.changedAt, startedAt)),
    );
    console.log(
      `[ml-contactos] ninguna de las ${accounts.length} cuentas tiene cupo; ${
        Number.isFinite(next) ? `la próxima se libera ${new Date(next).toISOString()}` : "todas piden cookies nuevas"
      }`,
    );
    return;
  }

  const optOuts = await loadContactOptOuts();
  const queues = await loadQueues();
  console.log(
    `[ml-contactos] cuentas libres ${ready.map(account => account.label).join(", ")} de ${accounts.length}; ` +
      `objetivos autos ${queues.cars.length}, viviendas ${queues.properties.length}`,
  );
  if (!queues.cars.length && !queues.properties.length) {
    await saveMlContactsHealth({ lastAttemptAt: new Date().toISOString(), note: "sin objetivos", failingSince: null }, new Date().toISOString());
    return;
  }

  const stats = {
    cars: { ok: 0, captcha: 0, empty: 0, optedOut: 0, skipped: 0 },
    properties: { ok: 0, captcha: 0, empty: 0, optedOut: 0 },
    limit: 0,
  };
  const notes: string[] = [];
  let broken = 0; // cuentas que terminaron por sesión caída o muro, no por cupo
  for (const account of ready) {
    const accountState = { ...emptyAccountState(), ...state.accounts[account.label], lastAttemptAt: new Date().toISOString() };
    let firstReveal: string | null = null;
    const session = await openMlSession(account.cookies);
    if (!session) {
      notes.push(`${account.label}: Chrome no arrancó`);
      broken++;
      continue;
    }
    let attempts = 0;
    try {
      for (;;) {
        const vertical = pickVertical(state.verticals, {
          cars: queues.cars.length > 0,
          properties: queues.properties.length > 0,
        });
        if (!vertical) break;
        const target = queues[vertical].shift()!;
        if (attempts++) await sleep(GAP_MS);
        try {
          await session.page.goto(urlOf(target), { waitUntil: "domcontentloaded", timeout: 45_000 });
          if (!(await passRiskWall(session.page))) {
            queues[vertical].unshift(target);
            notes.push(`${account.label}: muro de riesgo sin abrir`);
            broken++;
            break;
          }
          if (await pageIsAnonymous(session.page)) {
            queues[vertical].unshift(target);
            accountState.sessionInvalidAt = new Date().toISOString();
            notes.push(`${account.label}: sesión caída`);
            broken++;
            break;
          }
          await sleep(1200);
          if (target.vertical === "cars") {
            const freshSince = new Date(Date.now() - REFRESH_DAYS * 86_400_000).toISOString();
            if (!sameMlCar(target.car.key, session.page.url()) || !await mlContactStillPending(target.car, freshSince)) {
              stats.cars.skipped++;
              continue;
            }
          }
          const { answer, phone } = await revealMlPhone(session.page);
          if (answer === "limit") {
            // El aviso no tuvo la culpa: queda para la cuenta siguiente.
            queues[vertical].unshift(target);
            accountState.limitAt = new Date().toISOString();
            stats.limit++;
            break;
          }
          if (answer !== "ok" || !phone) {
            stats[vertical][answer === "captcha" ? "captcha" : "empty"]++;
            continue;
          }
          if (optOuts.has(carContactHash(phone.value))) {
            stats[vertical].optedOut++;
            continue;
          }
          const observedAt = new Date().toISOString();
          await saveReveal(target, phone, observedAt);
          firstReveal ??= observedAt;
          state.verticals[vertical] = { lastOkAt: observedAt };
          stats[vertical].ok++;
        } catch (error) {
          stats[vertical].empty++;
          notes.push(`${account.label}: ${String((error as Error)?.message || error).slice(0, 120)}`);
        }
      }
    } finally {
      await session.browser.close().catch(() => undefined);
    }
    if (firstReveal) accountState.revealAt = firstReveal;
    state.accounts[account.label] = accountState;
    if (!dryRun) await saveMlAccountsState(state, new Date().toISOString());
  }

  const now = new Date().toISOString();
  const note = notes.length ? notes.join(" · ").slice(0, 300) : stats.limit ? "cupo agotado" : null;
  const failing = broken === ready.length;
  if (!dryRun) {
    const removed = await pruneMlContacts(await loadCatalogKeys());
    if (removed) console.log(`[ml-contactos] podados ${removed} (ya no están en el catálogo)`);
    const patch = {
      lastAttemptAt: now,
      note,
      failingSince: failing ? now : null,
      ...(stats.limit ? { quotaAt: now } : {}),
    };
    await saveMlContactsHealth(patch, now);
    await savePropertyHealth({ lastAttemptAt: now, note, failingSince: patch.failingSince }, ML_HEALTH_KEY);
  }
  console.log(`[ml-contactos] ${JSON.stringify(stats)}${note ? ` — ${note}` : ""}`);
  if (failing) process.exitCode = 1;
}

main()
  .catch(error => {
    console.error("[ml-contactos] fallo", error);
    process.exitCode = 1;
  })
  .finally(() => setTimeout(() => process.exit(), 250));
