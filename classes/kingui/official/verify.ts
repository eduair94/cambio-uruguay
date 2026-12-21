// ¿Vale el beneficio de ESTE emisor en ESTE local? Las páginas de los emisores tienen la última palabra.
//
// Tengui ubica cada comercio buscando su nombre en Google, y a veces el resultado es un homónimo:
// «Alma Boutique» (adherida a Club El País en Punta Carretas Shopping) llegó al mapa con un segundo
// local en Santa Rosa que era otra tienda. Bankos tampoco es infalible. Este módulo contrasta cada
// local de la marca —los de Tengui y los de Bankos— con la página oficial de cada emisor que la
// publica (Club El País, BBVA, Santander, Scotiabank: ver los lectores de esta carpeta) y decide,
// emisor por emisor:
//
// - `match`: la página lo confirma (misma calle y número, el punto que publica el emisor, el
//   shopping que nombra, el punto geocodificado de su dirección).
// - `elsewhere`: hay EVIDENCIA de que todos los locales que publica el emisor quedan en otro lado
//   (lejos de su punto o de su dirección, o en otro departamento). Sólo esto cuenta en contra.
// - `unknown`: no se pudo saber, o el emisor dice que vale en toda la cadena. Sin evidencia no se
//   le saca nada a nadie.
//
// Con eso, por local:
// - si TODOS los emisores de la marca lo ponen en otro lado, el local sale del mapa (los de Tengui
//   se sacan acá; los de Bankos los oculta el app con las exclusiones);
// - si sólo algunos, el local se queda y esos emisores dejan de ofrecer su beneficio ahí
//   (`officialExclusions`, que el app convierte en `onlyLocationIds` del par).
//
// Y los locales que el emisor publica con su punto exacto y que no están en ninguna fuente se
// AGREGAN (`point.official`), salvo que ya haya uno de la marca a ≤ 300 m: el mismo local no se
// duplica.
import { nearestDepartment } from "../../bankosbrands/candidates";
import type { KinguiBrand, KinguiOffer, KinguiPoint } from "../types";
import { departmentOfPlace, insideDepartment, normalize } from "./departments";
import { isScotiabankBank, scotiabankListingKey } from "./scotiabank";
import type { LatLng, OfficialListing, OfficialSite } from "./types";

export { normalize } from "./departments";
export type { LatLng } from "./types";

/** Lo que el job juntó antes de verificar. */
export interface OfficialEvidence {
  /** Por clave (`listingKeyOf`); null = se pidió y no se pudo leer (no confirma ni descarta). */
  listings: Map<string, OfficialListing | null>;
  /** Por `geocodeKey(lugar, departamento)`; null = Google no dio un punto aceptable. */
  geocodes: Map<string, LatLng | null>;
  /** Los enlaces de Maps de los emisores ya resueltos a su punto; null = no se pudo. */
  links?: Map<string, LatLng | null>;
}

export interface DroppedPoint {
  address: string | null;
  latitude: number;
  longitude: number;
  /** Qué páginas oficiales lo contradicen y por qué. */
  reason: string;
}

/** Los locales (de Tengui o de Bankos) donde un emisor NO ofrece su beneficio, como [lng, lat]. */
export interface OfficialExclusion {
  bankId: string;
  points: Array<[number, number]>;
}

export interface OfficialVerificationStats {
  listingsRead: number;
  listingsUnreadable: number;
  /** Páginas leídas por emisor. */
  listingsByBank: Record<string, number>;
  brandsChecked: number;
  pointsMatched: number;
  pointsUnknown: number;
  /** Locales de Tengui fuera del mapa: todos sus emisores los ponen en otro lado. */
  pointsDropped: number;
  /** Locales de Bankos que el app oculta por lo mismo. */
  bankosHidden: number;
  /** Locales que se quedan, pero donde algún emisor ya no ofrece su beneficio. */
  pointsScoped: number;
  /** Locales que publica un emisor con su punto y no estaban en ninguna fuente. */
  sitesAdded: number;
  droppedSamples: string[];
  /** Muestras de `pointsScoped` y `bankosHidden`, para revisarlas a mano. */
  scopedSamples: string[];
  addedSamples: string[];
}

/** Dos locales a esta distancia o menos son el mismo (la regla 7 de la fusión del app). */
export const SAME_STORE_METERS = 300;
/** Un shopping o el aeropuerto: el local tiene que caer adentro. */
const LANDMARK_METERS = 500;
/** Más lejos que esto de una dirección GEOCODIFICADA es otro lugar (Google puede errar una cuadra o diez). */
const ELSEWHERE_METERS = 2000;
/** Más lejos que esto del punto que publica el EMISOR es otro lugar. */
const PIN_ELSEWHERE_METERS = 1500;

/** Lugares que las páginas nombran sin calle. Coordenadas: mediana de los locales de Tengui que los nombran (21/12/2026). */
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

/** Palabras que no identifican una calle: abreviaturas, conectores, ciudades, «local», «piso». */
const NOISE = new Set(
  [
    "avenida", "bulevar", "boulevard", "doctor", "general", "ingeniero", "coronel", "calle", "esquina",
    "entre", "local", "locales", "nivel", "piso", "montevideo", "departamento", "uruguay", "punta",
    "este", "shopping", "frente", "apartamento", "oficina", "barrio", "ciudad", "costa", "rambla",
    "maldonado", "canelones", "colonia",
  ],
);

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
 * ¿La dirección de la fuente es la de la página oficial? Misma puerta y una palabra de la calle, o
 * (cuando alguna de las dos no da número) dos palabras de calle en común: una esquina.
 */
export function addressMatches(official: string, address: string | null): boolean {
  if (!address) return false;
  // La misma dirección escrita igual (Santander copia la de Google, a veces sin puerta: «Av.
  // Giannattasio, 15000 Ciudad de la Costa…»). Sin esto, el local de Tengui salía del mapa y el del
  // emisor entraba a 1,7 km: el mismo comercio, movido (medido el 21/12/2026).
  const same = normalize(official);
  if (same.length >= 12 && same === normalize(address)) return true;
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

/** Un local a contrastar: de Tengui (con su dirección) o de Bankos (sólo el punto). */
export interface Spot {
  lat: number;
  lng: number;
  address: string | null;
}

/** El departamento de un local: el que cierra su dirección, si no el de la capital más cercana. */
export function spotDepartment(spot: Spot): string | null {
  const named = spot.address?.match(/Departamento de ([^,]+)/i)?.[1]?.trim();
  if (named) return named;
  return nearestDepartment(spot.lat, spot.lng);
}

export function geocodeKey(place: string, department: string | null): string {
  return `${normalize(place)}|${normalize(department ?? "")}`;
}

/** El departamento con el que se geocodifica un lugar: el que dice el emisor, si no el del local. */
export function geocodeDepartmentFor(site: OfficialSite, spot: Spot): string | null {
  return site.department ?? departmentOfPlace(site.text) ?? spotDepartment(spot);
}

/** El punto del emisor para un local: el que publica, o su enlace de Maps ya resuelto. */
export function pinOf(site: OfficialSite, links: OfficialEvidence["links"]): LatLng | null {
  if (site.point) return site.point;
  return site.mapsLink ? (links?.get(site.mapsLink) ?? null) : null;
}

/**
 * ¿El punto del emisor vale como prueba en contra (y para agregar un local)? El de Santander sale de
 * su propio sistema. El enlace de Maps de BBVA lo pega una persona y a veces apunta a otro lado:
 * Dollar Car Rental escribe «Gorlero 993» (Punta del Este) y enlaza el aeropuerto, a 18 km (medido
 * el 21/12/2026). Ese enlace vale sólo si la dirección escrita lo corrobora: su geocodificación o el
 * lugar conocido que nombra quedan a ≤ 2 km del punto.
 */
export function pinIsFirm(site: OfficialSite, pin: LatLng, evidence: Pick<OfficialEvidence, "geocodes">): boolean {
  if (site.point) return true;
  const landmark = landmarkOf(site.text);
  if (landmark) return metersBetween(pin, landmark.at) <= Math.max(ELSEWHERE_METERS, landmark.radius * 2);
  const geocoded = evidence.geocodes.get(geocodeKey(site.text, geocodeDepartmentFor(site, { ...pin, address: null })));
  return !!geocoded && metersBetween(pin, geocoded) <= ELSEWHERE_METERS;
}

export type Verdict = { kind: "match" | "elsewhere" | "unknown"; why: string };

/** Un local contra UN local publicado por el emisor. */
export function judgeSite(site: OfficialSite, spot: Spot, evidence: OfficialEvidence): Verdict {
  const here: LatLng = { lat: spot.lat, lng: spot.lng };
  if (addressMatches(site.text, spot.address)) return { kind: "match", why: "dirección" };

  const pin = pinOf(site, evidence.links);
  if (pin) {
    const meters = metersBetween(here, pin);
    if (meters <= SAME_STORE_METERS) return { kind: "match", why: "punto del emisor" };
    if (meters <= PIN_ELSEWHERE_METERS) return { kind: "unknown", why: "cerca del punto del emisor" };
    if (pinIsFirm(site, pin, evidence)) return { kind: "elsewhere", why: `a ${km(meters)} de «${site.text}»` };
    // Un enlace que su propia dirección no corrobora no prueba nada: decide lo escrito.
  }

  const landmark = landmarkOf(site.text);
  if (landmark) {
    const meters = metersBetween(here, landmark.at);
    if (meters <= landmark.radius) return { kind: "match", why: "lugar" };
    if (meters > Math.max(ELSEWHERE_METERS, landmark.radius * 2)) {
      return { kind: "elsewhere", why: `a ${km(meters)} de «${site.text}»` };
    }
  }

  const geocoded = evidence.geocodes.get(geocodeKey(site.text, geocodeDepartmentFor(site, spot)));
  if (geocoded) {
    const meters = metersBetween(here, geocoded);
    if (meters <= ELSEWHERE_METERS) return { kind: "match", why: "geocodificado" };
    return { kind: "elsewhere", why: `a ${km(meters)} de «${site.text}»` };
  }

  const department = site.department ?? departmentOfPlace(site.text);
  if (department && !insideDepartment(spot.lat, spot.lng, department)) {
    return { kind: "elsewhere", why: `fuera de ${department} («${site.text}»)` };
  }
  return { kind: "unknown", why: "sin evidencia" };
}

const km = (meters: number): string => `${Math.round(meters / 1000)} km`;

/**
 * Un local contra TODAS las páginas de un emisor para la marca (normalmente una). Alcanza con que
 * un local publicado lo confirme; sólo es `elsewhere` si todos lo contradicen.
 */
export function judgeIssuer(listings: readonly OfficialListing[], spot: Spot, evidence: OfficialEvidence): Verdict {
  const verdicts: Verdict[] = [];
  for (const listing of listings) {
    if (listing.chainWide) return { kind: "unknown", why: "toda la cadena" };
    if (listing.sites.length) {
      for (const site of listing.sites) verdicts.push(judgeSite(site, spot, evidence));
    } else if (listing.departments.length) {
      const inside = listing.departments.some((d) => insideDepartment(spot.lat, spot.lng, d));
      verdicts.push(
        inside
          ? { kind: "unknown", why: "en el departamento" }
          : { kind: "elsewhere", why: `fuera de ${listing.departments.join(", ")}` },
      );
    }
  }
  const match = verdicts.find((v) => v.kind === "match");
  if (match) return match;
  if (verdicts.length && verdicts.every((v) => v.kind === "elsewhere")) {
    return { kind: "elsewhere", why: verdicts.map((v) => v.why).join("; ") };
  }
  return { kind: "unknown", why: "sin evidencia" };
}

/** El id del emisor como lo usan el sitio y Bankos (el snapshot guarda Club El País como `elpais`). */
export function siteBankId(bankId: string): string {
  return bankId === "elpais" ? "clubelpais" : bankId === "scotia" ? "scotiabank" : bankId;
}

/** Dónde buscar la página oficial de una oferta: su URL, o el nombre de la marca para Scotiabank. */
export function listingKeyOf(brand: Pick<KinguiBrand, "name">, offer: Pick<KinguiOffer, "bankId" | "termsUrl">): string | null {
  if (isScotiabankBank(offer.bankId)) return scotiabankListingKey(brand.name);
  return offer.termsUrl || null;
}

/** Las páginas oficiales leídas de una marca, por emisor. */
export function listingsByBank(brand: KinguiBrand, evidence: Pick<OfficialEvidence, "listings">): Map<string, OfficialListing[]> {
  const out = new Map<string, OfficialListing[]>();
  for (const offer of brand.offers) {
    const key = listingKeyOf(brand, offer);
    const listing = key ? evidence.listings.get(key) : null;
    if (!listing) continue;
    const bankId = siteBankId(listing.bankId);
    const list = out.get(bankId) ?? [];
    if (!list.some((l) => l.url === listing.url && l.bankId === listing.bankId)) list.push(listing);
    out.set(bankId, list);
  }
  return out;
}

export interface BankosLocations {
  brandLocations?: Record<string, string[]>;
  locations: Record<string, { location: { coordinates: [number, number] } }>;
  bankBrands?: Record<string, Record<string, unknown>>;
}

function bankosSpotsOf(brand: KinguiBrand, bankos: BankosLocations): Spot[] {
  if (!brand.bankosBrandId) return [];
  return (bankos.brandLocations?.[brand.bankosBrandId] ?? [])
    .map((id) => bankos.locations[id]?.location?.coordinates)
    .filter((c): c is [number, number] => Array.isArray(c) && c.length === 2 && c.every(Number.isFinite))
    .map(([lng, lat]) => ({ lat, lng, address: null }));
}

/** Todos los emisores que ofrecen algo en la marca: los de Tengui y los pares de Bankos. */
export function issuersOf(brand: KinguiBrand, bankos: BankosLocations): Set<string> {
  const out = new Set(brand.offers.map((offer) => siteBankId(offer.bankId)));
  if (brand.bankosBrandId) {
    for (const [bankId, brands] of Object.entries(bankos.bankBrands ?? {})) {
      if (brands?.[brand.bankosBrandId]) out.add(siteBankId(bankId));
    }
  }
  return out;
}

export function emptyVerificationStats(): OfficialVerificationStats {
  return {
    listingsRead: 0,
    listingsUnreadable: 0,
    listingsByBank: {},
    brandsChecked: 0,
    pointsMatched: 0,
    pointsUnknown: 0,
    pointsDropped: 0,
    bankosHidden: 0,
    pointsScoped: 0,
    sitesAdded: 0,
    droppedSamples: [],
    scopedSamples: [],
    addedSamples: [],
  };
}

const SAMPLE_LIMIT = 40;
const sample = (list: string[], line: string) => {
  if (list.length < SAMPLE_LIMIT) list.push(line);
};

/**
 * Los locales que un emisor publica con su punto exacto y que no tiene ninguna fuente: se agregan a
 * la marca. Uno a ≤ 300 m de un local que ya está (de Tengui, de Bankos o recién agregado) es ese
 * mismo local, y uno cuya dirección coincide con la de un local de Tengui también.
 */
function officialSitesToAdd(
  byBank: Map<string, OfficialListing[]>,
  spots: readonly Spot[],
  evidence: OfficialEvidence,
): KinguiPoint[] {
  const added: KinguiPoint[] = [];
  const taken: LatLng[] = spots.map((s) => ({ lat: s.lat, lng: s.lng }));
  for (const [bankId, listings] of byBank) {
    for (const listing of listings) {
      if (listing.chainWide) continue;
      for (const site of listing.sites) {
        const pin = pinOf(site, evidence.links);
        if (!pin || !pinIsFirm(site, pin, evidence)) continue;
        if (taken.some((t) => metersBetween(t, pin) <= SAME_STORE_METERS)) continue;
        if (spots.some((s) => addressMatches(site.text, s.address))) continue;
        const department = site.department ?? departmentOfPlace(site.text);
        const named = department && normalize(site.text).includes(normalize(department));
        added.push({
          address: department && !named ? `${site.text}, ${department}` : site.text,
          latitude: pin.lat,
          longitude: pin.lng,
          rating: null,
          reviewCount: null,
          mapsUrl: null,
          hours: null,
          official: { bankId, url: listing.url },
        });
        taken.push(pin);
      }
    }
  }
  return added;
}

/**
 * Aplica la verificación a las marcas ya cruzadas con Bankos. Devuelve marcas NUEVAS (no muta):
 * con `officialListings` (lo que dice cada página, para mostrarlo), los locales agregados desde las
 * páginas, sin los locales que todos sus emisores contradicen (`droppedPoints`, para auditar) y con
 * `officialExclusions` para el app.
 */
export function applyOfficialVerification(
  brands: readonly KinguiBrand[],
  bankos: BankosLocations,
  evidence: OfficialEvidence,
): { brands: KinguiBrand[]; stats: OfficialVerificationStats } {
  const stats = emptyVerificationStats();
  for (const listing of evidence.listings.values()) {
    if (!listing) {
      stats.listingsUnreadable++;
      continue;
    }
    stats.listingsRead++;
    const bankId = siteBankId(listing.bankId);
    stats.listingsByBank[bankId] = (stats.listingsByBank[bankId] ?? 0) + 1;
  }

  const out = brands.map((brand) => {
    const byBank = listingsByBank(brand, evidence);
    if (!byBank.size) return brand;
    const listings = [...byBank.values()].flat();
    const withListings: KinguiBrand = { ...brand, officialListings: listings };
    // Emisores con algo que decir: una página de «toda la cadena» o vacía no restringe nada.
    const judging = [...byBank].filter(([, list]) =>
      list.every((l) => !l.chainWide) && list.some((l) => l.sites.length || l.departments.length),
    );
    if (!judging.length) return withListings;
    stats.brandsChecked++;

    const issuers = issuersOf(brand, bankos);
    const bankosSpots = bankosSpotsOf(brand, bankos);
    const tenguiSpots: Spot[] = brand.points.map((p) => ({ lat: p.latitude, lng: p.longitude, address: p.address }));
    const added = officialSitesToAdd(new Map(judging), [...tenguiSpots, ...bankosSpots], evidence);
    for (const point of added) {
      stats.sitesAdded++;
      sample(stats.addedSamples, `${brand.name}: ${point.address} (${point.official!.bankId})`);
    }

    const exclusions = new Map<string, Array<[number, number]>>();
    /** Los emisores que ponen el local en otro lado, con sus motivos. */
    const judge = (spot: Spot) => {
      const against: Array<{ bankId: string; why: string }> = [];
      let matched = false;
      for (const [bankId, list] of judging) {
        const verdict = judgeIssuer(list, spot, evidence);
        if (verdict.kind === "elsewhere") against.push({ bankId, why: verdict.why });
        if (verdict.kind === "match") matched = true;
      }
      const everyone = against.length > 0 && [...issuers].every((bank) => against.some((a) => a.bankId === bank));
      return { against, matched, everyone };
    };
    const exclude = (spot: Spot, against: Array<{ bankId: string }>) => {
      for (const { bankId } of against) {
        const list = exclusions.get(bankId) ?? [];
        list.push([spot.lng, spot.lat]);
        exclusions.set(bankId, list);
      }
    };
    const reasons = (against: Array<{ bankId: string; why: string }>) =>
      against.map((a) => `${a.bankId}: ${a.why}`).join("; ");

    const kept: KinguiPoint[] = [];
    const dropped: DroppedPoint[] = [];
    for (const point of [...brand.points, ...added]) {
      const spot = { lat: point.latitude, lng: point.longitude, address: point.address };
      const { against, matched, everyone } = judge(spot);
      if (everyone) {
        stats.pointsDropped++;
        const reason = reasons(against);
        sample(stats.droppedSamples, `${brand.name}: ${point.address ?? "sin dirección"} (${reason})`);
        dropped.push({ address: point.address, latitude: point.latitude, longitude: point.longitude, reason });
        continue;
      }
      kept.push(point);
      if (against.length) {
        stats.pointsScoped++;
        sample(stats.scopedSamples, `${brand.name}: ${point.address ?? "sin dirección"} — sin ${reasons(against)}`);
        exclude(spot, against);
      } else if (matched) stats.pointsMatched++;
      else stats.pointsUnknown++;
    }
    for (const spot of bankosSpots) {
      const { against, everyone } = judge(spot);
      if (!against.length) continue;
      exclude(spot, against);
      if (everyone) {
        stats.bankosHidden++;
        sample(stats.scopedSamples, `${brand.name}: local de Bankos ${spot.lat.toFixed(5)},${spot.lng.toFixed(5)} oculto (${reasons(against)})`);
      } else {
        stats.pointsScoped++;
        sample(stats.scopedSamples, `${brand.name}: local de Bankos ${spot.lat.toFixed(5)},${spot.lng.toFixed(5)} — sin ${reasons(against)}`);
      }
    }

    const result: KinguiBrand = { ...withListings, points: kept };
    if (dropped.length) result.droppedPoints = dropped;
    if (exclusions.size) {
      result.officialExclusions = [...exclusions].map(([bankId, points]) => ({ bankId, points }));
    }
    return result;
  });
  return { brands: out, stats };
}

/**
 * Los lugares que vale la pena geocodificar, cada uno con el departamento con que se pregunta:
 *
 * - la dirección de un local publicado sin punto propio ni lugar conocido, por cada local de la
 *   marca que ni su dirección escrita ni el punto del emisor (a ≤ 1,5 km) ya deciden;
 * - la dirección de un local con enlace de Maps, para corroborar ese enlace (`pinIsFirm`), si el
 *   enlace no cae a ≤ 300 m de todos los locales de la marca (contradice a alguno o es uno nuevo).
 */
export function placesToGeocode(
  brands: readonly KinguiBrand[],
  evidence: Pick<OfficialEvidence, "listings" | "links">,
  bankos: BankosLocations = { locations: {} },
): Array<{ place: string; department: string | null }> {
  const out = new Map<string, { place: string; department: string | null }>();
  const want = (site: OfficialSite, spot: Spot) => {
    const department = geocodeDepartmentFor(site, spot);
    out.set(geocodeKey(site.text, department), { place: site.text, department });
  };
  for (const brand of brands) {
    const byBank = listingsByBank(brand, evidence);
    const spots: Spot[] = [
      ...brand.points.map((p) => ({ lat: p.latitude, lng: p.longitude, address: p.address })),
      ...bankosSpotsOf(brand, bankos),
    ];
    for (const list of byBank.values()) {
      if (list.some((l) => l.chainWide)) continue;
      const sites = list.flatMap((l) => l.sites);
      for (const site of sites) {
        if (site.point || landmarkOf(site.text)) continue;
        const pin = site.mapsLink ? (evidence.links?.get(site.mapsLink) ?? null) : null;
        if (pin && !spots.every((spot) => metersBetween(spot, pin) <= SAME_STORE_METERS)) {
          want(site, { ...pin, address: null });
        }
        for (const spot of spots) {
          if (sites.some((other) => addressMatches(other.text, spot.address))) continue;
          if (pin && metersBetween(spot, pin) <= PIN_ELSEWHERE_METERS) continue;
          want(site, spot);
        }
      }
    }
  }
  return [...out.values()];
}
