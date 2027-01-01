// Autonomía, batería y carga de cada auto eléctrico, con de dónde sale cada cifra.
//
// El 31/12/2026 el directorio tenía 304 eléctricos usados y 1.177 nuevos y ningún aviso decía cuánto
// anda. El dato existía en dos lados: la ficha propia de Mercado Libre («Autonomia de la batería» en 762
// de las 1.302 leídas) o la descripción, y el registro de etiquetado de URSEA (./care/electric.ts).
//
// Manda lo que dice el aviso. Si no dice nada, la versión registrada que nombra; si no, el modelo, y
// sólo cuando sus versiones dan casi lo mismo. Con versiones de 300 y 480 km y un aviso que no aclara
// cuál es, no se publica ninguna: un número equivocado acá cambia qué auto se compra.
//
// Las cifras son de homologación o de quien vende, en ciclos distintos (NEDC, CLTC y WLTP se llevan
// hasta un 25 %): la página lo dice, y por eso el ciclo viaja cuando el aviso lo escribe.
import { electricWords, plausibleBattery, ELECTRIC_UMBRELLA_MODELS, type CareElectric, type CareElectricVersion } from "./care/electric";
import { fold } from "./normalize";
import type { PublicCarConnector, PublicCarEv, PublicCarRangeCycle } from "./publicTypes";
import type { CarListing } from "./types";

const MIN_KM = 60;
const MAX_KM = 900;
const MIN_KWH = 10;
const MAX_KWH = 150;
/** El registro es de autos nuevos: una generación anterior con el mismo nombre no lleva su cifra. */
const OFFICIAL_FROM_YEAR = 2023;
/** Modelos cuya generación eléctrica registrada es más nueva que eso. */
const OFFICIAL_FROM: Readonly<Record<string, number>> = {
  "mini-cooper-se": 2025, "mini-cooper": 2025, "mini-countryman": 2025, "mini-cooper-countryman": 2025,
  "porsche-macan": 2024, "chery-qq": 2026, "chery-chery-qq": 2026,
};
/** Un aviso que se aleja más que esto de las versiones registradas se equivocó de número. */
const OFFICIAL_MARGIN = 0.25;
/** Lo mismo con la batería: «150 kWh» en un auto de 60 es otro dato. */
const BATTERY_MARGIN = 0.18;
/** Dos cifras de la misma batería: «60,22» del aviso y «60» del registro; 69 brutos de 63 útiles. */
const SAME_BATTERY = 0.1;
/** Hasta acá, las versiones de un modelo «dan casi lo mismo» y se dice la menor. */
const SAME_RANGE = 0.15;
const CONSENSUS_SELLERS = 2;
const CONSENSUS_YEARS = 2;

/** Un híbrido mal rotulado como eléctrico: lo que anda sin cargar no es la autonomía de una batería. */
const HYBRID = /hibrid|hybrid|\bphev\b|\bhev\b|\breev\b|e-?power|\bdm-?i\b|\bem-?i\b|\bidd\b|enchufable|plug.?in/;

const numberOf = (text: string): number => Number(text.replace(",", "."));
const within = (value: number, min: number, max: number): boolean => Number.isFinite(value) && value >= min && value <= max;

// «Autonomía de hasta 436 km WLTP», «autonomia: 380km», «380km Autonomia», «rango de 400 km», «661 km WLTP».
const RANGE_AFTER = /(?:autonom\w*|rango|alcance)\b([^.\n]{0,45}?)(?<![\d.,])(\d{2,3})\s*(?:kms?|kilometros)\b(?!\s*\/?\s*h)([^.\n]{0,20})/g;
const RANGE_BEFORE = /(?<![\d.,])(?:(\d{2,3})\s*(?:kms?|kilometros)\s*(?:reales\s*)?(?:de\s*)?|(\d{3})\s*de\s*)autonom|(?<![\d.,])(\d{3})\s*kms?\s*(?:wltp|nedc|cltc)\b/g;
// «Seagull Ev 400», «Ev300»: detrás de «Ev», tres cifras son la autonomía de la versión.
const RANGE_VERSION = /\bev\s*(\d{3})\b(?!\s*(?:hp|cv|kw|cc))/;
/** Habla de otra cosa: lo que recupera un rato de carga, o lo que le falta. */
const PARTIAL_RANGE = /minuto|carga rapida|recupera|restante|recorrid|\ben \d+\s*min/;
const CYCLES: ReadonlyArray<readonly [RegExp, PublicCarRangeCycle]> = [[/\bwltp\b/, "WLTP"], [/\bnedc\b/, "NEDC"], [/\bcltc\b/, "CLTC"]];

interface StatedRange { km: number; cycle: PublicCarRangeCycle | null }

/** Las cifras de autonomía que el aviso escribe, en el orden en que se les cree. */
function statedRanges(listing: Pick<CarListing, "title" | "detail">): StatedRange[] {
  const found: StatedRange[] = [];
  const text = fold(`${listing.title}\n${listing.detail?.description ?? ""}`);
  const cycleIn = (around: string): PublicCarRangeCycle | null => CYCLES.find(([pattern]) => pattern.test(around))?.[1] ?? null;
  const row = /^\s*(\d{2,3})\s*km\s*$/i.exec(listing.detail?.specs?.["Autonomia de la batería"] ?? "")?.[1];
  const add = (km: number, cycle: PublicCarRangeCycle | null): void => {
    if (within(km, MIN_KM, MAX_KM)) found.push({ km, cycle });
  };
  const written: StatedRange[] = [];
  for (const match of text.matchAll(RANGE_AFTER))
    if (!PARTIAL_RANGE.test(match[1]!)) written.push({ km: Number(match[2]), cycle: cycleIn(`${match[1]} ${match[3]}`) });
  for (const match of text.matchAll(RANGE_BEFORE)) written.push({ km: Number(match[1] ?? match[2] ?? match[3]), cycle: cycleIn(text.slice(match.index, match.index + 50)) });
  // La ficha no dice el ciclo; si la descripción escribe la misma cifra con el suyo, es ése.
  if (row) add(Number(row), written.find(item => item.km === Number(row))?.cycle ?? null);
  for (const item of written) add(item.km, item.cycle);
  const version = RANGE_VERSION.exec(fold(listing.title))?.[1];
  if (version) add(Number(version), null);
  return found;
}

/** Kilovatios hora que no son la batería: los que da el cargador o los que gasta. */
const OTHER_KWH = /cargador|carga|\b[ad]c\b|potencia|consum/;
/** «(60,22 Kwh)», «batería de 45 kWh», en el orden en que se les cree. No el consumo («15 kWh/100 km») ni un cargador. */
function statedBatteries(listing: Pick<CarListing, "title" | "detail">): number[] {
  const found: number[] = [];
  for (const text of [fold(listing.title), fold(listing.detail?.description ?? "")]) {
    for (const match of text.matchAll(/(?<![\d.,])(\d{2,3}(?:[.,]\d{1,2})?)\s*kwh\b(?!\s*(?:\/|cada|x|por|a los)\s*100)/g)) {
      // Lo que se dice desde la última pausa; si nombra la batería, vale lo que va detrás.
      const before = text.slice(Math.max(0, match.index - 30), match.index).split(/[\n.,;:()]|\bbateria\b/).pop()!;
      const kwh = numberOf(match[1]!);
      if (!OTHER_KWH.test(before) && within(kwh, MIN_KWH, MAX_KWH)) found.push(kwh);
    }
  }
  return found;
}

const CONNECTORS: ReadonlyArray<readonly [RegExp, PublicCarConnector]> = [
  [/tipo\s*2|type\s*2|mennekes/, "tipo2"], [/ccs\s*2|cc2|ccs|combo/, "ccs2"], [/gb\s*[/-]?\s*t/, "gbt"], [/tipo\s*1|j1772/, "tipo1"],
  [/chademo/, "chademo"], [/schuko/, "schuko"],
];
function connectorsOf(listing: Pick<CarListing, "detail">): PublicCarConnector[] {
  const text = fold(listing.detail?.specs?.["Tipo de cargador"] ?? "");
  return CONNECTORS.filter(([pattern]) => pattern.test(text)).map(([, connector]) => connector);
}

/**
 * «30 m», «6 h», «0,5 h». Hasta una hora es una carga rápida, que va de un 20 a un 80 %; de una a catorce,
 * la de casa. Más que eso es un número mal cargado.
 */
function chargeOf(listing: Pick<CarListing, "detail">): PublicCarEv["charge"] {
  const match = /^\s*(\d{1,3}(?:[.,]\d{1,2})?)\s*(h|m|min)\b/i.exec(listing.detail?.specs?.["Tiempo de carga"] ?? "");
  if (!match) return null;
  const minutes = Math.round(numberOf(match[1]!) * (match[2]!.toLowerCase() === "h" ? 60 : 1));
  if (!within(minutes, 10, 14 * 60)) return null;
  return { minutes, speed: minutes <= 60 ? "fast" : "slow" };
}

/** Lo registrado que le corresponde a este auto por modelo y año, o null. */
function registeredFor(listing: CarListing, official: ReadonlyMap<string, CareElectric>): CareElectric | null {
  if (ELECTRIC_UMBRELLA_MODELS.has(listing.marketSlug) || listing.year < (OFFICIAL_FROM[listing.marketSlug] ?? OFFICIAL_FROM_YEAR)) return null;
  return official.get(listing.marketSlug) ?? null;
}

const SYNONYMS: Readonly<Record<string, string>> = {
  luxury: "lux", confort: "comfort", com: "comfort", std: "standard", str: "standard", estandar: "standard", standar: "standard", extended: "long",
};
/** Palabras que no dicen qué versión es: «Premium» y «Range» están en la Standard y en la Long Range. */
const GENERIC = new Set(["range", "premium", "ev", "electric", "electrico", "electrica", "new", "del", "de", "con", "full", "m", "sport"]);
/** Nombran otra versión: un aviso que dice «GS» no es, sin más, la «GS Plus». */
const STEP_UP = new Set(["plus", "pro", "max", "ultra", "performance"]);

/** Las palabras de una versión o de un título, escritas igual: «E2+» es «e2 plus» y «Gsi380», «gsi 380»; «580e», «580». */
const versionWords = (text: string): string[] => electricWords(fold(text).replace(/\d+(?:[.,]\d+)?\s*kwh?\b/g, " ").replace(/\+/g, " plus ").replace(/([a-z])(?=\d{3}e?\b)/g, "$1 ").replace(/\b(\d{3})e\b/g, "$1"))
  .map(word => SYNONYMS[word] ?? word);

interface VersionMatch {
  list: CareElectricVersion[];
  /** El aviso dice cuál es, por su nombre, su autonomía o su batería. */
  named: boolean;
  /** El aviso dice algo que ninguna versión registrada tiene: no se le presta ninguna cifra del modelo. */
  unknown: boolean;
}
const UNKNOWN_VERSION: VersionMatch = { list: [], named: false, unknown: true };

/**
 * Las versiones registradas que pueden ser este auto. Una que el aviso contradice no entra: otra batería,
 * «Standard» contra «Long», «GS» contra «GS Plus», o un número («GS 400») que ninguna tiene.
 */
function versionsFor(listing: CarListing, official: CareElectric | null, kwh: number | null, stated: number | null): VersionMatch {
  const all = official?.list ?? [];
  if (!all.length) return { list: [], named: false, unknown: false };
  const title = versionWords(`${listing.title} ${listing.trimLabel ?? ""}`);
  const model = listing.marketSlug.replace(/-/g, "");
  const words = new Map(all.map(version => [version, versionWords(version.name).filter(word => !model.includes(word))]));
  const has = (version: CareElectricVersion, word: string): boolean => words.get(version)!.includes(word);

  const lengths = all.filter(version => !(title.includes("standard") && has(version, "long")) && !(title.includes("long") && has(version, "standard")));
  // «Gsi 380», «Ev 480»: la autonomía es el nombre de la versión.
  const numbers = title.filter((word, index) => /^[2-7]\d\d$/.test(word) && !/^(?:hp|cv|kw|km|kms|nm)$/.test(title[index + 1] ?? "")).map(Number);
  const byKm = lengths.filter(version => numbers.some(value => Math.abs(value / version.km - 1) <= 0.01));
  if (byKm.length) return { list: byKm, named: true, unknown: false };

  // Con una sola batería registrada no hay nada que elegir: «60 kWh» brutos y 54 útiles son la misma.
  const known = all.flatMap(version => version.kwh ?? []);
  const choose = kwh !== null && known.length > 0 && 1 - Math.min(...known) / Math.max(...known) > SAME_BATTERY;
  const pool = choose ? lengths.filter(version => version.kwh !== null && Math.abs(version.kwh - kwh) / kwh <= SAME_BATTERY) : lengths;
  if (!pool.length) return UNKNOWN_VERSION;
  const strange = !choose && numbers.some(value => !model.includes(String(value)) && !all.some(version => has(version, String(value))) &&
    !(stated !== null && Math.abs(value / stated - 1) <= 0.1));
  if (strange) return UNKNOWN_VERSION;

  // Las palabras que distinguen una versión: ni las del modelo, ni las que están en todas, ni las que no dicen nada.
  const shared = (word: string): boolean => pool.every(version => has(version, word));
  const score = (version: CareElectricVersion): number => words.get(version)!.filter(word => title.includes(word) && !GENERIC.has(word) && !shared(word)).length;
  const best = Math.max(...pool.map(score));
  // Un grado que va detrás de lo que el título nombra y el título no dice. El «Pro» de «Vigo Pro E2» va antes: es el modelo.
  const unsaid = (version: CareElectricVersion): boolean => {
    const name = words.get(version)!;
    return name.slice(name.findIndex(word => title.includes(word)) + 1).some(word => STEP_UP.has(word) && !shared(word) && !title.includes(word));
  };
  const nearest = pool.filter(version => score(version) === best);
  const said = nearest.filter(version => !unsaid(version));
  // Si todas las «AWD» llevan un grado («Pro», «Max»), el aviso que dice «AWD» es una de ellas.
  const fits = said.length || nearest.length === 1 ? said : nearest;
  return best > 0 && fits.length ? { list: fits, named: true, unknown: false } : { list: pool, named: pool.length < all.length, unknown: false };
}

const closeEnough = (values: readonly number[]): boolean => values.length > 0 && 1 - Math.min(...values) / Math.max(...values) <= SAME_RANGE;
/** Las versiones que dan la autonomía que dice el aviso; con una sola posible, ésa aunque el ciclo sea otro. */
function versionsOfRange(list: readonly CareElectricVersion[], km: number | null): readonly CareElectricVersion[] {
  if (km === null) return list;
  const near = (margin: number): CareElectricVersion[] => list.filter(version => Math.abs(version.km / km - 1) <= margin);
  const same = near(0.1);
  return same.length || list.length > 1 ? same : near(OFFICIAL_MARGIN);
}

/**
 * Pone `ev` en los eléctricos. `official`: lo registrado por modelo (`carcares.electric`); sin eso salen
 * igual las cifras de los avisos. Va al final: necesita el combustible, la versión y el año ya resueltos.
 */
export function attachElectric<T extends CarListing>(listings: readonly T[], official: ReadonlyMap<string, CareElectric> = new Map()): T[] {
  const reads = listings.map(listing => {
    if (listing.fuel !== "electrico" || HYBRID.test(fold(listing.title))) return null;
    const registered = registeredFor(listing, official);
    const known = registered?.list?.flatMap(version => version.kwh ?? []) ?? [];
    const kwh = statedBatteries(listing).find(written => !known.length || known.some(value => Math.abs(written / value - 1) <= BATTERY_MARGIN)) ?? null;
    // Una cifra que ninguna versión da no puede pasar tanto la de la versión que el título nombra: un Macan 4
    // (624 km) no anda 800 porque otro Macan ande 654. Por el título y no por la batería: hay avisos que describen las dos.
    const named = versionsFor(listing, registered, null, null);
    const tooFar = (km: number): boolean => named.named && !(registered?.list ?? []).some(version => Math.abs(version.km / km - 1) <= 0.1) &&
      km > Math.max(...named.list.map(version => version.km)) * (1 + OFFICIAL_MARGIN);
    const stated = statedRanges(listing).find(item =>
      (!registered || within(item.km, registered.minKm * (1 - OFFICIAL_MARGIN), registered.maxKm * (1 + OFFICIAL_MARGIN))) && !tooFar(item.km) &&
      (kwh === null || plausibleBattery(kwh, item.km))) ?? null;
    return { stated, kwh, versions: versionsFor(listing, registered, kwh, stated?.km ?? null) };
  });

  // Lo que dicen los demás vendedores del modelo, una cifra por vendedor.
  const byModel = new Map<string, Array<{ seller: string; year: number; km: number }>>();
  listings.forEach((listing, index) => {
    const stated = reads[index]?.stated;
    if (!stated || ELECTRIC_UMBRELLA_MODELS.has(listing.marketSlug)) return;
    byModel.set(listing.marketSlug, [...(byModel.get(listing.marketSlug) ?? []), { seller: listing.sellerId ?? listing.key, year: listing.year, km: stated.km }]);
  });
  const consensus = (listing: CarListing): number | null => {
    const sellers = new Map<string, number[]>();
    for (const item of byModel.get(listing.marketSlug) ?? [])
      if (Math.abs(item.year - listing.year) <= CONSENSUS_YEARS) sellers.set(item.seller, [...(sellers.get(item.seller) ?? []), item.km]);
    const all = [...sellers.values()].flat();
    return sellers.size >= CONSENSUS_SELLERS && closeEnough(all) ? Math.min(...all) : null;
  };

  return listings.map((listing, index) => {
    const read = reads[index];
    if (!read) return listing;
    const { stated, versions } = read;
    const kms = versions.list.map(version => version.km);
    const basis = versions.named ? "version" as const : "model" as const;
    const fromOthers = stated || versions.unknown || closeEnough(kms) ? null : consensus(listing);
    const range: PublicCarEv["range"] = stated ? { km: stated.km, basis: "advert", cycle: stated.cycle }
      : closeEnough(kms) ? { km: Math.min(...kms), basis, cycle: null }
        : fromOthers !== null ? { km: fromOthers, basis: "sellers", cycle: null } : null;
    const same = versionsOfRange(versions.list, stated?.km ?? null);
    const kwhs = same.flatMap(version => version.kwh ?? []);
    const battery: PublicCarEv["battery"] = read.kwh !== null && (!range || plausibleBattery(read.kwh, range.km)) ? { kwh: read.kwh, basis: "advert" }
      : closeEnough(kwhs) ? { kwh: Math.min(...kwhs), basis: versions.named || same.length < versions.list.length ? "version" : "model" } : null;
    const connectors = connectorsOf(listing);
    const charge = chargeOf(listing);
    return range || battery || connectors.length || charge ? { ...listing, ev: { range, battery, connectors, charge } } : listing;
  });
}
