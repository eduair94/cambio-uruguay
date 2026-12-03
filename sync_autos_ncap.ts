// Weekly read of Latin NCAP's public results list (one page, ~200 crash tests) for the safety block
// of the used-car directory (classes/autos/ncap.ts). Stores the cards in the private APP DB doc
// `carharvestmetas{key:"uy-cars-ncap"}`; sync_autos.ts matches them to each advert and publishes only
// stars, test year, title and link. A thin or broken page never overwrites the last good list.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { decodeNcapPage, NCAP_LIST_URL, NCAP_MIN_TESTS, parseNcapList } from "./classes/autos/ncap";
import { loadNcapSnapshot, saveNcapSnapshot } from "./classes/autos/store";

const USER_AGENT =
  "CambioUruguayBot/1.0 (+https://cambio-uruguay.com/autos-usados-uruguay; used-car safety ratings; contact via site)";

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!dryRun && !appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const response = await fetch(NCAP_LIST_URL, {
    headers: { "user-agent": USER_AGENT, accept: "text/html" },
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`Latin NCAP answered ${response.status}`);
  const readAt = new Date().toISOString();
  const tests = parseNcapList(decodeNcapPage(await response.arrayBuffer()));
  const protocols = tests.reduce<Record<string, number>>((bag, test) => {
    bag[String(test.protocol)] = (bag[String(test.protocol)] ?? 0) + 1;
    return bag;
  }, {});
  console.log(`[autos-ncap] ${tests.length} tests read ${JSON.stringify(protocols)}`);
  if (dryRun) {
    for (const test of tests.slice(0, 10)) console.log(JSON.stringify(test));
    return;
  }
  const previous = await loadNcapSnapshot();
  // Latin NCAP only adds tests: a list far shorter than the last good one is a changed page.
  const floor = Math.max(NCAP_MIN_TESTS, Math.floor((previous?.tests.length ?? 0) * 0.9));
  if (tests.length < floor) throw new Error(`only ${tests.length} tests (need ${floor}); keeping the last good list`);
  await saveNcapSnapshot(tests, readAt);
  console.log(`[autos-ncap] saved; previous list had ${previous?.tests.length ?? 0}`);
}

main()
  .then(async () => {
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(0);
  })
  .catch(async error => {
    console.error("[autos-ncap] failed:", error);
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(1);
  });
