// Teléfonos de InfoCasas con la sesión del dueño (infocasas-cookies.json), guardados en
// `propertycontacts` por aviso. Ver docs/app/PROPERTY_ADVERTISERS.md, "Con la sesión del dueño".
//
// Medido el 2026-12-08: sin sesión el gesto no revela nada; con sesión, 25 avisos seguidos a 2 s no
// trabaron ni una vez (19 números), así que el límite es el reloj. El número sale del gesto del
// sitio (WhatsApp lleva el número en la URL de `wa.me`), y si la UI no lo da recién ahí se usa el
// `whatsapp_phone` del JSON del aviso, marcado como tal: en 3 de 8 medidos difería del que sirve la UI.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import {
  icSessionState, loadIcCookies, openIcSession, revealIcPhone,
} from "./classes/propertycontacts/infocasas";
import { createIcRunGuard, stopIsFailure, type IcStop } from "./classes/propertycontacts/sessionGuard";
import { carContactHash } from "./classes/autos/contacts/optout";
import { loadContactOptOuts } from "./classes/autos/store";
import { contactTargets, ensureIndexes, loadHealth, pruneContacts, saveContact, saveHealth } from "./classes/propertycontacts/store";

const number = (name: string, fallback: number): number => {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};
const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const limitArg = process.argv.find(arg => arg.startsWith("--limit="));
const LIMIT = limitArg ? Math.max(1, Number(limitArg.split("=")[1]) || 1) : number("PROPERTY_CONTACTS_MAX", 300);
const GAP_MS = number("PROPERTY_CONTACTS_GAP_MS", 1000);
const verticalArg = process.argv.find(arg => arg.startsWith("--vertical="))?.split("=")[1];
const VERTICAL = verticalArg === "rent" || verticalArg === "sale" ? verticalArg : "both";

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("falta APP_MONGO_URI");
  if (process.env.PROPERTY_CONTACTS_ENABLED === "0") {
    console.log("[contactos-propiedades] apagado (PROPERTY_CONTACTS_ENABLED=0)");
    return;
  }
  const cookies = loadIcCookies();
  if (!cookies.length) {
    console.log("[contactos-propiedades] sin cookies: copiá infocasas-cookies.json al servidor");
    await saveHealth({ sessionInvalidAt: new Date().toISOString(), note: "sin cookies" });
    process.exitCode = 1;
    return;
  }

  // Sin índices la ficha del sitio recorre la colección entera; si fallan, la corrida sigue igual.
  await ensureIndexes().catch(error => console.error("[contactos-propiedades] índices", error));
  // Un número cuyo dueño pidió la baja (en un auto o en una casa) no se vuelve a guardar.
  const optOuts = await loadContactOptOuts();
  const targets = await contactTargets(LIMIT, VERTICAL);
  console.log(`[contactos-propiedades] objetivos: ${targets.length} (${VERTICAL}, ${cookies.length} cookies)`);
  if (!targets.length) {
    await saveHealth({ lastAttemptAt: new Date().toISOString(), note: "sin objetivos", failingSince: null });
    return;
  }

  const session = await openIcSession(cookies);
  if (!session) {
    await saveHealth({ lastAttemptAt: new Date().toISOString(), note: "Chrome no arrancó", failingSince: new Date().toISOString() });
    process.exitCode = 1;
    return;
  }

  const stats = { ui_whatsapp: 0, ui_call: 0, page_json: 0, empty: 0, "no-button": 0, session: 0, error: 0 };
  let note: string | null = null;
  const guard = createIcRunGuard();
  let stop: IcStop | null = null;
  let streak = 0;
  try {
    for (const [index, target] of targets.entries()) {
      if (index) await sleep(GAP_MS);
      try {
        await session.page.goto(target.url, { waitUntil: "domcontentloaded", timeout: 45_000 });
        let state = await icSessionState(session.page);
        if (state !== "in") {
          // La hidratación se cuelga a veces con la máquina cargada y el HTML del servidor SIEMPRE
          // dice "Ingresar": una recarga con más plazo decide sobre esta ficha.
          await session.page.reload({ waitUntil: "domcontentloaded", timeout: 45_000 }).catch(() => undefined);
          state = await icSessionState(session.page, 12_000);
        }
        if (state === "unknown") throw new Error("la ficha no cargó");
        stop = guard.loaded(state);
        if (state === "out") {
          stats.session++;
          if (!stop) continue;
          note = "sesión caída";
          break;
        }
        // La tarjeta de contacto se monta al hidratar: sin esperarla, el clic temprano no encuentra
        // botones y todo cae al respaldo o a "sin número".
        await session.page
          .waitForFunction(
            () => [...document.querySelectorAll("button, a")].some(
              element => /^(?:whatsapp|llamar)$/i.test((element.textContent || "").trim()),
            ),
            { timeout: 6000 },
          )
          .catch(() => undefined);
        const { answer, phone } = await revealIcPhone(session.page);
        stats[answer]++;
        if (!phone) {
          streak++;
          // Ocho fichas seguidas sin nada y con sesión válida son un muro, no ocho avisos sin teléfono.
          if (streak >= 8) {
            note = "sin revelar ocho seguidas";
            break;
          }
          continue;
        }
        streak = 0;
        if (optOuts.has(carContactHash(phone))) continue;
        const observedAt = new Date().toISOString();
        if (!dryRun) {
          await saveContact({
            listingId: target.listingId,
            propertyKey: target.propertyKey,
            operation: target.operation,
            url: target.url,
            agency: target.agency,
            sellerType: target.sellerType,
            phone,
            origin: answer as "ui_whatsapp" | "ui_call" | "page_json",
            observedAt,
            propertyLastSeen: target.propertyLastSeen,
          });
        }
      } catch (error) {
        stats.error++;
        note = String((error as Error)?.message || error).slice(0, 160);
        stop = guard.failed();
        if (stop) note = `ocho fichas seguidas sin cargar: ${note}`.slice(0, 160);
        if (stop || session.page.isClosed()) break;
      }
    }
  } finally {
    await session.browser.close().catch(() => undefined);
  }

  // Desde cuándo falla: el corte que sigue de la corrida anterior conserva su primera fecha.
  const failingSince = stop
    ? (await loadHealth().catch(() => null))?.failingSince ?? new Date().toISOString()
    : null;
  if (!dryRun) {
    const removed = await pruneContacts(new Date());
    if (removed) console.log(`[contactos-propiedades] podados ${removed} (avisos de más de 30 días)`);
    await saveHealth({
      lastAttemptAt: new Date().toISOString(),
      note: note || null,
      failingSince,
      ...(stop === "session" ? { sessionInvalidAt: new Date().toISOString() } : {}),
    });
    const total = await appConnection().collection("propertycontacts").estimatedDocumentCount();
    console.log(`[contactos-propiedades] en la base: ${total}`);
  }
  console.log(`[contactos-propiedades] ${JSON.stringify(stats)}${note ? ` — ${note}` : ""}`);
  if (stopIsFailure(stop, failingSince)) process.exitCode = 1;
}

main()
  .catch(error => {
    console.error("[contactos-propiedades] fallo", error);
    process.exitCode = 1;
  })
  .finally(() => setTimeout(() => process.exit(), 250));
