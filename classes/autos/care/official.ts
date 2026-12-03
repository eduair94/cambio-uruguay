// La lista de precios de service del representante, por kilómetro: Peugeot, Opel y BYD publican una
// página igual (mismo proveedor) con cada versión como <option data-km='[{"km":"10000","precio":"197"}]'>.
// La página del resultado dice «COSTO MANTENIMIENTO USD 197» y «Los precios son expresados en dólares
// americanos e incluyen IVA, Mano de Obra y Repuestos»: cada lectura confirma eso en una versión antes de
// creerle a la lista entera. robots.txt de las tres: «Disallow:» vacío.
//
// Son precios SUGERIDOS, sin las piezas de desgaste y, en Peugeot y Opel, sin el aceite de la caja
// automática. La nota «vigente a partir de 23/08/2023» no cambia aunque cambien los precios, así que la
// fecha que se publica es la de nuestra lectura.
import { fold } from "../normalize";
import type { CareModel } from "./recalls";

export interface OfficialSource {
  brand: string;
  url: string;
  /** Menos versiones que esto es una lectura rota, no la lista (75, 7 y 15 el 2026-12-03). */
  minVersions: number;
}

export const OFFICIAL_SOURCES: readonly OfficialSource[] = [
  { brand: "Peugeot", url: "https://mantenimientopeugeot.com.uy/", minVersions: 30 },
  { brand: "Opel", url: "https://mantenimientoopel.com.uy/", minVersions: 3 },
  // Sólo por http: el sitio no contesta https.
  { brand: "BYD", url: "http://mantenimiento.byd.com.uy/", minVersions: 6 },
];

/**
 * Modelos cuyo nombre en el directorio junta una generación vieja que la lista no tiene: la Expert de
 * la lista es la de 2016 (1.5 y 1.6 HDI), el Corsa, el F (2019), y la 3008 y la 5008, los SUV de 2017 (la
 * lista no trae los monovolúmenes de 2009 a 2016). Más viejo, la lista no es la de ese auto.
 */
export const OFFICIAL_FROM_YEAR: Readonly<Record<string, number>> = {
  "peugeot-expert": 2016, "opel-corsa": 2019, "peugeot-3008": 2017, "peugeot-5008": 2017,
};

export interface OfficialVersion {
  /** El `value` de la opción: con él se pide la página del resultado. */
  id: string;
  name: string;
  electric: boolean;
  steps: Array<{ km: number; usd: number }>;
}

export interface OfficialStep {
  km: number;
  minUsd: number;
  maxUsd: number;
  /** Cuántas versiones del modelo dan precio en ese kilometraje. */
  versions: number;
}

export interface CareOfficial {
  brand: string;
  url: string;
  readAt: string;
  currency: "USD";
  ivaIncluded: true;
  /** Combustión e híbridos. Vacío si el modelo sólo tiene versiones eléctricas en la lista. */
  steps: OfficialStep[];
  /** Las versiones eléctricas, que van cada 20.000 km: nunca se mezclan con las de combustión. */
  electricSteps: OfficialStep[] | null;
  /** Más viejo que esto, la lista es de otra generación (`OFFICIAL_FROM_YEAR`). */
  fromYear: number | null;
}

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ" };
const decode = (text: string): string =>
  text
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/gi, (match, name: string) => ENTITIES[name.toLowerCase()] ?? match);
const tokens = (text: string): string[] => fold(text).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);

/** 10.000 a 200.000 km; un precio fuera de US$ 50–3.000 es un error de carga («0:null» hay varios). */
const validStep = (km: number, usd: number): boolean =>
  Number.isInteger(km) && km >= 10_000 && km <= 200_000 && km % 1_000 === 0 && Number.isFinite(usd) && usd >= 50 && usd <= 3_000;

/**
 * Las versiones de la página de inicio. Un paso de menos de 10.000 km (la Landtrek trae uno de 5.000, la
 * primera revisión) queda afuera: no se repite en el ciclo.
 */
export function parseOfficialVersions(html: string): OfficialVersion[] {
  const versions: OfficialVersion[] = [];
  for (const match of html.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/g)) {
    const attrs = match[1]!;
    const raw = /data-km=(?:"([^"]*)"|'([^']*)')/.exec(attrs);
    const id = /\bvalue="([^"]+)"/.exec(attrs)?.[1];
    const name = decode(match[2]!).replace(/\s+/g, " ").trim();
    if (!raw || !id || !name) continue;
    let rows: unknown;
    try {
      rows = JSON.parse(decode(raw[1] ?? raw[2] ?? ""));
    } catch {
      continue;
    }
    if (!Array.isArray(rows)) continue;
    const steps = new Map<number, number>();
    for (const row of rows as Array<Record<string, unknown>>) {
      const km = Number(row?.km);
      const usd = Number(row?.precio);
      if (validStep(km, usd) && !steps.has(km)) steps.set(km, usd);
    }
    if (steps.size < 2) continue;
    // BYD marca `data-hibrido="false"` en sus eléctricos; Peugeot y Opel lo dicen en el nombre.
    const electric = /\b(?:electrico|ev)\b/.test(tokens(name).join(" ")) || /data-hibrido="false"/.test(attrs);
    versions.push({ id, name, electric, steps: [...steps].map(([km, usd]) => ({ km, usd })).sort((a, b) => a.km - b.km) });
  }
  return versions;
}

/**
 * La página del resultado confirma moneda, IVA y que el precio de la lista es el que muestra. Si un día
 * pasan a pesos o el precio deja de coincidir, la lista no se cree.
 */
export function confirmsOfficialPrice(html: string, usd: number): boolean {
  const text = decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
  const shown = /COSTO MANTENIMIENTO USD (\d+)/i.exec(text)?.[1];
  return Number(shown) === usd && /expresados en d[oó]lares americanos e incluyen IVA/i.test(text);
}

/** La URL del resultado de una versión, como la arma el formulario de la página. */
export const officialResultUrl = (source: OfficialSource, version: OfficialVersion): string =>
  `${new URL("mantenimiento/1", source.url).href}?vehiculo=${encodeURIComponent(version.id)}&kilometraje=${version.steps[0]!.km}`;

/**
 * Los modelos del directorio que nombra una versión: el nombre del modelo tiene que ser el COMIENZO de la
 * versión, palabra por palabra, después de la marca y de «New». Así «208 NEW 1.2» es el 208 y nunca el
 * 2008, y «Partner K9 1.6 HDI» vale para la Partner K9 y para la Partner a secas, que junta generaciones.
 */
export function officialModels(name: string, brand: string, models: readonly CareModel[]): string[] {
  const skip = new Set([...tokens(brand), "new", "nuevo"]);
  const words = tokens(name);
  while (words.length && skip.has(words[0]!)) words.shift();
  const brandKey = tokens(brand).join(" ");
  return models
    .filter(model => tokens(model.brand).join(" ") === brandKey)
    .filter(model => {
      const wanted = tokens(model.model);
      return wanted.length > 0 && wanted.every((word, index) => words[index] === word);
    })
    .map(model => model.marketSlug);
}

function aggregate(versions: readonly OfficialVersion[]): OfficialStep[] {
  const byKm = new Map<number, OfficialStep>();
  for (const version of versions)
    for (const step of version.steps) {
      const previous = byKm.get(step.km);
      byKm.set(step.km, previous
        ? { km: step.km, minUsd: Math.min(previous.minUsd, step.usd), maxUsd: Math.max(previous.maxUsd, step.usd), versions: previous.versions + 1 }
        : { km: step.km, minUsd: step.usd, maxUsd: step.usd, versions: 1 });
    }
  return [...byKm.values()].sort((a, b) => a.km - b.km);
}

/** Por modelo, el rango entre sus versiones en cada kilometraje; eléctricas aparte. */
export function officialByModel(
  source: OfficialSource,
  versions: readonly OfficialVersion[],
  models: readonly CareModel[],
  readAt: string,
): Map<string, CareOfficial> {
  const grouped = new Map<string, OfficialVersion[]>();
  for (const version of versions)
    for (const slug of officialModels(version.name, source.brand, models)) grouped.set(slug, [...(grouped.get(slug) ?? []), version]);
  const result = new Map<string, CareOfficial>();
  for (const [slug, list] of grouped) {
    const electric = list.filter(version => version.electric);
    result.set(slug, {
      brand: source.brand,
      url: source.url,
      readAt,
      currency: "USD",
      ivaIncluded: true,
      steps: aggregate(list.filter(version => !version.electric)),
      electricSteps: electric.length ? aggregate(electric) : null,
      fromYear: OFFICIAL_FROM_YEAR[slug] ?? null,
    });
  }
  return result;
}
