// Daily upkeep of /comparar-autos-electricos-uruguay (docs/app/COMPARAR_AUTOS.md): the units sold in the
// last published month and whether an importer changed the page of its car (classes/autos/evCompare.ts).
// Five public pages. Writes `carcatalogmetas{key:"uy-ev-compare"}` in the APP DB.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { EV_COMPARE_META_KEY, readEvCompare, type EvCompareMeta } from "./classes/autos/evCompare";
import { autosFetchText } from "./classes/autos/sources/common";
import { CarCatalogMetaModel } from "./classes/models/CarCatalogMeta";
import { notifyAdmin } from "./classes/notify";

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!dryRun && !appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const stored = dryRun ? null : await CarCatalogMetaModel.findOne({ key: EV_COMPARE_META_KEY }).lean();
  const at = new Date().toISOString();
  const { meta, failures, read } = await readEvCompare((stored?.meta as EvCompareMeta | undefined) ?? null, url => autosFetchText(url), at);

  for (const failure of failures) console.warn(`[autos-electricos] ${failure}`);
  console.log(`[autos-electricos] ${read} of ${read + failures.length} pages read; sales of ${meta.sales?.month ?? "no month"}: ${JSON.stringify(meta.sales?.units ?? {})}`);
  if (dryRun) return console.log(JSON.stringify(meta, null, 1));
  if (!read) throw new Error("no page could be read; keeping what is stored");

  await CarCatalogMetaModel.updateOne({ key: EV_COMPARE_META_KEY }, { $set: { generatedAt: at, meta } }, { upsert: true });
  if (meta.notice) {
    console.warn(`[autos-electricos] ${meta.notice}`);
    if (!(await notifyAdmin(meta.notice))) throw new Error("the notice of a changed page was not delivered; the next run sends it again");
    await CarCatalogMetaModel.updateOne({ key: EV_COMPARE_META_KEY }, { $set: { "meta.notice": null } });
  }
}

main()
  .then(async () => {
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(0);
  })
  .catch(async error => {
    console.error("[autos-electricos] failed:", error);
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(1);
  });
