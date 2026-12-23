// El cooler del procesador: qué cooler es una oferta, si un procesador trae el suyo y cuánto tiene que
// disipar el que se le ponga. Un i7 K o un Ryzen 9 se venden sin cooler: un armado que no lo dice da un
// total al que le falta una pieza.
import { norm } from "./text";
import type { CpuIdentity } from "./types";

/** 1: el que alcanza para un procesador de 65 W. 2: torre de 120 mm. 3: doble torre o líquida. */
export type CoolerLevel = 1 | 2 | 3;

export interface CoolerIdentity {
  slug: string;
  label: string;
  level: CoolerLevel;
}

const OTHER_PRODUCT = /\b(notebooks?|laptops?|ssd|nvme|m\.2|gabinete|case|fuente|ryzen|core|athlon|rtx|gtx|geforce|radeon|celular|chipset|bombilla|limpieza|articclean|pasta|custom loop|pacific|soporte|base|rack|1u|2u|servidor)\b/;
const FAN_ONLY = /^(?:kit\s+)?(?:ventilador(?:es)?|fans?|fancooler|perseo)\b|\b(?:fan pack|chain fan|pack de fans)\b/;
const LIQUID = /\b(?:water\s*cool(?:er|ing)|liquid[oa]?|aio|coreliquid|toughliquid|enfriador de agua)\b/;
const AIR = /\b(?:(?:cooler|ventilador|enfriador) (?:de |para )?(?:cpu|procesador)|cpu cooler|air cooler|disipador|heat\s?pipes?|refrigerador de aire)\b/;
const RADIATOR = /(?<!\d)(120|240|280|360|420)(?:i|mm)?(?!\d)/;
const DUAL_TOWER = /\b(?:doble torre|dual[- ]tower|double tower|ak620|ag620|assassin|dark rock pro|nh-d15|forza 135)\b/;
const SMALL_AIR = /\b(?:9\d\s*mm|8\d\s*mm|alta\s?\d|compatible lga\d+|w90|m90)\b/;

/** Qué cooler es, o null. `known`: la tienda ya lo archivó en Refrigeración, y ahí basta la marca. */
export function coolerOf(title: string, known = false): CoolerIdentity | null {
  // «Cooler Master» es una marca de fuentes y gabinetes.
  const t = norm(title).replace(/\bcooler master\b/g, " ");
  if (OTHER_PRODUCT.test(t.replace(/\bpara (?:procesador|intel|amd)\b.*/, " "))) return null;
  const radiator = Number(RADIATOR.exec(t)?.[1] ?? 0);
  const liquid = LIQUID.test(t) || (radiator >= 240 && (known || AIR.test(t)));
  if (FAN_ONLY.test(t) && !liquid && !AIR.test(t)) return null;
  if (liquid) {
    if (radiator < 240) return null;
    return radiator >= 360 ? { slug: "cooler:liquida-360", label: "Refrigeración líquida 360 mm", level: 3 } : { slug: "cooler:liquida-240", label: "Refrigeración líquida 240 mm", level: 3 };
  }
  if (!known && !AIR.test(t)) return null;
  if (DUAL_TOWER.test(t)) return { slug: "cooler:aire-doble", label: "Cooler de aire, doble torre", level: 3 };
  if (SMALL_AIR.test(t)) return { slug: "cooler:aire-chico", label: "Cooler de aire básico", level: 1 };
  return { slug: "cooler:aire", label: "Cooler de aire, torre", level: 2 };
}

/** ¿La caja trae cooler? Lo que publican Intel y AMD por serie; el título de la oferta manda. */
export function includesCooler(cpu: CpuIdentity, title: string, used: boolean): boolean {
  const t = norm(title);
  if (/\b(?:sin|s\/|no incluye|without)\s*(?:fan\s*)?(?:cooler|disipador)|\b(?:tray|oem|mpk)\b|\(tr\)/.test(t)) return false;
  if (/\b(?:con|incluye|with|w\/|\+)\s*(?:su\s+)?(?:wraith|fan|cooler|disipador)|\+\s*(?:fan\s*)?cooler|wraith/.test(t)) return true;
  // Un usado que no lo dice puede venir pelado: se cuenta como que no lo trae.
  if (used) return false;
  const model = (cpu.model ?? "").toUpperCase();
  if (cpu.brand === "intel") return !/K[FS]?$/.test(model);
  if (cpu.brand !== "amd") return false;
  if (/3D$/.test(model)) return false;
  if (!/X[T]?$/.test(model)) return !/7500F/.test(model);
  // De los X, sólo la serie 3000, los 2000 y el 5600X (más los XT de 2024 con Wraith) lo traen.
  return /^(?:2\d00X|3\d00X|3950X|5600X|5600XT|5800XT)$/.test(model);
}

/** Cuánto cooler pide: por el consumo que publica el fabricante para su serie. */
export function coolerLevelFor(cpu: CpuIdentity): CoolerLevel {
  const model = (cpu.model ?? "").toUpperCase();
  const top = /(?:i9|i7|ultra-9|ultra-7|ryzen-9)$/.test(cpu.family);
  if (cpu.brand === "intel") {
    const recent = (cpu.generation ?? 0) >= 10 || /ultra/.test(cpu.family);
    if (/K[FS]?$/.test(model)) return top && recent ? 3 : 2;
    return top && recent ? 2 : 1;
  }
  if (/^(?:79[05]0X|7950X3D|9950X|9950X3D|9900X3D|9900X)$/.test(model)) return 3;
  return top || /X(?:3D|T)?$/.test(model) ? 2 : 1;
}
