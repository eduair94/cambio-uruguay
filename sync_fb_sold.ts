// Marks as sold the Facebook adverts Facebook already shows as «Vendido». See docs/app/FB_FOTOS.md,
// «Vendidos por lista».
//
// Every two hours it reads some of the directories' own searches with Facebook's sold filter
// (classes/fbphotos/soldPlan.ts) and records `sold` for the items a directory still publishes. From
// there everything already exists: `recordFacebookAvailability` marks the rows of equipar, movilidad,
// cortadoras and repuestos at once, and autos, motos, computadoras and alquileres leave them out when
// they rebuild, within the hour.
//
// It never opens an item page. It takes a profile browser only if one is free: a directory's own
// reading matters more, and the lists of this run come round two hours later.
//
// --dry-run reads two lists and prints what it would mark, without writing.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { marketplaceSoldCardsFromText } from "./classes/facebook/cards";
import { readMarketplaceSearches } from "./classes/facebook/search";
import { loadListedItems, readSoldSweep, saveSoldSweep } from "./classes/fbphotos/store";
import { nextSoldStates, pickSoldLists, soldListId, soldSearches } from "./classes/fbphotos/soldPlan";
import { loadFacebookUnavailable, recordFacebookAvailability } from "./classes/fbphotos/unavailable";

const LISTS_PER_RUN = 22;
const READ_MINUTES = 9;
const LOCK_WAIT_MINUTES = 3;

async function main(): Promise<void> {
  if (process.env.FB_SOLD_ENABLED === "0") {
    console.log("[fb-sold] FB_SOLD_ENABLED=0: nada que hacer");
    return;
  }
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const dryRun = process.argv.includes("--dry-run");
  await appConnection().asPromise();
  const now = new Date();
  const [{ listed, failedSources }, unavailable, known] = await Promise.all([loadListedItems(now), loadFacebookUnavailable(), readSoldSweep()]);
  const plan = soldSearches();
  const searches = pickSoldLists(plan, known, now, dryRun ? 2 : LISTS_PER_RUN);

  const marked = new Set<string>();
  const reads: Array<{ id: string; hits: number }> = [];
  const read = await readMarketplaceSearches({
    owner: "fb-sold",
    searches,
    maxScrolls: 14,
    stagnantRounds: 3,
    maxDurationMs: READ_MINUTES * 60_000,
    gapMs: 4_000,
    lockWaitMs: LOCK_WAIT_MINUTES * 60_000,
    cardsFromText: marketplaceSoldCardsFromText,
    onList: (search, ids) => {
      const hits = ids.filter(id => listed.has(id) && unavailable.get(id)?.state !== "sold" && !marked.has(id));
      for (const id of hits) marked.add(id);
      reads.push({ id: soldListId(search), hits: hits.length });
    },
  });

  const at = new Date().toISOString();
  if (!dryRun) {
    for (const id of marked) await recordFacebookAvailability(id, "sold", "card", at);
    if (reads.length) await saveSoldSweep(nextSoldStates(plan, known, reads, at), { at, lists: read.lists, sold: read.cards.length, marked: marked.size, note: read.note });
  }
  console.log("[fb-sold]", JSON.stringify({
    dryRun, plan: plan.length, listed: listed.size, failedSources, lists: read.lists, failed: read.failed, sold: read.cards.length,
    marked: marked.size, busy: read.busy, sessionLost: read.sessionLost, note: read.note,
    top: reads.filter(item => item.hits).sort((a, b) => b.hits - a.hits).slice(0, 6),
  }));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    // Only the class and a short message: a driver error can carry the connection string.
    console.error("[fb-sold] error", String((error as Error)?.name || "Error"));
    process.exit(1);
  });
