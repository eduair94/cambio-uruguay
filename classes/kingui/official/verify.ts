// ¿El local que publica Tengui es uno donde el emisor dice que vale el beneficio?
//
// Tengui ubica cada comercio buscando su nombre en Google, y a veces el resultado es un homónimo:
// «Alma Boutique» (adherida a Club El País en Punta Carretas Shopping) llegó al mapa con un segundo
// local en Santa Rosa que era otra tienda. Este módulo contrasta cada local de Tengui con la ficha
// OFICIAL del emisor (`clubelpais.ts`) y decide, local por local:
//
// - `match`: la ficha oficial lo confirma (misma calle y número, el shopping que nombra, el punto
//   geocodificado de su dirección) o Bankos tiene un local de la misma marca a ≤ 300 m.
// - `elsewhere`: hay EVIDENCIA de que la dirección oficial queda en otro lado (a más de 2 km, o en
//   otro departamento). Sólo esto descarta un local.
// - `unknown`: no se pudo saber. El local se queda: sin evidencia no se borra nada.
//
// Y sólo se descarta en marcas cuyos beneficios son TODOS de emisores con ficha leída: si la marca
// tiene además, por ejemplo, un descuento de Santander en toda la cadena, el local puede ser real
// para ese otro emisor, y borrarlo le sacaría un descuento verdadero. Esos casos se cuentan
// (`wouldDropShared`) y no se tocan.
import { nearestDepartment } from "../../bankosbrands/candidates";
import type { KinguiBrand, KinguiPoint } from "../types";
import { isClubElPaisBank, type OfficialListing } from "./clubelpais";

export interface LatLng {
  lat: number;
  lng: number;
}

/** Lo que el job juntó antes de verificar: las fichas leídas y los puntos geocodificados. */
export interface OfficialEvidence {
  /** Por URL oficial; null = se pidió y no se pudo leer (no confirma ni descarta). */
  listings: Map<string, OfficialListing | null>;
  /** Por `geocodeKey(lugar, departamento)`; null = Google no dio un punto aceptable. */
  geocodes: Map<string, LatLng | null>;
}

export interface DroppedPoint {
  address: string | null;
  latitude: number;
  longitude: number;
  /** Qué dirección oficial lo contradice y por qué. */
  reason: string;
}

export interface OfficialVerificationStats {
  listingsRead: number;
  listingsUnreadable: number;
  brandsChecked: number;
  pointsMatched: number;
  pointsUnknown: number;
  pointsDropped: number;
  /** Locales que la ficha contradice pero se quedan porque la marca tiene otros emisores. */
  wouldDropShared: number;
  droppedSamples: string[];
  /** Muestras de `wouldDropShared`, para revisarlas a mano. */
  sharedSamples: string[];
}

/** Dos locales a esta distancia o menos son el mismo (la regla 7 de la fusión del app). */
const SAME_STORE_METERS = 300;
/** Un shopping o el aeropuerto: el local tiene que caer adentro. */
const LANDMARK_METERS = 500;
/** Más lejos que esto de la dirección oficial es otro lugar (una geocodificación puede errar una cuadra o diez). */
const ELSEWHERE_METERS = 2000;

/** Lugares que las fichas nombran sin calle. Coordenadas: mediana de los locales de Tengui que los nombran (21/12/2026). */
const LANDMARKS: Array<{ pattern: RegExp; at: LatLng; radius?: number }> = [
  { pattern: /punta carretas shopping/, at: { lat: -34.92403, lng: -56.15866 } },
  { pattern: /montevideo shopping/, at: { lat: -34.90306, lng: -56.13672 } },
  { pattern: /tres cruces/, at: { lat: -34.8939, lng: -56.16672 } },
  { pattern: /portones/, at: { lat: -34.88114, lng: -56.08117 } },
  { pattern: /nuevo ?centro/, at: { lat: -34.86894, lng: -56.16981 } },
  { pattern: /costa urbana/, at: { lat: -34.84095, lng: -55.99349 } },
  { pattern: /punta shopping/, at: { lat: -34.94079, lng: -54.93427 } },
  { pattern: /plaza italia shopping/, at: { lat: -34.88769, lng: -56.11791 } },
  { pattern: /las piedras shopping/, at: { lat: -34.72543, lng: -56.2036 } },
  { pattern: /colonia shopping/, at: { lat: -34.46587, lng: -57.83684 } },
  { pattern: /salto shopping/, at: { lat: -31.38416, lng: -57.9443 } },
  // El aeropuerto es grande: la terminal y lo que Google llama «aeropuerto» quedan a ~1,5 km.
  { pattern: /aeropuerto (internacional )?de carrasco/, at: { lat: -34.8383, lng: -56.0308 }, radius: 2500 },
];

/**
 * Localidades y barrios que una ficha puede nombrar, con su departamento. Sólo nombres que no son
 * también calles de Montevideo: «Florida 1460», «Rivera 2696», «Paysandú 1100», «Maldonado 1200» o
 * «Canelones 900» son direcciones montevideanas, y leerlos como departamento descartaría locales
 * buenos.
 */
const LOCALITIES: Array<[RegExp, string]> = [
  [/\b(montevideo|pocitos|punta carretas|carrasco|malvin|buceo|cordon|ciudad vieja|parque rodo|la blanqueada|punta gorda)\b/, "Montevideo"],
  [/\b(punta del este|la barra|jose ignacio|piriapolis|manantiales)\b/, "Maldonado"],
  [/\b(ciudad de la costa|atlantida|santa rosa|solymar|lagomar|shangrila|el pinar|parque del plata|la floresta)\b/, "Canelones"],
  [/\b(colonia del sacramento|carmelo|nueva helvecia)\b/, "Colonia"],
  [/\b(la paloma|la pedrera|punta del diablo)\b/, "Rocha"],
  [/\bfray bentos\b/, "Río Negro"],
];

/** Palabras que no identifican una calle: abreviaturas, conectores, ciudades, «local», «piso». */
const NOISE = new Set(
  [
    "avenida", "bulevar", "boulevard", "doctor", "general", "ingeniero", "coronel", "calle", "esquina",
    "entre", "local", "locales", "nivel", "piso", "montevideo", "departamento", "uruguay", "punta",
    "este", "shopping", "frente", "apartamento", "oficina", "barrio", "ciudad", "costa", "rambla",
    "maldonado", "canelones", "colonia",
  ],
);

export function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokens(value: string): { words: Set<string>; numbers: Set<string> } {
  const words = new Set<string>();
  const numbers = new Set<string>();
  for (const token of normalize(value).split(" ")) {
    // Un número de puerta: 2 a 4 cifras. Cinco cifras son el código postal («11300»).
    if (/^\d{2,4}$/.test(token)) numbers.add(token);
    else if (/^[a-z]{4,}$/.test(token) && !NOISE.has(token)) words.add(token);
  }
  return { words, numbers };
}

const shares = (a: Set<string>, b: Set<string>): number => [...a].filter((x) => b.has(x)).length;

/**
 * ¿La dirección de la fuente es la de la ficha oficial? Misma puerta y una palabra de la calle, o
 * (cuando alguna de las dos no da número) dos palabras de calle en común: una esquina.
 */
export function addressMatches(official: string, address: string | null): boolean {
  if (!address) return false;
  const a = tokens(official);
  const b = tokens(address);
  if (shares(a.numbers, b.numbers) && shares(a.words, b.words)) return true;
  if ((!a.numbers.size || !b.numbers.size) && shares(a.words, b.words) >= 2) return true;
  return false;
}

export function metersBetween(a: LatLng, b: LatLng): number {
  const r = 6_371_000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

export function landmarkOf(place: string): { at: LatLng; radius: number } | null {
  const text = normalize(place);
  const hit = LANDMARKS.find((l) => l.pattern.test(text));
  return hit ? { at: hit.at, radius: hit.radius ?? LANDMARK_METERS } : null;
}

/** El departamento que nombra la ficha («…, Montevideo», «Pocitos», «Punta del Este»), o null. */
export function officialDepartment(place: string): string | null {
  const text = normalize(place);
  for (const [pattern, department] of LOCALITIES) if (pattern.test(text)) return department;
  return null;
}

/** El departamento de un local de la fuente: el que cierra su dirección, si no el de su punto. */
export function pointDepartment(point: KinguiPoint): string | null {
  const named = point.address?.match(/Departamento de ([^,]+)/i)?.[1]?.trim();
  if (named) return named;
  return nearestDepartment(point.latitude, point.longitude);
}

const sameDepartment = (a: string, b: string): boolean => normalize(a) === normalize(b);

export function geocodeKey(place: string, department: string | null): string {
  return `${normalize(place)}|${normalize(department ?? "")}`;
}

/** El departamento con el que se geocodifica un lugar: el que nombra la ficha, si no el del local. */
export function geocodeDepartmentFor(place: string, point: KinguiPoint): string | null {
  return officialDepartment(place) ?? pointDepartment(point);
}

export type PlaceVerdict = { kind: "match" | "elsewhere" | "unknown"; why: string };

/** Un local contra UNA dirección oficial. */
export function judgePlace(
  place: string,
  point: KinguiPoint,
  geocodes: OfficialEvidence["geocodes"],
): PlaceVerdict {
  const here: LatLng = { lat: point.latitude, lng: point.longitude };
  if (addressMatches(place, point.address)) return { kind: "match", why: "dirección" };

  const landmark = landmarkOf(place);
  if (landmark) {
    const meters = metersBetween(here, landmark.at);
    if (meters <= landmark.radius) return { kind: "match", why: "lugar" };
    if (meters > Math.max(ELSEWHERE_METERS, landmark.radius * 2)) return { kind: "elsewhere", why: `a ${Math.round(meters / 1000)} km de «${place}»` };
  }

  const geocoded = geocodes.get(geocodeKey(place, geocodeDepartmentFor(place, point)));
  if (geocoded) {
    const meters = metersBetween(here, geocoded);
    if (meters <= ELSEWHERE_METERS) return { kind: "match", why: "geocodificado" };
    return { kind: "elsewhere", why: `a ${Math.round(meters / 1000)} km de «${place}»` };
  }

  const official = officialDepartment(place);
  const mine = pointDepartment(point);
  if (official && mine && !sameDepartment(official, mine)) {
    return { kind: "elsewhere", why: `en ${mine}; la ficha dice ${official} («${place}»)` };
  }
  return { kind: "unknown", why: "sin evidencia" };
}

/** Un local contra todas las direcciones de las fichas: alcanza con que una lo confirme. */
export function judgePoint(
  point: KinguiPoint,
  places: readonly string[],
  geocodes: OfficialEvidence["geocodes"],
): PlaceVerdict {
  const verdicts = places.map((place) => judgePlace(place, point, geocodes));
  const match = verdicts.find((v) => v.kind === "match");
  if (match) return match;
  if (verdicts.length && verdicts.every((v) => v.kind === "elsewhere")) {
    return { kind: "elsewhere", why: verdicts.map((v) => v.why).join("; ") };
  }
  return { kind: "unknown", why: "sin evidencia" };
}

export interface BankosLocations {
  brandLocations?: Record<string, string[]>;
  locations: Record<string, { location: { coordinates: [number, number] } }>;
}

function bankosPointsOf(brand: KinguiBrand, bankos: BankosLocations): LatLng[] {
  if (!brand.bankosBrandId) return [];
  return (bankos.brandLocations?.[brand.bankosBrandId] ?? [])
    .map((id) => bankos.locations[id]?.location?.coordinates)
    .filter((c): c is [number, number] => Array.isArray(c) && c.length === 2)
    .map(([lng, lat]) => ({ lat, lng }));
}

/** Las fichas oficiales leídas de una marca (las URLs de sus ofertas). */
export function listingsOf(brand: KinguiBrand, evidence: OfficialEvidence): OfficialListing[] {
  const out: OfficialListing[] = [];
  for (const offer of brand.offers) {
    if (!offer.termsUrl) continue;
    const listing = evidence.listings.get(offer.termsUrl);
    if (listing && !out.some((l) => l.url === listing.url)) out.push(listing);
  }
  return out;
}

const canonicalBank = (bankId: string): string => (isClubElPaisBank(bankId) ? "clubelpais" : bankId);

export function emptyVerificationStats(): OfficialVerificationStats {
  return {
    listingsRead: 0,
    listingsUnreadable: 0,
    brandsChecked: 0,
    pointsMatched: 0,
    pointsUnknown: 0,
    pointsDropped: 0,
    wouldDropShared: 0,
    droppedSamples: [],
    sharedSamples: [],
  };
}

/**
 * Aplica la verificación a las marcas ya cruzadas con Bankos. Devuelve marcas NUEVAS (no muta):
 * con `officialListings` (lo que dice cada ficha, para la página) y, si corresponde, sin los
 * locales que la ficha contradice (`droppedPoints`, para auditar).
 */
export function applyOfficialVerification(
  brands: readonly KinguiBrand[],
  bankos: BankosLocations,
  evidence: OfficialEvidence,
): { brands: KinguiBrand[]; stats: OfficialVerificationStats } {
  const stats = emptyVerificationStats();
  for (const listing of evidence.listings.values()) {
    if (listing) stats.listingsRead++;
    else stats.listingsUnreadable++;
  }
  const out = brands.map((brand) => {
    const listings = listingsOf(brand, evidence);
    if (!listings.length) return brand;
    const withListings: KinguiBrand = { ...brand, officialListings: listings };
    // Una ficha que remite al localizador del comercio vale en toda la cadena: no descarta nada.
    if (listings.some((l) => l.chainWide)) return withListings;
    const places = listings.flatMap((l) => l.places);
    if (!places.length) return withListings;
    stats.brandsChecked++;

    // ¿Todos los beneficios de la marca son de emisores cuya ficha se leyó? Si no, un local que la
    // ficha contradice puede ser real para otro emisor.
    const checkedBanks = new Set(listings.map((l) => canonicalBank(l.bankId)));
    const soleIssuer = brand.offers.every((offer) => checkedBanks.has(canonicalBank(offer.bankId)));

    const bankosPoints = bankosPointsOf(brand, bankos);
    const kept: KinguiPoint[] = [];
    const dropped: DroppedPoint[] = [];
    for (const point of brand.points) {
      const here = { lat: point.latitude, lng: point.longitude };
      if (bankosPoints.some((b) => metersBetween(here, b) <= SAME_STORE_METERS)) {
        stats.pointsMatched++;
        kept.push(point);
        continue;
      }
      const verdict = judgePoint(point, places, evidence.geocodes);
      if (verdict.kind === "match") {
        stats.pointsMatched++;
        kept.push(point);
      } else if (verdict.kind === "unknown") {
        stats.pointsUnknown++;
        kept.push(point);
      } else if (!soleIssuer) {
        stats.wouldDropShared++;
        if (stats.sharedSamples.length < 40) {
          stats.sharedSamples.push(`${brand.name}: ${point.address ?? "sin dirección"} (${verdict.why})`);
        }
        kept.push(point);
      } else {
        stats.pointsDropped++;
        if (stats.droppedSamples.length < 40) {
          stats.droppedSamples.push(`${brand.name}: ${point.address ?? "sin dirección"} (${verdict.why})`);
        }
        dropped.push({
          address: point.address,
          latitude: point.latitude,
          longitude: point.longitude,
          reason: verdict.why,
        });
      }
    }
    if (!dropped.length) return withListings;
    return { ...withListings, points: kept, droppedPoints: dropped };
  });
  return { brands: out, stats };
}

/**
 * Los lugares que vale la pena geocodificar: los de fichas con dirección concreta que no son un
 * lugar conocido, y sólo para marcas con algún local que la dirección escrita no confirma.
 * Cada uno con el departamento con que se pregunta (el de la ficha, si no el del local).
 */
export function placesToGeocode(
  brands: readonly KinguiBrand[],
  evidence: Pick<OfficialEvidence, "listings">,
): Array<{ place: string; department: string | null }> {
  const out = new Map<string, { place: string; department: string | null }>();
  for (const brand of brands) {
    const listings = listingsOf(brand, { listings: evidence.listings, geocodes: new Map() });
    if (!listings.length || listings.some((l) => l.chainWide)) continue;
    const places = listings.flatMap((l) => l.places);
    for (const point of brand.points) {
      if (places.some((place) => addressMatches(place, point.address))) continue;
      for (const place of places) {
        if (landmarkOf(place)) continue;
        const department = geocodeDepartmentFor(place, point);
        out.set(geocodeKey(place, department), { place, department });
      }
    }
  }
  return [...out.values()];
}
