// Places of Google Maps through the owner's proxy (`:2221` on the server). No cap: the key is unlimited.
import type { GooglePlace } from "./business";

const TIMEOUT_MS = 20_000;
/** Questions in a row without an answer after which the proxy is down: 2.300 of them waiting would take hours. */
const DOWN_AFTER = 40;
const FIELDS = "place_id,name,formatted_address,address_components,geometry,types,business_status,international_phone_number,website,url,rating,user_ratings_total,opening_hours";

export interface PlacesReader {
  /** Ids found; null when Google did not answer, which is not «nothing found». */
  search(query: string): Promise<string[] | null>;
  /** `gone` when Google removed the place. */
  details(placeId: string): Promise<GooglePlace | "gone" | null>;
}

const component = (parts: any[], type: string, field: "short_name" | "long_name"): string =>
  String(parts.find(part => part?.types?.includes(type))?.[field] ?? "");

/** PURE. The details of a place, as the site keeps them. */
export function placeOf(result: any): GooglePlace {
  const parts = Array.isArray(result.address_components) ? result.address_components : [], point = result.geometry?.location;
  return {
    placeId: String(result.place_id), name: String(result.name ?? ""), address: String(result.formatted_address ?? ""),
    country: component(parts, "country", "short_name"),
    department: component(parts, "administrative_area_level_1", "long_name").replace(/^Departamento de\s+/i, ""),
    types: result.types ?? [], status: result.business_status ?? null,
    phone: result.international_phone_number ?? null, website: result.website ?? null, mapsUrl: result.url ?? null,
    rating: typeof result.rating === "number" ? result.rating : null, reviews: Number(result.user_ratings_total) || 0,
    hours: result.opening_hours?.weekday_text ?? [],
    point: typeof point?.lat === "number" && typeof point?.lng === "number" ? { lat: point.lat, lng: point.lng } : null,
  };
}

export function placesReader(base: string): PlacesReader {
  let unanswered = 0;
  const ask = async (path: string, params: Record<string, string>): Promise<any> => {
    if (unanswered >= DOWN_AFTER) return null;
    const url = `${base.replace(/\/+$/, "")}/${path}?${new URLSearchParams({ language: "es", ...params })}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      const answer: any = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) }).then(response => response.json()).catch(() => null);
      const body = answer?.data ?? answer;
      if (/^(?:OK|ZERO_RESULTS|NOT_FOUND)$/.test(body?.status)) { unanswered = 0; return body; }
    }
    unanswered++;
    return null;
  };
  return {
    search: async query => {
      const answer = await ask("textSearch", { query, region: "uy" });
      return answer ? (answer.results ?? []).map((row: any) => String(row.place_id)) : null;
    },
    details: async placeId => {
      const answer = await ask("placeDetails", { place_id: placeId, fields: FIELDS });
      if (!answer) return null;
      return answer.status === "OK" && answer.result ? placeOf(answer.result) : "gone";
    },
  };
}
