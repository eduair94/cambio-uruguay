// `/avisos-vendidos-uruguay`: the adverts that stopped being on offer, from every directory. See
// docs/app/AVISOS_VENDIDOS.md.
//
// Reads what the harvests and the photo job already stored, and writes the difference: the Facebook
// adverts with a verdict (sold, reserved, paused, removed), and the ones another portal took down.
// The only thing it asks a portal is whether an advert we stopped seeing is really down: InfoCasas,
// Casasweb and Gallito, up to a few hundred questions a run (classes/closedlistings/portals.ts).
//
// --dry-run reads and counts, without asking or writing.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { countClosed } from "./classes/closedlistings/build";
import { pruneChecks } from "./classes/closedlistings/confirm";
import { readFacebookClosed, readPortalClosed } from "./classes/closedlistings/sources";
import { dropToldElsewhere, saveClosedMeta, savePart } from "./classes/closedlistings/store";

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const dryRun = process.argv.includes("--dry-run");
  await appConnection().asPromise();
  const now = new Date();

  const facebook = await readFacebookClosed(now);
  const results = [await savePart("facebook", facebook.rows, { dryRun, keep: facebook.ids })];
  // An advert Facebook gave a verdict on is told once, by the half that knows more.
  const told = new Set(facebook.rows.map(row => row.id.replace(/^fb:/, "alquiler:facebook:")));
  if (!dryRun) await dropToldElsewhere(told);

  const portals = await readPortalClosed(now, !dryRun);
  const rest = portals.rows.filter(row => !told.has(row.id));
  results.push(await savePart("portales", rest, { dryRun }));
  const stopped = Object.keys(portals.checked).filter(portal => portals.checked[portal]!.stopped);
  if (!dryRun) {
    await pruneChecks(now);
    await saveClosedMeta(now, Object.keys(portals.checked).filter(portal => !stopped.includes(portal)));
  }
  if (stopped.length) console.warn(`[closed-listings] ${stopped.join(", ")}: no contesta como siempre, se dejó de preguntarle en esta corrida`);
  console.log("[closed-listings]", JSON.stringify({ dryRun, results, checked: portals.checked, pending: portals.pending, counts: countClosed([...facebook.rows, ...rest]), ms: Date.now() - now.getTime() }));
  const thin = results.filter(result => result.thin);
  if (thin.length) {
    console.error(`[closed-listings] ${thin.map(result => result.part).join(", ")}: menos de la mitad de lo publicado, no se tocó`);
    process.exit(1);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    // Only the class: a driver error can carry the connection string.
    console.error("[closed-listings] error", String((error as Error)?.name || "Error"));
    process.exit(1);
  });
