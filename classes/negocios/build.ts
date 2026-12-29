// De lo guardado de cada negocio a la ficha publicada.
import { fold } from "../residenciales/text";
import { acceptReading } from "./accept";
import { readingHash } from "./reading";
import type { Rubro } from "./rubros";
import { ownWebsite, socialOf } from "./site";
import type { BusinessPlace, NegocioEntry, NegociosSnapshot } from "./types";

/**
 * Un negocio que Google no mostró en este plazo no se publica: su puntaje y su dirección ya son viejos. Cubre los 33 días
 * entre dos barridos más un mes entero sin cupo, que es lo que espera un rubro al que le toca cuando ya se gastó.
 */
export const PUBLISH_DAYS = 70;
/** Un sitio que dejó de contestar no prueba para siempre lo que decía: se relee a los 30 días y se reintenta. */
export const READING_DAYS = 80;
/** Un barrido que trae menos que esta parte del anterior es una falla, no un cierre masivo. */
const THIN = 0.6;

/** Bajas pedidas por el propio negocio: `placeId` de Google. No se publica ni se vuelve a sumar. */
export const NEGOCIO_OPT_OUT: ReadonlySet<string> = new Set<string>([]);

export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
/** Lo que decía la gente hace más de medio año ya no se cuenta: la ficha se relee a los 90 días. */
const OPINIONS_DAYS = 180;
/** Los que se publican y se siguen mirando. */
export const isOpen = ({ status }: Pick<BusinessPlace, "status">): boolean => status === "abierto" || status === "cerrado-por-ahora";
export const sweepIsThin = (found: number, before: number): boolean => found < before * THIN;

export function entryOf(place: BusinessPlace, rubro: Rubro, day: string): NegocioEntry {
  const name = fold(place.name);
  const website = ownWebsite(place.details?.website ?? null);
  const linked = socialOf(place.details?.website ?? null);
  const site = website ? place.site : null;
  // Una lectura de otro texto no prueba lo que dice el sitio de hoy.
  const reading = site && daysBetween(site.readAt, day) <= READING_DAYS && place.reading?.hash === readingHash(rubro.key, site.pages) ? place.reading : null;
  const { services, prices } = acceptReading(reading, rubro, site?.pages ?? [], day, site?.readAt);
  const said = new Set(services.map(service => service.key));
  const named = rubro.services
    .filter(service => !said.has(service.key) && service.name?.test(name))
    .map(({ key }) => ({ key, from: "nombre" as const, quote: null }));
  const order = rubro.services.map(service => service.key);
  return {
    placeId: place.placeId,
    slug: place.slug,
    name: place.name,
    address: place.address,
    locality: place.locality,
    department: place.department,
    barrio: place.barrio,
    lat: place.lat,
    lng: place.lng,
    rating: place.rating,
    reviews: place.reviews,
    closedForNow: place.status === "cerrado-por-ahora",
    website,
    instagram: linked.instagram ?? site?.instagram ?? null,
    facebook: linked.facebook ?? site?.facebook ?? null,
    ...(place.details?.photo && { photo: true as const }),
    ...((place.whatsapp?.status === "yes" || (site && place.siteWhatsapp?.status === "yes")) && { whatsapp: true as const }),
    hours: place.details?.hours ?? null,
    services: [...services, ...named].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)),
    prices,
    opinions: place.opinions?.topics.length && daysBetween(place.opinions.readAt, day) <= OPINIONS_DAYS ? place.opinions : null,
    siteReadAt: reading ? site!.readAt : null,
    seenAt: place.seenAt,
  };
}

const hostOf = ({ website }: Pick<NegocioEntry, "website">): string | null => website && new URL(website).hostname.replace(/^www\./, "");
/** Una promoción de una cadena suele valer en algunas sucursales, y cuáles son no se lee: no se le adjudica a ninguna. */
function withoutChainPromos(entries: readonly NegocioEntry[]): NegocioEntry[] {
  const branches = new Map<string, number>();
  for (const entry of entries) {
    const host = hostOf(entry);
    if (host) branches.set(host, (branches.get(host) ?? 0) + 1);
  }
  return entries.map(entry =>
    (branches.get(hostOf(entry) ?? "") ?? 0) > 1 ? { ...entry, prices: entry.prices.filter(({ kind }) => kind !== "promo") } : entry
  );
}

export function buildSnapshot(places: readonly BusinessPlace[], rubro: Rubro, sweptAt: string, now: Date, day: string): NegociosSnapshot {
  const entries = places
    .filter(place => isOpen(place) && !NEGOCIO_OPT_OUT.has(place.placeId) && daysBetween(place.seenAt, day) <= PUBLISH_DAYS)
    .map(place => entryOf(place, rubro, day))
    .sort((a, b) => a.slug.localeCompare(b.slug));
  return { key: rubro.key, generatedAt: now.toISOString(), sweptAt, entries: withoutChainPromos(entries) };
}
