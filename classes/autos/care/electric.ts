// Batería y autonomía de los eléctricos: el registro de etiquetado vehicular de URSEA, donde tienen que
// estar los autos que se venden 0 km. Es un formulario JSF público, sin captcha: se elige «Eléctricos
// puros», se busca y se pide la tabla entera en una página (530 filas el 2026-12-03).
//
// Es la cifra de HOMOLOGACIÓN del auto nuevo: la página lo dice, porque en uso real y con los años es
// menos. El rendimiento (km/kWh) viene redondeado a un entero y no se usa para ninguna cuenta; los
// autos a combustión tampoco se leen, porque el consumo que declaran los vendedores es más real.
import { recallModels, type CareModel } from "./recalls";

export const URSEA_URL = "https://www.ursea.gub.uy/URSEA-web/pages/etiquetadoVehicular/productosEtiquetadoVehicular.xhtml";
const ELECTRIC_TYPE = "4";

export interface ElectricVersion {
  brand: string;
  model: string;
  batteryKwh: number;
  rangeKm: number;
}

/** El rango entre las versiones registradas de un modelo. */
export interface CareElectric {
  minKwh: number;
  maxKwh: number;
  minKm: number;
  maxKm: number;
  versions: number;
  readAt: string;
}

/**
 * Nombres que Mercado Libre usa para varios autos distintos: «E-tron» junta Q4, Q6, Q8 y A6, «Ioniq» el
 * 5, el 6 y el 9. Un rango entre ellos (580 a 835 km) no es el de ninguno.
 */
export const ELECTRIC_UMBRELLA_MODELS: ReadonlySet<string> = new Set(["audi-e-tron", "hyundai-ioniq"]);

const clean = (html: string): string => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

/** Columnas: marca, modelo, potencia (kW), batería (kWh), rendimiento, autonomía (km), clasificación… */
export function parseElectricRows(html: string): ElectricVersion[] {
  return [...html.matchAll(/<tr[^>]*data-ri="[\s\S]*?<\/tr>/g)]
    .map(row => [...row[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(cell => clean(cell[1]!)))
    .map(cells => ({ brand: cells[0] ?? "", model: cells[1] ?? "", batteryKwh: Number(cells[3]), rangeKm: Number(cells[5]) }))
    // Hay filas cargadas con error: una batería de 1 kWh o una autonomía de 5.000 km no es un auto.
    .filter(row => row.brand && row.model && row.batteryKwh >= 5 && row.batteryKwh <= 200 && row.rangeKm >= 60 && row.rangeKm <= 1_000);
}

export function electricByModel(versions: readonly ElectricVersion[], models: readonly CareModel[], readAt: string): Map<string, CareElectric> {
  const result = new Map<string, CareElectric>();
  for (const version of versions) {
    // El nombre más largo que coincide: «Yuan Plus» antes que «Yuan».
    const slug = recallModels({ title: `${version.brand} ${version.model}`, product: "" }, models)[0];
    if (!slug) continue;
    const previous = result.get(slug);
    result.set(slug, {
      minKwh: Math.min(previous?.minKwh ?? Infinity, version.batteryKwh),
      maxKwh: Math.max(previous?.maxKwh ?? 0, version.batteryKwh),
      minKm: Math.min(previous?.minKm ?? Infinity, version.rangeKm),
      maxKm: Math.max(previous?.maxKm ?? 0, version.rangeKm),
      versions: (previous?.versions ?? 0) + 1,
      readAt,
    });
  }
  return result;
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
