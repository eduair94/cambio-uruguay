// Lee los avisos vigentes, completa la marca que falta y publica las páginas por marca. Lo llama
// `sync_equipar.ts` después de guardar el directorio, en la corrida diaria y en cada horaria.
import { publishDataPages } from "../datapages/store";
import type { DataPagePlan } from "../datapages/plan";
import { EquiparListingModel } from "../models/EquiparListing";
import { buildBrandPages, BRAND_PAGES_FAMILY, type BrandPageRow } from "./brandPages";
import { withTitleBrand } from "./brands";

/** The directory's own window (`/api/equipar/productos`): the page never counts an advert it hides. */
const WINDOW_DAYS = 4;
const FIELDS =
  "listingId category variant condition source sellerKey sellerName brand brandKey title url image priceUyu ficha currencyInferred";

export async function publishBrandPages(today: string): Promise<DataPagePlan & { branded: number }> {
  const cutoff = new Date(Date.parse(`${today}T12:00:00Z`) - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
  const stored = (await EquiparListingModel.find({ lastSeen: { $gte: cutoff }, suspect: false, unavailable: null })
    .select(`-_id ${FIELDS}`)
    .lean()) as unknown as (BrandPageRow & { currencyInferred?: boolean })[];

  // Rows this run did not read again keep the brand they were saved with: settled here, so the page and
  // the directory's «Marca» filter count the same adverts. After the first run there is nothing to write.
  const rows = stored.map(withTitleBrand);
  const changed = rows.filter((row, index) => row !== stored[index]);
  for (let at = 0; at < changed.length; at += 1000)
    await EquiparListingModel.bulkWrite(
      changed.slice(at, at + 1000).map(({ listingId, brand, brandKey }) => ({
        updateOne: { filter: { listingId }, update: { $set: { brand, brandKey } } },
      })) as any,
      { ordered: false }
    );

  const pages = buildBrandPages(rows.filter((row) => !row.currencyInferred));
  return { ...(await publishDataPages(BRAND_PAGES_FAMILY, pages, today)), branded: changed.length };
}
