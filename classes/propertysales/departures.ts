// The homes for sale that left, kept for good: what «how long does a home take to sell» will be measured on.
//
// Not seeing an advert says nothing here: on 2026-12-30 the portal answered that two of every three
// homes for sale we had stopped seeing were still published (7.885 up, 3.904 down). Only the portal's
// own «it is down» (closedlistingchecks) puts a home on record, and those answers are pruned at 90
// days, so this register keeps them. Withdrawn is not sold: nobody says why an advert left.
import { appConnection } from "../appdb";
import { saleTwinKey } from "../closedlistings/build";
import { checkOf, readChecks, type ClosedCheck } from "../closedlistings/confirm";
import { checkId } from "../closedlistings/portals";
import { SALE_CATALOG_FRESH_DAYS } from "./project";

export const SALE_DEPARTURES_COLLECTION = "propertysaledepartures";
/** A new advert of the same home may overlap the old one by a few days. */
const OVERLAP_DAYS = 7;
const DAY = 86_400_000;

export interface StoredSale {
  id: string;
  firstSeen: string;
  lastSeen: string;
  listing: {
    source: string;
    title: string;
    sellerName: string;
    department: string;
    neighborhood: string;
    propertyType: string;
    bedrooms: number | null;
    price: { amount: number; currency: string };
    publishedAt: string | null;
  };
}

export interface SaleDeparture {
  id: string;
  /** `returned`: we saw the same advert on offer again after its departure. */
  outcome: "withdrawn" | "republished" | "returned";
  source: string;
  publishedAt: string | null;
  firstSeen: string;
  lastSeen: string;
  /** The day the portal said it was down. */
  confirmedAt: string;
  title: string;
  sellerName: string;
  department: string;
  neighborhood: string;
  propertyType: string;
  bedrooms: number | null;
  price: number;
  currency: string;
}

const day = (iso: string): string => String(iso).slice(0, 10);
const shift = (iso: string, days: number): string => day(new Date(Date.parse(day(iso)) + days * DAY).toISOString());

/** PURE. The homes their portal says are down, and whether their publisher put them up again. */
export function judgeSaleDepartures(input: { rows: readonly StoredSale[]; checks: ReadonlyMap<string, ClosedCheck>; today: string }): SaleDeparture[] {
  const twins = new Map<string, StoredSale[]>();
  for (const row of input.rows) {
    if (!row.listing.sellerName) continue;
    const key = saleTwinKey(row.listing), group = twins.get(key);
    if (group) group.push(row);
    else twins.set(key, [row]);
  }
  const unseenSince = shift(input.today, -SALE_CATALOG_FRESH_DAYS);
  return input.rows.flatMap((row): SaleDeparture[] => {
    if (day(row.lastSeen) >= unseenSince) return [];
    const check = checkOf(input.checks, checkId(row.id) ?? "", row.lastSeen);
    if (check?.answer !== "down") return [];
    const { listing } = row, from = shift(row.lastSeen, -OVERLAP_DAYS);
    const again = listing.sellerName && twins.get(saleTwinKey(listing))!.some(twin =>
      twin.id !== row.id && day(twin.firstSeen) >= from && twin.firstSeen > row.firstSeen && twin.lastSeen > row.lastSeen);
    return [{
      id: row.id, outcome: again ? "republished" : "withdrawn", source: listing.source, publishedAt: listing.publishedAt ? day(listing.publishedAt) : null,
      firstSeen: day(row.firstSeen), lastSeen: day(row.lastSeen), confirmedAt: day(check.at), title: listing.title, sellerName: listing.sellerName,
      department: listing.department, neighborhood: listing.neighborhood, propertyType: listing.propertyType, bedrooms: listing.bedrooms ?? null,
      price: listing.price.amount, currency: listing.price.currency,
    }];
  });
}

/** PURE. New ones, a second departure, or a republication found later; a republication stays one. */
export function changedSaleDepartures(
  found: readonly SaleDeparture[], known: ReadonlyMap<string, Pick<SaleDeparture, "id" | "outcome" | "lastSeen">>,
): SaleDeparture[] {
  return found.filter(row => {
    const before = known.get(row.id);
    if (!before || before.lastSeen < row.lastSeen) return true;
    return before.outcome !== row.outcome && before.outcome !== "republished";
  });
}

/** PURE. Homes on record as gone that we saw again later. */
export function returnedSales(rows: readonly StoredSale[], known: ReadonlyMap<string, Pick<SaleDeparture, "id" | "outcome" | "lastSeen">>): string[] {
  return rows.flatMap(row => {
    const before = known.get(row.id);
    return before && before.outcome !== "returned" && day(row.lastSeen) > before.lastSeen ? [row.id] : [];
  });
}

export async function recordSaleDepartures(input: { today: string; dryRun?: boolean }): Promise<{ gone: number; written: number; returned: number; outcomes: Record<string, number> }> {
  const db = appConnection().db!, collection = db.collection<SaleDeparture>(SALE_DEPARTURES_COLLECTION);
  const fields = ["source", "title", "sellerName", "department", "neighborhood", "propertyType", "bedrooms", "price", "publishedAt"];
  const [rows, checks, stored] = await Promise.all([
    db.collection("propertysalelistings").find({}, {
      projection: { _id: 0, id: 1, firstSeen: 1, lastSeen: 1, ...Object.fromEntries(fields.map(field => [`listing.${field}`, 1])) }, maxTimeMS: 60_000, batchSize: 5_000,
    }).toArray(),
    readChecks(),
    collection.find({}, { projection: { _id: 0, id: 1, outcome: 1, lastSeen: 1 }, maxTimeMS: 30_000 }).toArray(),
  ]);
  const complete = rows.filter(row => row.id && row.firstSeen && row.lastSeen && row.listing?.price) as unknown as StoredSale[];
  const found = judgeSaleDepartures({ rows: complete, checks, today: input.today });
  const known = new Map(stored.map(row => [row.id, row as SaleDeparture]));
  // First the ones that came back: one that left again since is written below as gone.
  const returned = returnedSales(complete, known);
  if (!input.dryRun && returned.length) await collection.updateMany({ id: { $in: returned } }, { $set: { outcome: "returned" } });
  const changed = changedSaleDepartures(found, known);
  if (!input.dryRun && changed.length) {
    await collection.createIndex({ id: 1 }, { unique: true });
    for (let offset = 0; offset < changed.length; offset += 1_000) {
      await collection.bulkWrite(changed.slice(offset, offset + 1_000).map(row => ({
        updateOne: { filter: { id: row.id }, update: { $set: row, $setOnInsert: { recordedAt: input.today } }, upsert: true },
      })), { ordered: false });
    }
  }
  const outcomes: Record<string, number> = {};
  for (const { outcome } of found) outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
  return { gone: found.length, written: changed.length, returned: returned.length, outcomes };
}
