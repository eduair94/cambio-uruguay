import type { LandArea, LandKind } from "./types";
import { plain, readNumber } from "./text";

export const HECTARE = 10_000;
/** Two figures are the same surface when they differ by less than this: adverts round. */
const SAME = 0.04;
const same = (a: number, b: number) => Math.abs(a - b) <= Math.max(a, b) * SAME;

export interface StatedArea {
  m2: number;
  unit: "m2" | "ha";
  index: number;
}

const M2 = /(\d[\d.,]*)\s*(?:m2|mts?\.?\s*2|mtrs?\.?\s*2|metros2|m\s?t?s?\.?\s*(?:cuadrados|cuad\b)|metros?\s*(?:cuadrados?|cuad\b))/g;
const HA = /(\d[\d.,]*)\s*(?:hectareas?|hect\b\.?|has\b\.?|ha\b\.?|hs\b\.?)/g;
/** What the surface belongs to, read in the words just before it. */
const NOT_THE_LAND = /\b(?:edificad[oa]s?|construid[oa]s?|construccion|construir|casa|cabana|galpon(?:es)?|vivienda|monoambiente|apartamento|deposito|barbacoa|terraza|local|oficinas?|piscina|tinglado|techad[oa]s?|cubiert[oa]s?|edificacion|mejoras|loft|cochera|garaje)\b[^.\n;]{0,28}$/;
const BUILT_AFTER = /^\s*(?:de\s+)?(?:edificad[oa]s?|construid[oa]s?|cubiert[oa]s?|techad[oa]s?|construccion|edificacion|edificables?|construibles?|de (?:casa|galpon|vivienda|construccion|areas? comun(?:es)?|amenities))/;
const WHOLE_DEVELOPMENT = /\b(?:barrio|emprendimiento|desarrollo|proyecto|predio total|complejo|country|parque|lagos?|laguna|areas? (?:verdes|comun(?:es)?)|espacios? (?:verdes|comun(?:es)?)|amenities)\b[^.\n;]{0,45}$/;

/** Every surface the advert writes that can be the land's own, in the order it writes them. */
export function statedAreas(text: string): StatedArea[] {
  const own = plain(text);
  const found: StatedArea[] = [];
  const collect = (pattern: RegExp, unit: StatedArea["unit"]) => {
    for (const match of own.matchAll(pattern)) {
      const value = readNumber(match[1]!);
      if (value === null || value <= 0) continue;
      const index = match.index ?? 0;
      const before = own.slice(Math.max(0, index - 70), index);
      if (NOT_THE_LAND.test(before) || BUILT_AFTER.test(own.slice(index + match[0].length)) || WHOLE_DEVELOPMENT.test(before)) continue;
      found.push({ m2: unit === "ha" ? value * HECTARE : value, unit, index });
      // "1,714 ha" is 1.7 hectares in one advert and 1,714 in the next: keep both, the price decides.
      if (unit === "ha" && /^[1-9]\d{0,2}[.,]\d{3}$/.test(match[1]!)) found.push({ m2: value * HECTARE / 1_000, unit, index });
    }
  };
  collect(M2, "m2");
  collect(HA, "ha");
  return found.sort((a, b) => a.index - b.index);
}

export interface AreaInput {
  kind: LandKind;
  /** The portal's own surface field. Its unit is what this reader has to establish. */
  declared: number | null;
  title: string;
  description: string;
  /** Asking price in dollars, used only to rule out an impossible unit. */
  priceUsd: number | null;
}

/** US$ per hectare that some rural land in Uruguay is really offered at. */
const RURAL_USD_HA = { min: 900, max: 600_000 };
/** US$ per m² that some lot in Uruguay is really offered at. */
const LOT_USD_M2 = { min: 1, max: 12_000 };

/**
 * The land's surface, and how sure we are of it.
 *
 * Measured on InfoCasas, 2026-12-26 (10,567 adverts). Lots carry m² in the portal's field, except a
 * few hundred with hectares, a "4.488" cut at the point or a placeholder ("1"). Rural land carries
 * hectares, except the adverts where someone typed m² into the same field (61761, 570000). The
 * field never says which: the advert's own text does, and when nothing settles it there is no
 * surface instead of a guess, because a wrong unit is a price per m² wrong by ten thousand.
 */
export function landArea(input: AreaInput): LandArea | null {
  const { declared, priceUsd } = input;
  const inTitle = statedAreas(input.title);
  const stated = [...inTitle, ...statedAreas(input.description)];
  const rural = input.kind !== "terreno";
  const fits = (m2: number) => {
    if (m2 < 50 || m2 > 300_000_000) return false;
    if (priceUsd === null) return true;
    const perM2 = priceUsd / m2;
    return rural
      ? perM2 * HECTARE >= RURAL_USD_HA.min && perM2 <= LOT_USD_M2.max / 10
      : perM2 >= LOT_USD_M2.min / 10 && perM2 <= LOT_USD_M2.max;
  };
  if (declared !== null && declared > 0) {
    // The three ways the field has been seen to hold a surface: m², hectares, thousands cut at the point.
    const readings = [declared, declared * HECTARE, ...(declared < 100 && !Number.isInteger(declared) ? [declared * 1_000] : [])];
    const confirmed = readings.filter(m2 => fits(m2) && stated.some(area => same(area.m2, m2)));
    if (confirmed.length) return { m2: Math.round(confirmed[0]!), check: "confirmed" };
    // The hectares field keeps whole numbers: 5 in the field, "5,9107 hectáreas" in the text.
    const cut = rural && Number.isInteger(declared)
      ? stated.filter(area => fits(area.m2) && [Math.floor, Math.round].some(whole => whole(area.m2 / HECTARE) === declared)) : [];
    if (cut.length) return { m2: Math.round(cut[0]!.m2), check: "confirmed" };
  }
  // The title speaks about the land itself. Two different surfaces in it ("lotes de 400 y 500 m2") do not.
  const own = inTitle.filter(area => fits(area.m2));
  if (own.length && own.every(area => same(area.m2, own[0]!.m2))) {
    return { m2: Math.round(own[0]!.m2), check: declared && declared >= 100 && !rural ? "conflict" : "text" };
  }
  if (declared === null || declared <= 0) {
    const usable = stated.filter(area => fits(area.m2));
    return usable.length && usable.every(area => same(area.m2, usable[0]!.m2)) ? { m2: Math.round(usable[0]!.m2), check: "text" } : null;
  }
  if (!rural) {
    if (declared < 100 || !fits(declared)) return null;
    // Next to a lot, a surface in hectares is the whole neighbourhood's, not another figure for the lot.
    const contradicts = stated.some(area => !(area.unit === "ha" && declared < 2 * HECTARE && area.m2 > declared * 5));
    return { m2: Math.round(declared), check: contradicts ? "conflict" : "declared" };
  }
  // A rural field that the text contradicts can be wrong in its unit too: no surface is better.
  if (stated.some(area => fits(area.m2))) return null;
  const readings = [declared * HECTARE, declared].filter((m2, index) => fits(m2) &&
    (index === 0 ? declared <= 2_000 : declared >= 2_000) &&
    (priceUsd === null || priceUsd / m2 * HECTARE <= RURAL_USD_HA.max));
  return readings.length === 1 ? { m2: Math.round(readings[0]!), check: "declared" } : null;
}
