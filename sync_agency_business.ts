// Which business of Google Maps each real-estate agency is (pm2 `currency-agency-business`, 15:21 UTC,
// after the owners' panel): its website, stars, reviews, phone, hours and offices. Every agency is asked
// about every day, so what is shown is never older than the last run. docs/app/PROPERTY_PANEL.md.
//
// Last, the pairs of names that could be one agency and nobody looked into: Claude searches the web on
// the owner's plan (askWork), a few a day, and each answer is kept as it arrives.
//
//   --dry-run   reads and asks Google, prints the summary and the pairs in doubt, writes nothing.
import "./sentry_job";
import dotenv from "dotenv";
import "dotenv/config";
dotenv.config({ path: "app/.env", quiet: true });

import { appConnection, appDbConfigured } from "./classes/appdb";
import { loadContactOptOuts } from "./classes/autos/store";
import type { Agency } from "./classes/propertypanel/agencies";
import { askWork } from "./classes/claude_work/queue";
import { readCitedPage } from "./classes/incubadoras/pages";
import { agencyProfiles } from "./classes/propertypanel/business";
import { businessRefusal, dropOptedOut, judgeBusinesses, knownPlaces, loadAgencyContacts, loadBusinesses, readBusinesses, saveBusinesses } from "./classes/propertypanel/businessStore";
import { placesReader } from "./classes/propertypanel/google";
import { LINK_SCHEMA, LINK_SYSTEM, pendingPairs, type LinkAnswer } from "./classes/propertypanel/links";
import { judgeLink, keepingAnswers, linkQuestions, loadAgencyLinks, saveAgencyLink, type AskLink, type LinkMarket } from "./classes/propertypanel/linkStore";
import { PANEL_AGENCIES, PANEL_METAS, PANEL_ROWS } from "./classes/propertypanel/store";

const TAG = "[agency-business]";
const GOOGLE = process.env.ARMADORES_GMAPS_URL || process.env.STORES_GMAPS_URL || "http://127.0.0.1:2221";

/** New names a day are two or three; the plan answers 120 questions a day for every job. */
const LINKS_PER_RUN = 10;

/** Null too when the plan has no room or two questions in a row went wrong (askWork stops by itself). */
const askOnPlan: AskLink = async prompt => {
  const reply = await askWork({ system: LINK_SYSTEM, prompt, schema: LINK_SCHEMA, model: "sonnet" });
  return reply && { value: reply.value as LinkAnswer, pages: reply.pages };
};

/** Which names are one agency, for tomorrow's panel. Without an answer the pair waits: nothing is joined. */
async function judgeNames(market: LinkMarket, today: string, dryRun: boolean): Promise<void> {
  const { pairs, sideOf, sharedHomes } = linkQuestions(market);
  const pending = pendingPairs(pairs, await loadAgencyLinks(), today), counts = { pairs: pairs.length, pending: pending.length, same: 0, different: 0, unknown: 0 };
  // From another pair each day: one that never gets an answer does not hold back the others.
  const from = pending.length ? Math.floor(Date.parse(today) / 86_400_000) % pending.length : 0, ask = keepingAnswers(askOnPlan, today);
  for (const pair of dryRun ? [] : [...pending.slice(from), ...pending.slice(0, from)].slice(0, LINKS_PER_RUN)) {
    const link = await judgeLink(pair, sideOf(pair.a.id), sideOf(pair.b.id), sharedHomes(pair.a.id, pair.b.id), today, ask, url => readCitedPage(url, "live"));
    if (!link) continue;
    await saveAgencyLink(link);
    counts[link.verdict]++;
  }
  console.log(`${TAG} names ${JSON.stringify(counts)}`);
}

async function main(): Promise<void> {
  process.env.APP_MONGO_URI = process.env.APP_MONGO_URI || process.env.MONGO_URI;
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is missing: refusing to write another database");
  const dryRun = process.argv.includes("--dry-run"), now = new Date(), started = Date.now();
  await appConnection().asPromise();
  const db = appConnection().db!, options = { maxTimeMS: 90_000, batchSize: 5_000 };
  const [agencies, adverts, contacts, stored, optedOut] = await Promise.all([
    db.collection<Agency>(PANEL_AGENCIES).find({}, { ...options, projection: { _id: 0 } }).toArray(),
    db.collection(PANEL_ROWS).find({ agencyId: { $ne: null } }, { ...options, projection: { _id: 0, agencyId: 1, agencyBasis: 1, department: 1, neighborhood: 1, listingId: 1, home: 1 } }).toArray(),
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
  const names = (): Promise<void> => judgeNames({ agencies, adverts, contacts, businesses: answered, optedOut } as unknown as LinkMarket, now.toISOString().slice(0, 10), dryRun);
  if (dryRun) return names();
  const { removed } = await saveBusinesses(answered, now);
  await db.collection(PANEL_METAS).replaceOne({ key: "google" }, { key: "google", generatedAt: now.toISOString(), ...summary }, { upsert: true });
  console.log(`${TAG} saved, ${removed} removed`);
  await names();
}

main().then(async () => { await appConnection().close(); process.exit(0); }).catch(async error => {
  console.error(`${TAG} ${error instanceof Error ? error.message : "failed"}`);
  if (appDbConfigured()) await appConnection().close().catch(() => {});
  process.exit(1);
});
