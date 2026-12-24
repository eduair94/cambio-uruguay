// Los 0 km de las webs de marcas y concesionarias, leídos e identificados, listos para guardar junto a
// los de Mercado Libre (sync_autos_new.ts).
import { buildCarDictionary } from "../catalog/dictionary";
import { safeSourcePermalink, safeSourcePicture } from "../sources/registry";
import type { CarModelVocabulary, RawCarListing } from "../types";
import { readNewCarSites, type PageReader } from "./harvest";
import { identifySite, modelFuels } from "./identify";
import { NEW_CAR_SITES, type NewCarSite } from "./sites";

/** Lo que hace falta saber de un aviso de Mercado Libre para reconocer los modelos. */
export type KnownCar = Pick<RawCarListing, "source" | "brandId" | "brand" | "modelId" | "model" | "fuel">;

export interface NewCarSiteReport {
  id: string;
  name: string;
  offers: number;
  listings: number;
  requests: number;
  note: string | null;
}

export async function harvestNewCarWebs(input: {
  readPage: PageReader;
  known: readonly KnownCar[];
  vocabularies: readonly CarModelVocabulary[];
  now: Date;
  sites?: readonly NewCarSite[];
}): Promise<{ listings: RawCarListing[]; sites: NewCarSiteReport[] }> {
  const { known, vocabularies, now } = input;
  const reads = await readNewCarSites(input.readPage, input.sites ?? NEW_CAR_SITES);
  const context = { now, observedAt: now.toISOString(), dictionary: buildCarDictionary(known, vocabularies), fuels: modelFuels(known) };
  const listings: RawCarListing[] = [];
  const sites = reads.map(({ site, offers, requests, note }): NewCarSiteReport => {
    const own = identifySite(site, offers, context).listings.filter(listing => safeSourcePermalink(listing.source, listing.permalink));
    listings.push(...own.map(listing => {
      const picture = safeSourcePicture(listing.source, listing.picture);
      return { ...listing, picture, pictureCount: picture ? 1 : null };
    }));
    return { id: site.id, name: site.name, offers: offers.length, listings: own.length, requests, note };
  });
  // Lo que un sitio calla lo dice otro: AutoStore escribe que el Q05 es eléctrico y la marca no.
  const fuels = modelFuels([...known, ...listings]);
  return {
    listings: listings.map(listing => ({ ...listing, fuel: listing.fuel ?? fuels.get(`${listing.brandId}|${listing.modelId}`) ?? null })),
    sites,
  };
}
