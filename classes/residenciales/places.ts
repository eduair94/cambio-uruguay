// La ficha de Google Maps de cada residencial, por el proxy de Places del sitio (el de armadores y
// desarmaderos). De Google se guardan el identificador, el punto, el sitio web y el puntaje con su fecha;
// las opiniones y las fotos se piden en vivo desde la ficha (app/server/utils/residencialGoogle.ts).
//
// Que una ficha de Google sea ESTE residencial se decide con la misma regla que une las listas oficiales
// (`matchHomes`): la dirección además del nombre o el teléfono. Una ficha ajena le pondría a un negocio
// real las opiniones de otro.
import { addressParts, departmentOf } from "../desarmaderos/google";
import { draftOf, listedOf, matchHomes, type Listed } from "./merge";
import { fold, phonesOf } from "./text";
import type { GoogleFacts, ListedHome } from "./types";

/** Una calle o una puerta suelta: Google encontró la dirección, no un negocio. */
const NOT_A_BUSINESS = new Set(["route", "street_address", "premise", "subpremise", "intersection", "locality", "postal_code", "park"]);
/** La plazoleta que lleva el nombre del mismo médico que el hogar. */
const NOT_A_HOME = /^(plaza|plazoleta|parque|escuela|liceo|policlinica|club|parroquia|iglesia|capilla|farmacia)\b/;

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const number = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

export function googleFacts(raw: unknown): GoogleFacts | null {
  const place = (raw ?? {}) as Record<string, any>;
  const placeId = text(place.place_id);
  const name = text(place.name);
  const address = text(place.formatted_address);
  const lat = number(place.geometry?.location?.lat);
  const lng = number(place.geometry?.location?.lng);
  if (!placeId || !name || !address || lat === null || lng === null) return null;
  if (Array.isArray(place.types) && place.types.some((type: string) => NOT_A_BUSINESS.has(type))) return null;
  const count = number(place.user_ratings_total) ?? 0;
  return {
    placeId, name, address, lat, lng,
    phone: phonesOf(text(place.formatted_phone_number))[0] ?? null,
    website: text(place.website),
    rating: count > 0 ? number(place.rating) : null,
    count,
    closed: place.business_status === "CLOSED_PERMANENTLY",
  };
}

const placeDepartment = (place: Pick<GoogleFacts, "address">): string | null => departmentOf(place.address.replace(/, Uruguay$/, ""));

/** ¿La ficha de Google es de este residencial? */
export function isSameHome(home: Listed, place: Pick<GoogleFacts, "name" | "address" | "phone">): boolean {
  if (NOT_A_HOME.test(fold(place.name)) && !/residen|hogar|adult/.test(fold(place.name))) return false;
  const department = placeDepartment(place);
  if (!department || department !== home.department) return false;
  const { street, locality } = addressParts(place.address.replace(/, Uruguay$/, ""));
  const listed: ListedHome = {
    // «Residencial X, para disfrutar el verde», «Residencial X | Habilitado por el MSP»: lo primero es el nombre.
    name: place.name.split(/\s*[,|(]|\s-\s/)[0] || place.name,
    department, locality, address: street, phones: place.phone ? [place.phone] : [], places: null, year: null,
  };
  return matchHomes(draftOf(listedOf(home)), draftOf(listed)) === "same";
}

/** Un pedido a Google que no contestó: distinto de «contestó y no está». */
export class GoogleUnavailable extends Error {}

export interface PlacesGateway {
  search(query: string): Promise<GoogleFacts[]>;
  /** null si la ficha ya no existe. */
  details(placeId: string): Promise<GoogleFacts | null>;
}

// Sin `reviews` ni `photos`: se piden en vivo desde la página, y acá sólo encarecerían la lectura.
const DETAIL_FIELDS = "place_id,name,formatted_address,geometry,business_status,rating,user_ratings_total,website,formatted_phone_number,types";

export function placesGateway(base: string): PlacesGateway {
  const ask = async (path: string, params: Record<string, string>): Promise<{ status: string; result?: unknown; results?: unknown[] }> => {
    const url = `${base.replace(/\/+$/, "")}/${path}?${new URLSearchParams({ language: "es", region: "uy", ...params })}`;
    const answer = await fetch(url, { signal: AbortSignal.timeout(20_000) }).then(response => response.json(), () => null);
    if (!/^(OK|ZERO_RESULTS|NOT_FOUND|INVALID_REQUEST)$/.test(answer?.status)) throw new GoogleUnavailable(`${path}: ${answer?.status ?? "sin respuesta"}`);
    return answer;
  };
  return {
    search: async query => ((await ask("textSearch", { query })).results ?? []).map(googleFacts).filter((facts): facts is GoogleFacts => !!facts),
    details: async placeId => {
      const { status, result } = await ask("placeDetails", { place_id: placeId, fields: DETAIL_FIELDS });
      if (status === "OK" && !(result as { geometry?: unknown } | undefined)?.geometry) throw new GoogleUnavailable("placeDetails: OK sin la ficha");
      return googleFacts(result);
    },
  };
}

export const searchQuery = (home: Listed): string =>
  [/residen|hogar/i.test(home.name) ? home.name : `Residencial ${home.name}`, home.address, home.area ?? home.locality, home.department, "Uruguay"].filter(Boolean).join(", ");

/** La ficha de Google de este residencial, o null. El teléfono, que decide muchos cruces, sólo viene en el detalle. */
export async function findPlace(home: Listed, gateway: PlacesGateway): Promise<GoogleFacts | null> {
  const near = (await gateway.search(searchQuery(home))).filter(place => placeDepartment(place) === home.department).slice(0, 2);
  for (const candidate of near) {
    const place = await gateway.details(candidate.placeId);
    if (place && isSameHome(home, place)) return place;
  }
  return null;
}
