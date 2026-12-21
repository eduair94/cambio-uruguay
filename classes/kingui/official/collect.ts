// La parte con red de la verificación contra las fichas oficiales: bajar cada ficha de Club El País
// que nombran las ofertas de Tengui y geocodificar las direcciones que lo necesitan. Las reglas
// viven en `verify.ts` (puro); esto sólo junta la evidencia.
//
// Medido el 21/12/2026: 176 fichas de Club El País, todas 200. A ~1 pedido por segundo son unos 3
// minutos por corrida, una vez por día. Una ficha que no se pudo leer queda en null: no confirma ni
// descarta ningún local.
import axios from "axios";
import { geocodeBranch } from "../../bcuregistry/geocode";
import type { GeocodeFetch } from "../../rentals/facebookGeocode";
import { fetchGeocode } from "../../rentals/facebookGeocode";
import type { KinguiBrand } from "../types";
import { isClubElPaisBank, isClubElPaisListingUrl, parseClubElPaisListing, type OfficialListing } from "./clubelpais";
import { geocodeKey, placesToGeocode, type OfficialEvidence } from "./verify";

const USER_AGENT = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com)";
const PAUSE_MS = 900;
/** Tope de fichas por corrida: el doble de las medidas, para que un listado que crece no la alargue sin fin. */
const MAX_LISTINGS = 400;
/** Tope de direcciones a geocodificar por corrida. */
const MAX_GEOCODES = 150;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Las URLs oficiales que se saben leer, una vez cada una. */
export function officialUrls(brands: readonly KinguiBrand[]): string[] {
  const urls = new Set<string>();
  for (const brand of brands) {
    for (const offer of brand.offers) {
      if (isClubElPaisBank(offer.bankId) && isClubElPaisListingUrl(offer.termsUrl)) {
        urls.add(offer.termsUrl!);
      }
    }
  }
  return [...urls].slice(0, MAX_LISTINGS);
}

export type ListingFetch = (url: string) => Promise<string | null>;

export const fetchListingHtml: ListingFetch = async (url) => {
  try {
    const response = await axios.get<string>(url, {
      timeout: 20_000,
      responseType: "text",
      maxRedirects: 3,
      headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
      validateStatus: (status) => status === 200,
    });
    return typeof response.data === "string" ? response.data : null;
  } catch {
    return null;
  }
};

export async function collectOfficialEvidence(
  brands: readonly KinguiBrand[],
  options: { fetchHtml?: ListingFetch; geocode?: GeocodeFetch; pauseMs?: number } = {},
): Promise<OfficialEvidence> {
  const fetchHtml = options.fetchHtml ?? fetchListingHtml;
  const pauseMs = options.pauseMs ?? PAUSE_MS;
  const listings = new Map<string, OfficialListing | null>();
  const urls = officialUrls(brands);
  for (const [i, url] of urls.entries()) {
    if (i && pauseMs) await sleep(pauseMs);
    const html = await fetchHtml(url);
    listings.set(url, html ? parseClubElPaisListing(html, url) : null);
  }

  const geocodes = new Map<string, { lat: number; lng: number } | null>();
  for (const { place, department } of placesToGeocode(brands, { listings }).slice(0, MAX_GEOCODES)) {
    const { point } = await geocodeBranch(place, "", department ?? "", options.geocode ?? fetchGeocode);
    geocodes.set(geocodeKey(place, department), point ? { lat: point.latitude, lng: point.longitude } : null);
  }
  return { listings, geocodes };
}
