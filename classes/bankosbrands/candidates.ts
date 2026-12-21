// Qué marcas preguntar en esta corrida. La lista sale del snapshot que ya escribe
// `currency-bankos` (APP DB `bankossnapshots`, key "latest"): ninguna llamada extra a Bankos.
// Desde el 19/12/2026 se suman, detrás, las marcas que sólo publica Tengui (`kinguisnapshots`,
// job `currency-kingui`): el buscador ya las muestra y tampoco se sabía qué eran.
import type { MarkersAndBrandsData } from "../bankos/client";
import { BRAND_TEXT_VERSION } from "./accept";
import { isLocationDetail, splitSentences } from "./text";
import type { BrandCandidate, BrandInfoStatus } from "./types";

const DAY = 86_400_000;
/** Un resumen bueno se relee cada 180 días: un comercio cambia de rubro poco y despacio. */
export const OK_TTL_DAYS = 180;
/** "No lo encontré" se vuelve a preguntar a los 90: un comercio nuevo tarda en aparecer en la web. */
export const NOT_FOUND_TTL_DAYS = 90;
/** Una respuesta rota (JSON ilegible) se reintenta a los 14. */
export const ERROR_TTL_DAYS = 14;

/** Capital de cada departamento: el local va al departamento de la capital más cercana (aprox.). */
const CAPITALS: Array<[string, number, number]> = [
  ["Montevideo", -34.9058, -56.1913],
  ["Canelones", -34.5228, -56.2778],
  ["Maldonado", -34.9, -54.95],
  ["Rocha", -34.4833, -54.3333],
  ["Treinta y Tres", -33.2333, -54.3833],
  ["Cerro Largo", -32.3667, -54.1833],
  ["Rivera", -30.9053, -55.5508],
  ["Artigas", -30.4, -56.4667],
  ["Salto", -31.3833, -57.9667],
  ["Paysandú", -32.3214, -58.0756],
  ["Río Negro", -33.1167, -58.3],
  ["Soriano", -33.2524, -58.0305],
  ["Colonia", -34.4626, -57.8398],
  ["San José", -34.3375, -56.7136],
  ["Flores", -33.5167, -56.9],
  ["Florida", -34.0956, -56.2142],
  ["Durazno", -33.3806, -56.5236],
  ["Lavalleja", -34.3667, -55.2333],
  ["Tacuarembó", -31.7333, -55.9833],
];

/** El departamento aproximado de un punto, o null si cae lejos de todas las capitales (> 120 km). */
export function nearestDepartment(lat: number, lng: number): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  let best: string | null = null;
  let bestKm = Infinity;
  for (const [name, clat, clng] of CAPITALS) {
    const dy = (lat - clat) * 111;
    const dx = (lng - clng) * 111 * Math.cos((lat * Math.PI) / 180);
    const km = Math.hypot(dx, dy);
    if (km < bestKm) {
      bestKm = km;
      best = name;
    }
  }
  return bestKm <= 120 ? best : null;
}

/** Todas las marcas del snapshot, de más locales a menos (las más visibles primero). */
export function candidatesFromSnapshot(data: Partial<MarkersAndBrandsData> | null | undefined): BrandCandidate[] {
  const brands = data?.brands ?? {};
  const out: BrandCandidate[] = [];
  for (const [brandId, brand] of Object.entries(brands)) {
    const name = String(brand?.name || "").trim();
    if (!name) continue;
    const locationIds = data?.brandLocations?.[brandId] ?? [];
    const byDept = new Map<string, number>();
    for (const id of locationIds) {
      const coords = data?.locations?.[id]?.location?.coordinates;
      if (!Array.isArray(coords) || coords.length !== 2) continue;
      const dept = nearestDepartment(Number(coords[1]), Number(coords[0]));
      if (dept) byDept.set(dept, (byDept.get(dept) ?? 0) + 1);
    }
    out.push({
      brandId,
      name,
      categories: (brand.categories ?? []).filter((c): c is string => typeof c === "string"),
      keywords: (brand.keywords ?? []).filter((k): k is string => typeof k === "string"),
      locations: locationIds.length,
      departments: [...byDept.entries()].sort((a, b) => b[1] - a[1]).map(([dept]) => dept),
      bankosInstagram: typeof brand.instagram === "string" && brand.instagram.trim() ? brand.instagram.trim() : null,
    });
  }
  return out.sort((a, b) => b.locations - a.locations || a.name.localeCompare(b.name, "es"));
}

/** Lo que este job lee de una marca del snapshot de Tengui (`kinguisnapshots`). */
export interface KinguiBrandInput {
  id?: string | null;
  name?: string | null;
  category?: string | null;
  subcategory?: string | null;
  subcategories?: Array<string | null> | null;
  instagram?: string | null;
  bankosBrandId?: string | null;
  points?: Array<{ latitude?: number | null; longitude?: number | null }> | null;
  offers?: Array<{ endsAt?: string | null }> | null;
}

/** Un snapshot de Tengui más viejo que esto no se usa: es la misma vara con que el app lo descarta. */
export const KINGUI_MAX_AGE_DAYS = 14;

/** ¿El snapshot de Tengui es lo bastante nuevo como para preguntar por sus marcas? */
export function kinguiSnapshotUsable(generatedAt: Date | string | null | undefined, now: Date): boolean {
  const at = generatedAt ? new Date(generatedAt).getTime() : NaN;
  return Number.isFinite(at) && now.getTime() - at <= KINGUI_MAX_AGE_DAYS * DAY;
}

/** El día de hoy en Uruguay (AAAA-MM-DD): las vigencias de las ofertas son fechas de acá. */
export function montevideoDay(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Montevideo" }).format(now);
}

const DAY_STAMP = /^\d{4}-\d{2}-\d{2}/;

/** ¿Le queda a la marca alguna oferta sin vencer? Sin fecha de fin, sigue vigente. */
function hasLiveOffer(brand: KinguiBrandInput, today: string): boolean {
  return (brand.offers ?? []).some((offer) => {
    const end = typeof offer?.endsAt === "string" && DAY_STAMP.test(offer.endsAt) ? offer.endsAt.slice(0, 10) : null;
    return !end || end >= today;
  });
}

/**
 * Las marcas que SÓLO publica Tengui, de más locales a menos. Una marca que el cruce ya ató a
 * Bankos (`bankosBrandId`) no entra: su ficha se pide y se guarda con el id de Bankos, una sola
 * vez. Tampoco entra un id que no sea `kingui-*`, uno que ya esté entre los de Bankos ni una
 * marca sin ofertas vigentes (el buscador no la muestra).
 */
export function candidatesFromKingui(
  brands: readonly KinguiBrandInput[] | null | undefined,
  bankosBrandIds: ReadonlySet<string>,
  today: string
): BrandCandidate[] {
  const out: BrandCandidate[] = [];
  const seen = new Set<string>();
  for (const brand of brands ?? []) {
    const brandId = String(brand?.id || "").trim();
    const name = String(brand?.name || "").trim();
    if (!brandId.startsWith("kingui-") || !name) continue;
    if (brand.bankosBrandId || bankosBrandIds.has(brandId) || seen.has(brandId)) continue;
    if (!hasLiveOffer(brand, today)) continue;
    seen.add(brandId);
    const byDept = new Map<string, number>();
    let located = 0;
    for (const point of brand.points ?? []) {
      const lat = Number(point?.latitude);
      const lng = Number(point?.longitude);
      if (point?.latitude == null || point?.longitude == null || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      located++;
      const dept = nearestDepartment(lat, lng);
      if (dept) byDept.set(dept, (byDept.get(dept) ?? 0) + 1);
    }
    const categories = [brand.category, brand.subcategory, ...(brand.subcategories ?? [])]
      .map((value) => (typeof value === "string" ? value.trim() : ""))
      .filter((value, index, all) => value && all.indexOf(value) === index);
    out.push({
      brandId,
      name,
      categories,
      keywords: [],
      locations: located,
      departments: [...byDept.entries()].sort((a, b) => b[1] - a[1]).map(([dept]) => dept),
      bankosInstagram: typeof brand.instagram === "string" && brand.instagram.trim() ? brand.instagram.trim() : null,
    });
  }
  return out.sort((a, b) => b.locations - a.locations || a.name.localeCompare(b.name, "es"));
}

export interface StoredState {
  brandId: string;
  name?: string;
  status: BrandInfoStatus;
  checkedAt: Date | string;
  description?: string | null;
  textVersion?: number;
}

/**
 * Un resumen bueno escrito con reglas viejas cuya descripción da calle, número u horario: se vuelve
 * a pedir sin esperar los 180 días. Sólo ésos (268 de 652 el 2026-12-20), no todos los viejos, y
 * una vez: la relectura guarda la versión nueva aunque el modelo vuelva a escribir una dirección
 * (que el filtro de `judgeReply` saca), así que nunca se pregunta dos veces por lo mismo.
 */
export function needsTextRewrite(state: StoredState): boolean {
  if (state.status !== "ok" || (state.textVersion ?? 1) >= BRAND_TEXT_VERSION) return false;
  return splitSentences(state.description ?? "").some((sentence) => isLocationDetail(sentence, state.name ?? ""));
}

/** ¿Toca preguntar por esta marca hoy? */
export function isDue(state: StoredState | undefined, now: Date): boolean {
  if (!state) return true;
  if (needsTextRewrite(state)) return true;
  const checked = new Date(state.checkedAt).getTime();
  if (!Number.isFinite(checked)) return true;
  const ttl = state.status === "ok" ? OK_TTL_DAYS : state.status === "not_found" ? NOT_FOUND_TTL_DAYS : ERROR_TTL_DAYS;
  return now.getTime() - checked >= ttl * DAY;
}

/** Las marcas a preguntar: primero las nunca vistas, después las vencidas; dentro, por locales. */
export function dueCandidates(candidates: BrandCandidate[], stored: StoredState[], now: Date, max: number): BrandCandidate[] {
  const byId = new Map(stored.map((state) => [state.brandId, state]));
  const fresh = candidates.filter((c) => !byId.has(c.brandId));
  const stale = candidates.filter((c) => byId.has(c.brandId) && isDue(byId.get(c.brandId), now));
  return [...fresh, ...stale].slice(0, Math.max(0, max));
}

/**
 * Las de Bankos van siempre primero, nuevas y vencidas; lo que sobra del presupuesto de la corrida
 * es para las marcas que sólo trae la segunda fuente. Así sumar ~1.300 marcas de golpe no atrasa
 * ni una relectura de las que ya tienen página.
 */
export function dueAcrossSources(
  primary: BrandCandidate[],
  secondary: BrandCandidate[],
  stored: StoredState[],
  now: Date,
  max: number
): BrandCandidate[] {
  const first = dueCandidates(primary, stored, now, max);
  return [...first, ...dueCandidates(secondary, stored, now, max - first.length)];
}
