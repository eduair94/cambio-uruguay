// `/lo-mas-visto-uruguay` and the «most viewed» page of each directory: what people opened, from the
// visits the app counts (`directoryviewdays`) and what each directory offers today. docs/app/MAS_VISTOS.md.
//
// Only Mongo, plus one report of Google Analytics for the weeks before the counter existed (the first
// days, then never again). --dry-run reads and counts, without writing.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { runDirectoryViews } from "./classes/directoryviews/run";

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  await appConnection().asPromise();
  const started = Date.now();
  const { results, seeded } = await runDirectoryViews(new Date(), { dryRun: process.argv.includes("--dry-run") });
  for (const row of results)
    console.log(`[directory-views] ${row.directory}: ${row.listed} publicados, ${row.visits} visitas en 90 días, ${row.top} en la lista, ${row.closed} filas ya no publicadas${row.reason ? ` (${row.written ? "" : "sin escribir: "}${row.reason})` : ""}`);
  console.log("[directory-views]", JSON.stringify({ seeded, ms: Date.now() - started }));
  if (results.some(row => row.reason)) process.exitCode = 1;
}

main()
  .then(() => process.exit(process.exitCode ?? 0))
  .catch((error) => {
    // Only the class: a driver error can carry the connection string.
    console.error("[directory-views] error", String((error as Error)?.name || "Error"));
    process.exit(1);
  });
