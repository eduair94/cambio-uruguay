// Revela el teléfono de los avisos de Mercado Libre con la sesión del dueño (ml-cookies.json) y lo
// guarda en `carcontactml`; sync_autos.ts lo mezcla al publicar. Ver docs/app/AUTOS_CONTACTOS.md.
//
// Lo que hace falta tener presente, todo medido el 2026-12-07:
//   * el número sale del gesto "Ver teléfono" (WhatsApp) del propio aviso; la API pública no lo trae;
//   * mintear el token de reCAPTCHA por fuera da 403, así que se toca el botón y se lee la respuesta;
//   * el cupo es DIARIO y de la CUENTA: a las pocas revelaciones contesta "límite de contactos
//     diarios" y se corta la corrida. Por eso es un job diario y no un barrido;
//   * el proxy es el mismo de autos, y sin él el sitio levanta un muro de riesgo desde el VPS.
import "./sentry_job";
import "dotenv/config";
import { appDbConfigured } from "./classes/appdb";
import { carContactHash } from "./classes/autos/contacts/optout";
import { loadSessionCookies, openMlSession, pageIsAnonymous, passRiskWall, revealMlPhone } from "./classes/autos/contacts/mlSession";
import {
  loadCatalogKeys, loadContactOptOuts, loadMlContacts, loadMlContactTargets, pruneMlContacts,
  saveMlContact, saveMlContactsHealth,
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
const limitArg = process.argv.find(arg => arg.startsWith("--limit="));
const LIMIT = limitArg ? Math.max(1, Number(limitArg.split("=")[1]) || 1) : number("ML_CONTACTS_MAX", 40);
const GAP_MS = number("ML_CONTACTS_GAP_MS", 3000);
const VERTICAL = process.argv.find(arg => arg.startsWith("--vertical="))?.split("=")[1] === "properties" ? "properties" : "cars";
const REFRESH_DAYS = number("ML_CONTACTS_REFRESH_DAYS", 14);

async function health(patch: Record<string, unknown>): Promise<void> {
  if (VERTICAL === "properties") await savePropertyHealth(patch as never, ML_HEALTH_KEY);
  else await saveMlContactsHealth(patch as never, new Date().toISOString());
}

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("falta APP_MONGO_URI");
  if (process.env.ML_CONTACTS_ENABLED === "0") {
    console.log("[ml-contactos] apagado (ML_CONTACTS_ENABLED=0)");
    return;
  }
  const cookies = loadSessionCookies();
  if (!cookies.length) {
    console.log("[ml-contactos] sin cookies: copiá ml-cookies.json al servidor");
    await health({ sessionInvalidAt: new Date().toISOString(), note: "sin cookies" });
    process.exitCode = 1;
    return;
  }

  const optOuts = await loadContactOptOuts();
  const fresh = new Set(
    (await loadMlContacts())
      .filter(record => Date.now() - Date.parse(record.observedAt) < REFRESH_DAYS * 86_400_000)
      .map(record => record.key),
  );
  const targets = VERTICAL === "properties" ? await mlPropertyTargets(LIMIT) : await loadMlContactTargets(LIMIT, fresh);
  console.log(`[ml-contactos] objetivos: ${targets.length} (${VERTICAL}, cupo, ${cookies.length} cookies)`);
  if (!targets.length) {
    await health({ lastAttemptAt: new Date().toISOString(), note: "sin objetivos", failingSince: null });
    return;
  }

  const session = await openMlSession(cookies);
  if (!session) {
    await health({ lastAttemptAt: new Date().toISOString(), note: "Chrome no arrancó", failingSince: new Date().toISOString() });
    process.exitCode = 1;
    return;
  }

  const stats = { ok: 0, limit: 0, captcha: 0, empty: 0, optedOut: 0 };
  let note: string | null = null;
  let sessionInvalid = false;
  let wallStuck = false;
  try {
    for (const [index, target] of targets.entries()) {
      if (index) await sleep(GAP_MS);
      try {
        await session.page.goto(
          VERTICAL === "properties" ? (target as unknown as ContactTarget).url : (target as { permalink: string }).permalink,
          { waitUntil: "domcontentloaded", timeout: 45_000 },
        );
        if (!(await passRiskWall(session.page))) {
          wallStuck = true;
          note = "muro de riesgo sin abrir";
          break;
        }
        if (await pageIsAnonymous(session.page)) {
          sessionInvalid = true;
          note = "sesión caída";
          break;
        }
        await sleep(1200);
        const { answer, phone } = await revealMlPhone(session.page);
        if (answer === "limit") {
          stats.limit++;
          break;
        }
        if (answer !== "ok" || !phone) {
          stats[answer === "captcha" ? "captcha" : "empty"]++;
          continue;
        }
        if (optOuts.has(carContactHash(phone.value))) {
          stats.optedOut++;
          continue;
        }
        const observedAt = new Date().toISOString();
        if (VERTICAL === "properties") {
          const property = target as unknown as ContactTarget;
          if (!dryRun) {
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
          }
          stats.ok++;
          continue;
        }
        const car = target as { key: string; sellerType: CarContactRecord["sellerType"] };
        const record: CarContactRecord = {
          key: car.key,
          source: "mercadolibre",
          sellerType: car.sellerType,
          origin: "ml_session",
          phones: [phone],
          sourceUrl: (target as { permalink: string }).permalink,
          observedAt,
          dealer: null,
          accountTwins: null,
        };
        if (!dryRun) await saveMlContact(record, observedAt);
        stats.ok++;
      } catch (error) {
        stats.empty++;
        note = String((error as Error)?.message || error).slice(0, 160);
      }
    }
  } finally {
    await session.browser.close().catch(() => undefined);
  }

  if (!dryRun && VERTICAL === "cars") {
    const removed = await pruneMlContacts(await loadCatalogKeys());
    if (removed) console.log(`[ml-contactos] podados ${removed} (ya no están en el catálogo)`);
    await health(
      {
        lastAttemptAt: new Date().toISOString(),
        note: note || (stats.limit ? "cupo agotado" : null),
        failingSince: sessionInvalid || wallStuck ? new Date().toISOString() : null,
        ...(stats.limit ? { quotaAt: new Date().toISOString() } : {}),
        ...(sessionInvalid ? { sessionInvalidAt: new Date().toISOString() } : {}),
      },
    );
  }
  console.log(`[ml-contactos] ${JSON.stringify(stats)}${note ? ` — ${note}` : ""}`);
  if (sessionInvalid || wallStuck) process.exitCode = 1;
}

main()
  .catch(error => {
    console.error("[ml-contactos] fallo", error);
    process.exitCode = 1;
  })
  .finally(() => setTimeout(() => process.exit(), 250));
