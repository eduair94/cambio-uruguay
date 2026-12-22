// What a solar advert SAYS about the equipment, read from its own text: watts of a panel, kW of an
// inverter, kWh of a battery, whether it is for the grid or not. Precision over recall, the rule every
// directory here follows: a number is read only next to its own unit, never guessed from a price, and a
// value outside what the thing can be is dropped rather than corrected.
//
// The same regexes decide the band VARIANT in registry.ts, so the size a card prints and the band the
// listing was priced in can never disagree.
import { norm } from "../equipar/classify";

/** `ongrid` = tied to UTE's grid; `offgrid` = isolated, needs batteries; `hibrido` = can do both. */
export type SolarSystemType = "ongrid" | "hibrido" | "offgrid";
export type SolarChemistry = "litio" | "plomo";

export interface SolarFicha {
  system: SolarSystemType | null;
  /** One panel's peak power. Only on panels. */
  watts: number | null;
  /** Nominal power of the inverter (inverters, kits and installed systems). */
  kw: number | null;
  /** Battery energy: declared in kWh, or volts x amp-hours. */
  kwh: number | null;
  /** Battery bank voltage, only on batteries. */
  volts: number | null;
  chemistry: SolarChemistry | null;
  /** Energy per month the SELLER estimates for a kit. Never ours. */
  kwhMonth: number | null;
}

/** `norm` plus thousands separators dropped: "10.000 W" is 10000 W, "10.24 kWh" stays 10.24. */
const flat = (text: string): string => norm(text).replace(/\b(\d{1,2})[.,](\d{3})(?=\D|$)/g, "$1$2");

const num = (raw: string): number => Number(raw.replace(",", "."));
const inRange = (value: number, min: number, max: number, digits = 1): number | null => {
  if (!Number.isFinite(value) || value < min || value > max) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

/**
 * Growatt names its grid-tied string inverters MIN/MIC/MID/MAC/MAX … TL ("MIN 6000TL-X", "MID 20KTL3"),
 * and its isolated line SPF: the series says the type when the title does not.
 */
const GRID_SERIES = /\b(?:min|mic|mid|mac|max) ?\d+(?:[.,]\d+)?k? ?k?tl/;
const ONGRID = /\bon ?-? ?grid\b|\bgrid ?-? ?tie[d]?\b|\binterconexion\b|\bconectad[oa] a (?:la )?red\b/;
const OFFGRID = /\boff ?-? ?grid\b|\baislad[oa]\b|\bautonom[oa]\b|\binversor(?:\/| )?cargador\b|\bspf ?\d{4}\b/;
const HIBRIDO = /\bhibrid[oa]s?\b|\bhybrid\b/;

export function solarSystemOf(text: string): SolarSystemType | null {
  const t = flat(text);
  // «Híbrido» first: hybrid inverters are often titled "híbrido off grid" or "híbrido on grid".
  if (HIBRIDO.test(t)) return "hibrido";
  if (OFFGRID.test(t)) return "offgrid";
  if (ONGRID.test(t) || GRID_SERIES.test(t)) return "ongrid";
  return null;
}

/** 100 to 800 W: under it is a 12 V charger panel, over it no residential panel exists. */
export const PANEL_WATTS = { min: 100, max: 800 } as const;

export function panelWattsOf(text: string): number | null {
  const hit = /\b(\d{2,3})(?:[.,]0)? ?(?:w|wp|watt|watts)\b/.exec(flat(text)) ?? /\b(\d{3}) ?w[a-z]/.exec(flat(text));
  return hit ? inRange(num(hit[1]!), PANEL_WATTS.min, PANEL_WATTS.max, 0) : null;
}

/**
 * kW of the inverter. "390kw mensuales" is energy per month written wrong, "420w/d" energy per day and
 * "465 KWh" energy: none of them is the power of anything.
 */
export function powerKwOf(text: string): number | null {
  const t = flat(text);
  const kw = /(?<![\d.,])(\d{1,3}(?:[.,]\d{1,2})?) ?(?:kw|kva)\b(?! ?(?:h\b|hora|mens|al mes|mes\b|por mes))/.exec(t);
  // "BCT-HGL.6.6KW": the model glues a dot to the number, so the strict lookbehind misses it.
  const glued = kw ?? /[a-z][.-](\d{1,2}(?:[.,]\d{1,2})?) ?kw\b/.exec(t);
  if (glued) return inRange(num(glued[1]!), 0.3, 250);
  const w = /(?<![\d.,])(\d{3,5}) ?(?:w|va|watt|watts)\b(?! ?(?:\/ ?)?(?:d|dia|h)\b)/.exec(t);
  if (w) return inRange(num(w[1]!) / 1000, 0.3, 250);
  const series = /\b\d{4,6}(?= ?tl)/.exec(t);
  if (series) return inRange(num(series[0]) / 1000, 0.3, 250);
  const kseries = /\b(\d{1,3}(?:[.,]\d)?) ?k ?tl/.exec(t);
  return kseries ? inRange(num(kseries[1]!), 0.3, 250) : null;
}

export function batteryVoltsOf(text: string): number | null {
  const hit = /\b(12|24|48|12[.,][68]|25[.,]6|51[.,]2) ?v(?:olt|olts|dc)?\b/.exec(flat(text));
  if (!hit) return null;
  const volts = num(hit[1]!);
  return volts < 20 ? 12 : volts < 30 ? 24 : 48;
}

const PER_MONTH = "(?: ?(?:al|por|x|\\/) ?mes\\b| ?mes\\b| ?mens)";

export function energyKwhOf(text: string): number | null {
  const t = flat(text);
  const kwh = new RegExp(`(?<![\\d.,])(\\d{1,3}(?:[.,]\\d{1,2})?) ?kw ?\\/? ?h\\b(?!${PER_MONTH})`).exec(t);
  if (kwh) return inRange(num(kwh[1]!), 0.3, 200);
  const wh = /(?<![\d.,])(\d{3,5}) ?w ?\/? ?h\b/.exec(t);
  if (wh) return inRange(num(wh[1]!) / 1000, 0.3, 200);
  const ah = /(?<![\d.,])(\d{2,4}) ?a(?:h|mp|mpers)?\b/.exec(t);
  const volts = /(?<![\d.,])(12|24|48|12[.,][68]|25[.,]6|51[.,]2) ?v/.exec(t);
  return ah && volts ? inRange((num(ah[1]!) * num(volts[1]!)) / 1000, 0.1, 200) : null;
}

export function monthlyKwhOf(text: string): number | null {
  const hit = new RegExp(`(?<![\\d.,])(\\d{2,5}) ?kw ?\\/? ?h?${PER_MONTH}`).exec(flat(text));
  return hit ? inRange(num(hit[1]!), 30, 20_000, 0) : null;
}

export const LITIO = /\b(litio|lithium|lifepo ?4?|li ?-? ?ion|ion(?:es)? de litio)\b/;
export const PLOMO = /\b(agm|gel|plomo|vrla|ciclo profundo|deep cycle|deep cicle|estacionari[ao]s?)\b/;

export function chemistryOf(text: string): SolarChemistry | null {
  const t = flat(text);
  if (LITIO.test(t)) return "litio";
  return PLOMO.test(t) ? "plomo" : null;
}

/** Brands of solar equipment sold here, read from the title: MercadoLibre's search results carry none. */
const BRANDS: ReadonlyArray<readonly [string, RegExp]> = [
  ["Growatt", /\bgrowatt\b/],
  ["Blue Carbon", /\bblue ?carbon\b|\bb carbon\b|\bbct\b/],
  ["Victron Energy", /\bvictron\b/],
  ["Fronius", /\bfronius\b/],
  ["Huawei", /\bhuawei\b/],
  ["Deye", /\bdeye\b/],
  ["Must", /\bmust\b/],
  ["Epever", /\bepever\b/],
  ["Unitech", /\bunitec?h?\b/],
  ["Gospower", /\bgospower\b/],
  ["ABB", /\babb\b/],
  ["Trisol", /\btri?s?ri?ol\b/],
  ["Kin Verde", /\bkin verde\b/],
  ["Sonne", /\bsonne\b/],
  ["Kaise", /\bkaise\b/],
  ["Pytes", /\bpytes\b/],
  ["Pylontech", /\bpylontech\b/],
  ["Dyness", /\bdyness\b/],
  ["Rosen", /\brosen(?:pv)?\b/],
  ["Trina Solar", /\btrina\b/],
  ["JA Solar", /\bja solar\b/],
  ["Jinko", /\bjinko\b/],
  ["Longi", /\blongi\b/],
  ["Canadian Solar", /\bcanadian\b/],
  ["Restar", /\brestar(?:solar)?\b/],
  ["Resun", /\bresun\b/],
  ["Amerisolar", /\bamerisolar\b/],
  ["Green Sun", /\bgreen ?sun\b/],
  ["Energygreen", /\benergy ?green\b/],
  ["Renogy", /\brenogy\b/],
];

const PLACEHOLDER_BRAND = /^(generic[oa]?|sin marca|otras?|otros|n a|n\/a|no aplica|abi tecnologia)$/;

/** The brand to publish: the one in the title, else the source's own field when it is a real one. */
export function solarBrand(sourceBrand: string, title: string): string {
  const t = norm(title);
  const fromTitle = BRANDS.find(([, pattern]) => pattern.test(t));
  if (fromTitle) return fromTitle[0];
  const own = sourceBrand.trim();
  return own && !PLACEHOLDER_BRAND.test(norm(own)) ? own : "";
}
