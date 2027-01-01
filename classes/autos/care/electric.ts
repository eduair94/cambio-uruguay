// Batería y autonomía de los eléctricos: el registro de etiquetado vehicular de URSEA, donde tienen que
// estar los autos que se venden 0 km. Es un formulario JSF público, sin captcha: se elige «Eléctricos
// puros», se busca y se pide la tabla entera en una página (530 filas el 2026-12-03).
//
// Es la cifra de HOMOLOGACIÓN del auto nuevo: la página lo dice, porque en uso real y con los años es
// menos. El rendimiento (km/kWh) viene redondeado a un entero y no se usa para ninguna cuenta; los
// autos a combustión tampoco se leen, porque el consumo que declaran los vendedores es más real.
import { fold } from "../normalize";
import type { CareModel } from "./recalls";

export const URSEA_URL = "https://www.ursea.gub.uy/URSEA-web/pages/etiquetadoVehicular/productosEtiquetadoVehicular.xhtml";
const ELECTRIC_TYPE = "4";

export interface ElectricVersion {
  brand: string;
  model: string;
  batteryKwh: number;
  rangeKm: number;
}

/** Una versión registrada, como la usa ../electric.ts para el auto de un aviso. */
export interface CareElectricVersion {
  name: string;
  /** Null cuando la batería registrada no puede dar esa autonomía. */
  kwh: number | null;
  km: number;
}

/** El rango entre las versiones registradas de un modelo. */
export interface CareElectric {
  /** Null si ninguna versión tiene una batería creíble. */
  minKwh: number | null;
  maxKwh: number | null;
  minKm: number;
  maxKm: number;
  versions: number;
  /** Las versiones, sin repetir; ausente en lo leído antes del 2026-12-31. */
  list?: CareElectricVersion[];
  readAt: string;
}

/**
 * Nombres que Mercado Libre usa para varios autos distintos: «E-tron» junta Q4, Q6, Q8 y A6, «Ioniq» el
 * 5, el 6 y el 9, «Clase E» cualquier eléctrico de Mercedes. Un rango entre ellos (580 a 835 km) no es
 * el de ninguno.
 */
export const ELECTRIC_UMBRELLA_MODELS: ReadonlySet<string> = new Set(["audi-e-tron", "hyundai-ioniq", "mercedes-benz-clase-e"]);

const clean = (html: string): string => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

/** Columnas: marca, modelo, potencia (kW), batería (kWh), rendimiento, autonomía (km), clasificación… */
export function parseElectricRows(html: string): ElectricVersion[] {
  return [...html.matchAll(/<tr[^>]*data-ri="[\s\S]*?<\/tr>/g)]
    .map(row => [...row[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(cell => clean(cell[1]!)))
    .map(cells => ({ brand: cells[0] ?? "", model: cells[1] ?? "", batteryKwh: Number(cells[3]), rangeKm: Number(cells[5]) }))
    // Hay filas cargadas con error: una batería de 1 kWh o una autonomía de 5.000 km no es un auto.
    .filter(row => row.brand && row.model && row.batteryKwh >= 5 && row.batteryKwh <= 200 && row.rangeKm >= 60 && row.rangeKm <= 1_000);
}

/**
 * Si esa batería puede dar esa autonomía. El registro tiene cargas que no pueden ser: Yuan Pro de 28 kWh
 * con 380 km (el mismo auto figura también con 45), Seal de 36 con 510. Los autos reales más eficientes
 * de la lista dan unos 10 km por kWh (Tesla Model 3); los muy chicos, algo más.
 */
export const plausibleBattery = (kwh: number, km: number): boolean => km / kwh <= (kwh >= 28 ? 10.8 : 12) && km / kwh >= 2.5;

export const electricWords = (text: string): string[] => fold(text).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
const brandKey = (brand: string): string => electricWords(brand).join(" ");

/** La marca del registro → las marcas con que Mercado Libre lista esos autos. */
const REGISTER_BRANDS: Readonly<Record<string, readonly string[]>> = {
  gwm: ["gwm", "haval", "ora", "great wall"],
  jmc: ["jmc", "jmev"],
  jmev: ["jmev", "jmc"],
  "geely riddara": ["riddara", "geely"],
  "dongfeng forthing": ["dongfeng", "forthing"],
  deepal: ["deepal", "changan"],
  nevo: ["nevo", "changan"],
  gac: ["gac", "gac motor", "aion", "hyptec"],
  denza: ["denza", "byd"],
  icaur: ["icaur", "icar", "chery"],
};
/** Lo que dice que es eléctrico o nuevo, no qué modelo es. */
const NOISE = new Set(["new", "ev", "bev", "electric", "electrico", "electrica", "elec", "elect", "recharge", "euv", "clase"]);
/** Un nombre del registro que no se parece al de la calle. */
const REGISTER_NAMES: ReadonlyArray<readonly [brand: string, name: RegExp, model: string]> = [
  ["geely", /^geome\b/, "geometry e"],
  ["byd", /^sealion awd\b/, "sealion 7 awd"],
  ["mg", /^cybdlx/, "cyberster"],
  ["jmc", /^ev(?=3\b)/, ""],
];

/** Las palabras que nombran al modelo: sin la marca adelante, sin «EV», «e-» ni «E-Tech». */
function modelWords(brand: string, model: string, subBrands: readonly string[]): string[] {
  const owner = brandKey(brand);
  let text = ` ${electricWords(model).join(" ")} `.replace(/ e tech /g, " ");
  for (const name of [owner, ...subBrands]) if (text.startsWith(` ${name} `) && text.trim() !== name) text = text.slice(name.length + 1);
  // «MG4», «MGCYBDLX4WD»: la marca pegada al nombre.
  if (owner === "mg") text = text.replace(/^ mg(?=[a-z0-9])/, " ");
  for (const [of, name, real] of REGISTER_NAMES)
    if (of === owner && name.test(text.trim())) text = ` ${text.trim().replace(name, real)} `;
  let parts = text.trim().split(" ").filter((word, index, all) => !NOISE.has(word) || all.length === 1);
  const tron = parts.indexOf("tron");
  if (tron > 1 && parts[tron - 1] === "e") parts = [...parts.slice(0, tron - 1), ...parts.slice(tron + 1)];
  if (parts[0] === "e" && parts.length > 1 && parts[1] !== "tron") parts = parts.slice(1);
  // «Cooper Countryman» es el Countryman.
  if (parts[0] === "cooper" && parts[1] === "countryman") parts = parts.slice(1);
  // «600e» es el «600 EV».
  return parts.map(word => word.replace(/^(\d{3,4})e$/, "$1"));
}

/** Cuántas palabras del principio de la versión forman el nombre del modelo; 0 si no es ese modelo. */
function leading(version: readonly string[], model: string): number {
  let text = "";
  for (let index = 0; index < version.length && text.length < model.length; index++) {
    text += version[index]!;
    if (text === model) return index + 1;
  }
  return 0;
}

/**
 * Los modelos del directorio de una fila del registro. Se comparan letras y números sin espacios («L 7» es
 * el L7 e «ID4» el ID.4) y gana el nombre más largo: «Yuan Plus» antes que «Yuan». Dos modelos con el
 * mismo nombre una vez sacado «eléctrico» (Kona y Kona Electric) son el mismo auto cuando es eléctrico.
 */
export function electricModels(version: Pick<ElectricVersion, "brand" | "model">, models: readonly CareModel[]): string[] {
  const brand = brandKey(version.brand);
  const brands = REGISTER_BRANDS[brand] ?? [brand];
  const own = modelWords(version.brand, version.model, brands);
  const found = models
    .filter(item => brands.includes(brandKey(item.brand)))
    .map(item => ({ slug: item.marketSlug, name: modelWords(item.brand, item.model, brands).join("") }))
    .filter(item => item.name && leading(own, item.name) > 0);
  const longest = Math.max(0, ...found.map(item => item.name.length));
  return found.filter(item => item.name.length === longest).map(item => item.slug);
}

export function electricByModel(versions: readonly ElectricVersion[], models: readonly CareModel[], readAt: string): Map<string, CareElectric> {
  const lists = new Map<string, CareElectricVersion[]>();
  const counts = new Map<string, number>();
  for (const version of versions) {
    const row: CareElectricVersion = {
      name: version.model, km: version.rangeKm, kwh: plausibleBattery(version.batteryKwh, version.rangeKm) ? version.batteryKwh : null,
    };
    for (const slug of electricModels(version, models)) {
      const list = lists.get(slug) ?? [];
      lists.set(slug, list);
      counts.set(slug, (counts.get(slug) ?? 0) + 1);
      if (!list.some(item => item.km === row.km && item.kwh === row.kwh && fold(item.name) === fold(row.name))) list.push(row);
    }
  }
  return new Map([...lists].map(([slug, list]) => {
    const kms = list.map(item => item.km);
    const kwhs = list.flatMap(item => item.kwh ?? []);
    return [slug, {
      minKwh: kwhs.length ? Math.min(...kwhs) : null,
      maxKwh: kwhs.length ? Math.max(...kwhs) : null,
      minKm: Math.min(...kms),
      maxKm: Math.max(...kms),
      versions: counts.get(slug)!,
      list,
      readAt,
    }];
  }));
}

/** Los tres pasos del formulario: elegir el tipo, buscar y pedir la tabla entera. */
export async function readElectricVersions(userAgent: string): Promise<ElectricVersion[]> {
  // El encabezado dice UTF-8, pero los bytes son latin-1.
  const body = async (response: Response): Promise<string> => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return new TextDecoder("windows-1252").decode(await response.arrayBuffer());
  };
  const need = (value: string | undefined, what: string): string => {
    if (!value) throw new Error(`URSEA: no está ${what}; cambió la página`);
    return value;
  };
  const first = await fetch(URSEA_URL, { headers: { "user-agent": userAgent }, signal: AbortSignal.timeout(60_000) });
  const cookie = first.headers.getSetCookie().map(item => item.split(";")[0]).join("; ");
  const page = await body(first);
  const action = new URL(need(/<form[^>]*action="([^"]+)"/.exec(page)?.[1], "el formulario"), URSEA_URL).href;
  const button = need(/<button id="([^"]+)"/.exec(page)?.[1], "el botón");
  let viewState = need(/ViewState:0" value="([^"]+)"/.exec(page)?.[1], "el estado");
  const post = async (source: string, execute: string, render: string, extra: Record<string, string>): Promise<string> => {
    const text = await body(await fetch(action, {
      method: "POST",
      headers: {
        "user-agent": userAgent, cookie, "content-type": "application/x-www-form-urlencoded", "faces-request": "partial/ajax", "x-requested-with": "XMLHttpRequest",
      },
      body: new URLSearchParams({
        frmProductos: "frmProductos", "frmProductos:tipoProducto": ELECTRIC_TYPE, "frmProductos:marca": "", "frmProductos:modelo": "",
        "frmProductos:empresa": "", "frmProductos:nroAutorizacion": "", "javax.faces.ViewState": viewState, "javax.faces.partial.ajax": "true",
        "javax.faces.source": source, "javax.faces.partial.execute": execute, "javax.faces.partial.render": render, ...extra,
      }),
      signal: AbortSignal.timeout(90_000),
    }));
    viewState = /ViewState[^>]*><!\[CDATA\[([^\]]+)\]\]/.exec(text)?.[1] ?? viewState;
    return text;
  };
  const select = "frmProductos:tipoProducto";
  await post(select, select, "frmProductos", { "javax.faces.behavior.event": "valueChange", "javax.faces.partial.event": "change" });
  const found = await post(button, "frmProductos", "frmProductos", { [button]: button });
  const table = need(/id="(frmProductos:[^"]+)" class="ui-datatable/.exec(found)?.[1], "la tabla");
  return parseElectricRows(await post(table, table, table, {
    [table]: table, [`${table}_pagination`]: "true", [`${table}_first`]: "0", [`${table}_rows`]: "2000", [`${table}_skipChildren`]: "true", [`${table}_encodeFeature`]: "true",
  }));
}
