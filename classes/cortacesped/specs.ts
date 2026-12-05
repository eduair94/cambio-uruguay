// What a lawn-mower advert SAYS about the machine, read from its own text: motor, power, cutting
// width, collector, self-propelled… Precision over recall, the rule every directory here follows:
// a number is read only next to its own unit ("46 cm", "17 hp", "1600 w", "40 v"), never guessed
// from a model code, and a value outside what the machine can be is dropped rather than corrected.
//
// The same regexes decide the band VARIANT in registry.ts (so the motor the card prints and the band
// the listing was priced in can never disagree) and the filters of /cortadoras-de-cesped-uruguay.
import { norm } from "../equipar/classify";
import { brandFromTitle, engineBrandFromText } from "./brands";

export type CortacespedMotor = "nafta" | "electrica" | "bateria" | "manual";

export interface CortacespedFicha {
  motor: CortacespedMotor | null;
  /** Horsepower, from "17 hp", "20 CV" or "3 kW" (×1.341). */
  hp: number | null;
  /** Engine displacement, "173 cc". */
  cc: number | null;
  /** Electric motor, "1600 W". */
  watts: number | null;
  /** Battery voltage, "40 V". */
  volts: number | null;
  /** Cutting width in cm, from "46 cm", "460 mm" or "18 pulgadas" / 18". */
  cutCm: number | null;
  collector: boolean;
  selfPropelled: boolean;
  mulching: boolean;
  electricStart: boolean;
  zeroTurn: boolean;
  /** Who built the engine (Briggs & Stratton, Honda, Kawasaki, Loncin…), when the advert says it. */
  engineBrand: string | null;
}

/** Strong combustion signals: a fuel, an engine maker, a displacement or a stroke count. */
export const NAFTA_STRONG =
  /\b(nafta|naftera|gasolina|combustion|combustible|explosion|a explosion|4 tiempos|cuatro tiempos|2 tiempos|dos tiempos|\d{2,4} ?cc|briggs|stratton|motor b s|loncin|kohler|kawasaki|honda gc\w*|honda gx\w*|motor honda|ohv)\b/;
/** Horsepower with no electric word anywhere: some electric mowers also declare "1,6 hp". */
export const NAFTA_BY_HP = /^(?!.*\b(electric[oa]s?|bateria|baterias|inalambric[oa]s?)\b).*\b\d+(?:[.,]\d+)? ?(?:hp|cv)\b/;
export const BATERIA = /\b(bateria|baterias|a bateria|inalambric[oa]s?|cordless|litio|ion de litio|brushless|bat y car|c bat|\d{2} ?v(?:olt(?:s|ios)?)?\b)/;
export const ELECTRICA = /\b(electric[oa]s?|\d{3,4} ?w(?:atts?)?\b|220 ?v|con cable)/;
/**
 * What implies a petrol engine when the advert names no fuel: a self-propelled push mower, a Honda
 * lawn mower (Honda sells no corded or battery mower here) and Husqvarna's LC petrol line. Weaker
 * than a battery or electric word, so it only counts when none is written ("autopropulsada a batería"
 * is a battery mower). Measured on the first dry-run (4/12/2026): most of the "motor sin declarar"
 * rows were "Husqvarna Lc151s autopropulsada" and "Honda Hrn536".
 */
export const NAFTA_IMPLIED =
  /^(?!.*\b(?:bateria|baterias|inalambric[oa]s?|cordless|litio|brushless|electric[oa]s?|\d{3,4} ?w)\b).*\b(autopropulsad[ao]s?|propulsad[ao]s?|traccion|honda|hr[gnx] ?\d{3}\w*|lc ?[13]\d{2}\w*)\b/;
export const MANUAL = /\b(manual|helicoidal|sin motor|de empuje manual|carrete manual)\b/;
export const ZERO_TURN = /\b(zero ?turn|giro (?:cero|zero)|radio (?:cero|zero)|zt ?\d{2,3})\b/;

/** `norm` plus thousands separators dropped: "1.600 W" is 1600 W, not 600 W. */
const flat = (text: string): string => norm(text).replace(/\b(\d{1,2})[.,](\d{3})\b/g, "$1$2");

/** The motor, in the order the variants are tested: a strong combustion word beats a battery word
 * ("a nafta con arranque eléctrico a batería" is a nafta mower). */
export function motorOf(text: string): CortacespedMotor | null {
  const t = flat(text);
  if (NAFTA_STRONG.test(t)) return "nafta";
  if (BATERIA.test(t)) return "bateria";
  if (ELECTRICA.test(t)) return "electrica";
  if (NAFTA_BY_HP.test(t) || NAFTA_IMPLIED.test(t)) return "nafta";
  if (MANUAL.test(t)) return "manual";
  return null;
}

const num = (raw: string): number => Number(raw.replace(",", "."));
const inRange = (value: number, min: number, max: number): number | null =>
  Number.isFinite(value) && value >= min && value <= max ? Math.round(value * 10) / 10 : null;

function hpOf(t: string): number | null {
  const hp = /\b(\d{1,2}(?:[.,]\d{1,2})?) ?(?:hp|cv)\b/.exec(t);
  if (hp) return inRange(num(hp[1]!), 0.5, 60);
  const kw = /\b(\d{1,2}(?:[.,]\d{1,2})?) ?kw\b/.exec(t);
  if (kw) return inRange(num(kw[1]!) * 1.341, 0.5, 60);
  return null;
}

function cutCmOf(t: string): number | null {
  // "corte de 46 cm", "46cm", "ancho 108 cm". A bare "cm" next to a capacity ("60 l") or a height
  // ("altura de corte 25-75 mm") is not a width: heights are mm ranges and are skipped below.
  const cm = /\b(\d{2,3}) ?cm\b/.exec(t);
  if (cm) return inRange(num(cm[1]!), 25, 160);
  const mm = /\b(\d{3,4}) ?mm\b/.exec(t);
  if (mm) return inRange(num(mm[1]!) / 10, 25, 160);
  // 18" / 18 pulgadas / 18 pulg / 42'' — mowers are sold by deck inches in the US catalogue.
  const inches = /\b(\d{2})(?: ?(?:pulgadas|pulg|in)\b| ?(?:"|''))/.exec(t);
  if (inches) return inRange(Math.round(num(inches[1]!) * 2.54), 25, 160);
  return null;
}

export function parseCortacespedFicha(title: string, description = ""): CortacespedFicha {
  const t = flat(title);
  const all = flat(`${title} ${description}`);
  // The title decides the motor; the description only fills a gap (a store's highlights, never a
  // Marketplace story where "cambio por una a nafta" would flip it).
  const motor = motorOf(t) ?? motorOf(all);
  const cc = /\b(\d{2,4}) ?cc\b/.exec(t) ?? /\b(\d{2,4}) ?cc\b/.exec(all);
  const watts = /\b(\d{3,4}) ?w(?:atts?)?\b/.exec(t);
  const volts = /\b(\d{2}) ?v(?:olt(?:s|ios)?)?\b/.exec(t);
  return {
    motor,
    hp: hpOf(t) ?? hpOf(all),
    cc: cc ? inRange(num(cc[1]!), 30, 1000) : null,
    watts: motor === "electrica" && watts ? inRange(num(watts[1]!), 300, 3000) : null,
    volts: motor === "bateria" && volts ? inRange(num(volts[1]!), 12, 120) : null,
    cutCm: cutCmOf(t) ?? cutCmOf(all),
    collector: /\b(recolector|recolectora|colector|recogedor|bolsa|canasto|cesto)\b/.test(all),
    selfPropelled: /\b(autopropulsad[oa]s?|auto propulsad[oa]s?|autotraccion|con traccion|traccion trasera|traccion delantera|self propelled)\b/.test(all),
    mulching: /\b(mulching|mulch|trituradora|triturador|tritura)\b/.test(all),
    electricStart: /\b(arranque electrico|encendido electrico|arranque a bateria|arranque por llave|arranque con llave)\b/.test(all),
    zeroTurn: ZERO_TURN.test(all),
    engineBrand: engineBrandFromText(all),
  };
}

/** The brand to publish: the source's own field when it is a real brand, else one read from the title. */
export function cortacespedBrand(sourceBrand: string, title: string): string {
  const fromTitle = brandFromTitle(title);
  const own = sourceBrand.trim();
  if (fromTitle) return fromTitle;
  if (own && !/^(generic[oa]|generica|sin marca|otra|otros|n\/a)$/i.test(norm(own))) return own;
  return "";
}
