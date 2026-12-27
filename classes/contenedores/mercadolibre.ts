// Mercado Libre for the container directory: two readings of the same bridge, merged by advert.
//
// 1. The free-text searches of the shared retail reader's response: every advert whatever its category
//    (a container is filed under houses, warehouses, offices, "otros inmuebles" and plain products).
//    It carries the category, which is what says whether the advert is a sale or a rent.
// 2. The property categories read RAW, as rentals does: only that layout prints the surface, the
//    bedrooms and the place. It adds those fields and the adverts the free search ranked too low.
//
// The first is enough to publish, so a change in the raw layout costs the filters, not the directory.
import { fetchJson } from "../retail/net";
import { ML_API_BASE, mlToListing } from "../retail/sources/mercadolibre";
import type { RetailListing, RetailSourceResult } from "../retail/types";
import { collectPolycards } from "../rentals/sources/mercadolibre";
import { ML_PAGE_SIZE, mlPageMatches, mlParams, type MLSearchEvidence } from "../rentals/sources/mercadolibreSearch";
import { parseAttributes, parseLocationLine } from "../rentals/normalize";
import { ATTR } from "./build";
import { CONTENEDOR_SPEC } from "./registry";
import { isContainerAdvert } from "./specs";

const TEXT_PAGE = 50;
const TEXT_PAGES = 3;
const RAW_PAGES = 5;

/** The property categories the sample of 26/12/2026 found containers in, sale and rent. */
export const RAW_CATEGORIES = [
  "MLU6396", "MLU6395", "MLU1468", "MLU1467", "MLU455468", "MLU455467", "MLU50635", "MLU50634",
] as const;
const RAW_WORDS = ["contenedor", "container"] as const;

type Card = ReturnType<typeof collectPolycards>[number];
type MlResult = Parameters<typeof mlToListing>[0];

/** A property card as a retail listing, with what only this layout prints. */
export function cardToListing(card: Card, observedAt: string): RetailListing | null {
  const part = (type: string) => card.components?.find((component) => component.type === type);
  const params = new URLSearchParams(String(card.metadata?.url_params || "").replace(/^\?/, ""));
  const listing = mlToListing(
    {
      id: card.metadata?.id,
      title: part("title")?.title?.text || params.get("title") || "",
      permalink: params.get("permalink") || "",
      price: {
        amount: Number(part("price")?.price?.current_price?.value ?? params.get("price")),
        currency: part("price")?.price?.current_price?.currency || params.get("currency_id") || "",
      },
      image: params.get("picture") || params.get("thumbnail") || undefined,
    },
    observedAt
  );
  if (!listing) return null;
  const { bedrooms, bathrooms, area } = parseAttributes(part("attributes_list")?.attributes_list?.texts || []);
  const place = parseLocationLine(part("location")?.location?.text || params.get("location") || "");
  const facts: Array<[string, string | number | null | undefined]> = [
    [ATTR.mlCategory, card.metadata?.category_id],
    [ATTR.area, area],
    [ATTR.bedrooms, bedrooms],
    [ATTR.bathrooms, bathrooms],
    [ATTR.department, place.department],
    [ATTR.neighborhood, place.neighborhood],
  ];
  for (const [key, value] of facts) if (value !== null && value !== undefined && value !== "") listing.attributes[key] = String(value);
  return listing;
}

/** The same advert read twice: the free search names the seller, the property card the rest. */
export function mergeReadings(text: RetailListing | undefined, raw: RetailListing): RetailListing {
  if (!text) return raw;
  return { ...text, image: text.image ?? raw.image, attributes: { ...text.attributes, ...raw.attributes } };
}

export interface MlContainerOptions {
  /** Epoch ms after which no new page starts: the bridge is shared by every hourly job. */
  deadlineAt: number;
  fetchPage?: <T>(url: string) => Promise<T | null>;
}

export async function harvestContainersFromMl(options: MlContainerOptions): Promise<RetailSourceResult> {
  const fetchPage =
    options.fetchPage ?? (<T,>(url: string) => fetchJson<T>(url, { timeoutMs: 45_000, retries: 1, unthrottled: true }));
  const observedAt = new Date().toISOString();
  const byId = new Map<string, RetailListing>();
  let textPages = 0;
  let rawPages = 0;
  let refused = 0;
  const onTime = () => Date.now() < options.deadlineAt;

  for (const q of CONTENEDOR_SPEC.mlQueries ?? []) {
    for (let page = 0; page < TEXT_PAGES && onTime(); page++) {
      const query = new URLSearchParams({ country: "UY", limit: String(TEXT_PAGE), q, offset: String(page * TEXT_PAGE) });
      const answer = await fetchPage<{ results?: MlResult[] }>(`${ML_API_BASE}/search?${query}`);
      const results = answer?.results ?? [];
      if (answer) textPages += 1;
      for (const result of results) {
        const listing = mlToListing(result, observedAt);
        if (!listing || !isContainerAdvert(listing.title)) continue;
        if (result.category_id) listing.attributes[ATTR.mlCategory] = result.category_id;
        byId.set(listing.listingId, listing);
      }
      if (results.length < TEXT_PAGE) break;
    }
  }

  for (const category of RAW_CATEGORIES) {
    for (const q of RAW_WORDS) {
      for (let page = 0; page < RAW_PAGES && onTime(); page++) {
        const offset = page * ML_PAGE_SIZE;
        const answer = await fetchPage<MLSearchEvidence & { components?: unknown }>(
          `${ML_API_BASE}/search?${mlParams({ category, q }, offset)}`
        );
        if (!answer) break;
        // The search can drop the category and answer with everything: then it proves nothing.
        if (!mlPageMatches(answer, { category }, offset)) {
          refused += 1;
          break;
        }
        rawPages += 1;
        const cards = collectPolycards(answer.components ?? answer);
        for (const card of cards) {
          if (card.metadata?.category_id !== category) continue;
          const listing = cardToListing(card, observedAt);
          if (!listing || !isContainerAdvert(listing.title)) continue;
          byId.set(listing.listingId, mergeReadings(byId.get(listing.listingId), listing));
        }
        if (cards.length < ML_PAGE_SIZE) break;
      }
    }
  }

  const listings = [...byId.values()];
  const withFacts = listings.filter((listing) => listing.attributes[ATTR.area] || listing.attributes[ATTR.department]).length;
  return {
    listings,
    ok: textPages + rawPages > 0 && listings.length > 0,
    note: `${textPages} páginas de búsqueda y ${rawPages} de inmuebles, ${listings.length} avisos, ${withFacts} con superficie o departamento${refused ? `, ${refused} rubros ignorados por el buscador` : ""}${onTime() ? "" : ", corte por reloj"}`,
  };
}
