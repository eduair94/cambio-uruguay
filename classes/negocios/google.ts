// Places por el proxy del VPS (`:2221`). Sin tope de pedidos: la clave es de uso ilimitado.
import { fold } from "../residenciales/text";
import type { AskNearby } from "./sweep";
import type { Rubro } from "./rubros";

const TIMEOUT_MS = 20_000;

async function ask(base: string, path: string, params: Record<string, string>): Promise<Record<string, any> | null> {
  const url = `${base.replace(/\/+$/, "")}/${path}?${new URLSearchParams({ language: "es", ...params })}`;
  const answer = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    .then(response => response.json() as Promise<Record<string, any>>)
    .catch(() => null);
  return answer?.data ?? answer;
}

export function nearbyAsker(base: string, rubro: Rubro): AskNearby {
  return async search => {
    const location = `${search.lat},${search.lng}`;
    const answer = await ask(
      base,
      "placesNearby",
      "token" in search ? { location, pagetoken: search.token } : { location, radius: String(search.radiusM), ...rubro.searches[search.by] }
    );
    if (!/^(OK|ZERO_RESULTS)$/.test(answer?.status)) return null;
    return { results: answer!.results ?? [], next: answer!.next_page_token ?? null };
  };
}

/** La ficha con lo mismo que trae una búsqueda, para el que ninguna búsqueda muestra. null si no contestó o no existe. */
export async function readPlace(base: string, placeId: string): Promise<unknown> {
  const fields = "place_id,name,types,business_status,geometry,plus_code,vicinity,rating,user_ratings_total,international_phone_number";
  const answer = await ask(base, "placeDetails", { place_id: placeId, fields });
  return answer?.status === "OK" ? (answer.result ?? null) : null;
}

const DETAIL_FIELDS = "place_id,name,types,business_status,website,opening_hours,international_phone_number,photos";
/** Las opiniones sólo se piden si alcanzan para contar algo. */
const WITH_REVIEWS = `${DETAIL_FIELDS},reviews`;
export interface PlaceDetails {
  /** Puede ser otro que el pedido: Google junta fichas y les cambia el id. */
  placeId: string;
  name: string;
  types: string[];
  website: string | null;
  hours: unknown;
  status: string | null;
  /** `+598 2604 7480`. */
  phone: string | null;
  /** La referencia de la primera foto que subió el propio negocio. */
  photo: string | null;
  /** Las que tienen algo escrito, si se pidieron. */
  reviews?: unknown;
}
const plain = (text: string): string => fold(text.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&"));
/** Las de visitantes muestran gente: sólo las firmadas con el nombre del negocio. */
export function ownPhoto(name: string, photos: unknown): string | null {
  const own = plain(name);
  const found = (Array.isArray(photos) ? photos : []).find(
    photo => own && photo?.photo_reference && [photo.html_attributions ?? []].flat().some((html: unknown) => typeof html === "string" && plain(html) === own)
  );
  return found ? String(found.photo_reference) : null;
}
/** `gone` si la ficha ya no existe; null si Google no contestó o no entendió el pedido. */
export async function readDetails(base: string, placeId: string, reviews = false): Promise<PlaceDetails | "gone" | null> {
  const answer = await ask(base, "placeDetails", { place_id: placeId, fields: reviews ? WITH_REVIEWS : DETAIL_FIELDS });
  if (/^(NOT_FOUND|ZERO_RESULTS)$/.test(answer?.status)) return "gone";
  if (answer?.status !== "OK" || !answer.result) return null;
  const { place_id, name, types, website, opening_hours, business_status, international_phone_number, photos, reviews: written } = answer.result;
  return {
    placeId: place_id ?? placeId,
    name: name ?? "",
    types: types ?? [],
    website: website ?? null,
    hours: opening_hours,
    status: business_status ?? null,
    phone: international_phone_number ?? null,
    photo: ownPhoto(name ?? "", photos),
    reviews: written,
  };
}
