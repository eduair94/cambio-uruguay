// Which business of Google Maps each real-estate agency is (pm2 `currency-agency-business`, 15:21 UTC,
// after the owners' panel): its website, stars, reviews, phone, hours and offices. Every agency is asked
// about every day, so what is shown is never older than the last run. docs/app/PROPERTY_PANEL.md.
//
//   --dry-run   reads and asks Google, prints the summary, writes nothing.
import "./sentry_job";
import dotenv from "dotenv";
import "dotenv/config";
dotenv.config({ path: "app/.env", quiet: true });

import { appConnection, appDbConfigured } from "./classes/appdb";
import { loadContactOptOuts } from "./classes/autos/store";
import type { Agency } from "./classes/propertypanel/agencies";
import { agencyProfiles } from "./classes/propertypanel/business";
import { businessRefusal, dropOptedOut, judgeBusinesses, knownPlaces, loadAgencyContacts, loadBusinesses, readBusinesses, saveBusinesses } from "./classes/propertypanel/businessStore";
import { placesReader } from "./classes/propertypanel/google";
import { PANEL_AGENCIES, PANEL_METAS, PANEL_ROWS } from "./classes/propertypanel/store";

const TAG = "[agency-business]";
const GOOGLE = process.env.ARMADORES_GMAPS_URL || process.env.STORES_GMAPS_URL || "http://127.0.0.1:2221";

async function main(): Promise<void> {
  process.env.APP_MONGO_URI = process.env.APP_MONGO_URI || process.env.MONGO_URI;
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is missing: refusing to write another database");
  const dryRun = process.argv.includes("--dry-run"), now = new Date(), started = Date.now();
  await appConnection().asPromise();
  const db = appConnection().db!, options = { maxTimeMS: 90_000, batchSize: 5_000 };
  const [agencies, adverts, contacts, stored, optedOut] = await Promise.all([
    db.collection<Agency>(PANEL_AGENCIES).find({}, { ...options, projection: { _id: 0 } }).toArray(),
    db.collection(PANEL_ROWS).find({ agencyId: { $ne: null } }, { ...options, projection: { _id: 0, agencyId: 1, agencyBasis: 1, department: 1, listingId: 1 } }).toArray(),
    loadAgencyContacts(), loadBusinesses(), loadContactOptOuts(),
  ]);
  if (!agencies.length) throw new Error("no agencies: the owners' panel has not run");
  const profiles = agencyProfiles(agencies, adverts as unknown as Parameters<typeof agencyProfiles>[1], contacts);
  if (!dryRun) await dropOptedOut(stored, optedOut);
  const nodesOf = new Map(agencies.map(agency => [agency.id, agency.names.map(name => name.node)])), byNode = knownPlaces(stored);
  const known = new Map([...nodesOf].map(([id, nodes]) => [id, nodes.flatMap(node => byNode.get(node) ?? [])]));
  const found = await readBusinesses(profiles, placesReader(GOOGLE), known);
  const answered = judgeBusinesses(profiles, nodesOf, found, optedOut, now.toISOString());

  const linked = answered.filter(row => row.business);
  const summary = {
    agencies: agencies.length, answered: answered.length, linked: linked.length, ambiguous: answered.filter(row => row.status === "ambiguous").length,
    byPhone: linked.filter(row => row.business!.proof === "phone").length, withWebsite: linked.filter(row => row.business!.main.website).length,
    withRating: linked.filter(row => row.business!.main.rating !== null).length, seconds: Math.round((Date.now() - started) / 1_000),
  };
  console.log(`${TAG} ${JSON.stringify(summary)}`);
  const refusal = businessRefusal(agencies.length, answered, stored);
  if (refusal) throw new Error(`${refusal}: keeping the last answers`);
  if (dryRun) return;
  const { removed } = await saveBusinesses(answered, now);
  await db.collection(PANEL_METAS).replaceOne({ key: "google" }, { key: "google", generatedAt: now.toISOString(), ...summary }, { upsert: true });
  console.log(`${TAG} saved, ${removed} removed`);
}

main().then(async () => { await appConnection().close(); process.exit(0); }).catch(async error => {
  console.error(`${TAG} ${error instanceof Error ? error.message : "failed"}`);
  if (appDbConfigured()) await appConnection().close().catch(() => {});
  process.exit(1);
});
