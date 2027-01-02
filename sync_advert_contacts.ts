// The phones sellers write in their own adverts (Marketplace, and the Mercado Libre motorbikes and
// computers) → APP DB `advertcontacts`, private: the source of the products lead desk
// (/contactos-productos-uruguay). See docs/app/PRODUCT_LEADS.md.
//
// The jobs that read an advert save its number before cleaning the text they publish (the retail
// harvests and currency-fb-photos). This hourly pass does the rest: the texts other jobs keep raw,
// what each directory says about the advert today, opt-outs and expiry. Last, it copies the sellers' texts
// the pages publish, without contacts, to `advertdescriptions` (docs/app/DESCRIPCIONES.md). Mongo only: no portal is
// asked for anything.
//
// --dry-run counts and writes nothing. No phone is ever printed.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { syncStoredDescriptions } from "./classes/advertdescriptions/stored";
import { readStoredContacts, repairStoredDescriptions } from "./classes/advertcontacts/stored";
import { ensureAdvertContactIndexes, pruneAdvertContacts, refreshAdvertListings, saveAdvertContacts } from "./classes/advertcontacts/store";

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  await appConnection().asPromise();
  const started = Date.now();
  const stored = await readStoredContacts();
  console.log(
    `[contactos-avisos] ${stored.contacts.length} avisos con teléfono en ${stored.read} textos guardados` +
      `${stored.failed.length ? `; sin leer: ${stored.failed.join(", ")}` : ""} (${Date.now() - started} ms)`
  );
  if (process.argv.includes("--dry-run")) return;

  await ensureAdvertContactIndexes();
  const saved = await saveAdvertContacts(stored.contacts);
  // Only after the numbers are safe, and only if the texts they come from were read.
  const cleaned = stored.failed.includes("fbitemphotos") ? 0 : await repairStoredDescriptions();
  const pruned = await pruneAdvertContacts();
  const listings = await refreshAdvertListings();
  console.log(
    `[contactos-avisos] guardados ${saved}, descripciones limpiadas ${cleaned}, vencidos ${pruned.expired}, bajas ${pruned.optedOut}; ` +
      `${listings.contacts} contactos, ${listings.matched} con aviso vigente, ${listings.written} fichas actualizadas (${Date.now() - started} ms)`
  );
  // The texts the pages publish are the copies without the number, so they come after it is saved.
  const copied = Date.now();
  const texts = stored.failed.length ? null : await syncStoredDescriptions();
  if (texts) console.log(`[descripciones] ${texts.read} leídas, ${texts.written} escritas${texts.failed.length ? `; sin leer: ${texts.failed.join(", ")}` : ""} (${Date.now() - copied} ms)`);
  if (stored.failed.length || texts?.failed.length) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error("[contactos-avisos] falló:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => setTimeout(() => process.exit(), 250));
