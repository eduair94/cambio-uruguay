// The copies this job can make itself: the directories whose public row stays stored after the advert
// closes, and the homes for sale, projected again from their raw advert. Cars, motorbikes and computers
// are copied by their own jobs, which know how to build the row (sync_autos.ts, sync_motos.ts,
// sync_computadoras.ts); rentals, by the job that deletes them (classes/rentals/closed.ts).
import { appConnection } from "../appdb";
import { saleCurrencyReader, type SalePriced } from "../propertysales/currency";
import { closedSale, type SaleCurrencyRead } from "./build";
import { keepWanted, wantedCopies } from "./snapshots";
import type { ClosedRubro } from "./types";

type Row = Record<string, any>;
const MAX = 2_000;
/** Where each of these keeps the row its page draws. Same id field as its copy. */
const LIVE = { equipar: "equiparlistings", movilidad: "movilidadlistings", cortadoras: "cortacespedlistings", repuestos: "carpartlistings" } as const satisfies Partial<Record<ClosedRubro, string>>;

const readRows = (collection: string, filter: Row, projection: Row): Promise<Row[]> =>
  appConnection().db!.collection(collection).find(filter, { projection: { _id: 0, ...projection }, maxTimeMS: 60_000 }).toArray();

/** The rate the sales directory last published with: enough to tell a real price from a token one. */
export async function salesUsdUyu(): Promise<number> {
  const meta = await appConnection().db!.collection("propertysalecatalogmetas").findOne({ key: "uy-sales" }, { projection: { _id: 0, usdUyu: 1 } });
  return Number(meta?.usdUyu) || 0;
}

/** Reads a peso price as the directory did, against what it publishes today. */
export async function salesCurrencyRead(usdUyu: number): Promise<SaleCurrencyRead> {
  const catalog = await readRows("propertysalecatalog", {}, { price: 1, department: 1, propertyType: 1, bedrooms: 1, areas: 1, sellerName: 1, currencyInferred: 1 });
  return saleCurrencyReader(catalog as SalePriced[], usdUyu);
}

export async function keepStoredRows(now: Date, usdUyu: number, readCurrency: SaleCurrencyRead): Promise<Record<string, { kept: number; unbuilt: number }>> {
  const results: Record<string, { kept: number; unbuilt: number }> = {};
  for (const rubro of Object.keys(LIVE) as Array<keyof typeof LIVE>) {
    const wanted = await wantedCopies(rubro, MAX);
    if (!wanted.length) continue;
    const rows = await readRows(LIVE[rubro], { listingId: { $in: wanted } }, { __v: 0, createdAt: 0, updatedAt: 0, unavailable: 0 });
    results[rubro] = await keepWanted(rubro, wanted, rows, now);
  }
  const homes = await wantedCopies("viviendas", MAX);
  if (homes.length) {
    const rows = await readRows("propertysalelistings", { id: { $in: homes.map(key => `sale:${key.replace("-", ":")}`) } }, { id: 1, firstSeen: 1, lastSeen: 1, listing: 1 });
    results.viviendas = await keepWanted("viviendas", homes, rows.flatMap(row => closedSale(row, usdUyu, readCurrency) ?? []), now);
  }
  return results;
}
