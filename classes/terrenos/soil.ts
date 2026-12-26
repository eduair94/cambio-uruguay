import { fetchJson } from "../rentals/net";
import { plain } from "./text";
import type { LandFlood, LandGeo, LandSoil, LandSoilCategory } from "./types";

/**
 * Two maps of the State, asked for one point each: the land categories of the approved plans (DINOT,
 * Ministry of Housing) and the flood areas drawn by DINAGUA. Neither covers the whole country, so no
 * answer means "not mapped", never "allowed" or "dry".
 */
const SERVICES = "https://sit.mvot.gub.uy/arcgis/rest/services";
const CATEGORY = `${SERVICES}/01_INOT/ORDENAMIENTO_TERRITORIAL/MapServer/61/query`;
const FLOOD = `${SERVICES}/07_EXTERNO/Dinagua/MapServer/identify`;
const USER_AGENT = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com; contact via site)";
export const SOIL_FRESH_DAYS = 180;

/** ~11 m: adverts of one plot share the answer. */
export const soilKey = (geo: LandGeo): string => `${geo.lat.toFixed(4)},${geo.lng.toFixed(4)}`;

function categoryOf(name: string): LandSoilCategory | null {
  const text = plain(name);
  if (/\bsuburban/.test(text)) return "suburbano";
  if (/\burban/.test(text)) return "urbano";
  return /\brural/.test(text) ? "rural" : null;
}

const clean = (value: unknown): string => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 160);

/** Several plans can cover one point. When they name different categories the answer is none of them. */
export function readCategory(payload: unknown): { category: LandSoilCategory | null; instrument: string } | null {
  const features = (payload as { features?: Array<{ attributes?: Record<string, unknown> }> } | null)?.features;
  if (!Array.isArray(features)) return null;
  const found = features.flatMap(feature => {
    const category = categoryOf(String(feature.attributes?.NOMBRE ?? ""));
    return category ? [{ category, instrument: clean(feature.attributes?.NOMBRE_INSTRUM) }] : [];
  });
  const agreed = new Set(found.map(item => item.category)).size === 1;
  return { category: agreed ? found[0]!.category : null, instrument: agreed ? found[0]!.instrument : "" };
}

const FLOOD_LAYERS: Array<[number, LandFlood]> = [[2, "alta"], [3, "media"], [4, "media"], [6, "costera"], [5, "baja"]];
/** The most severe area the point falls in. */
export function readFlood(payload: unknown): LandFlood | null | undefined {
  const results = (payload as { results?: Array<{ layerId?: unknown }> } | null)?.results;
  if (!Array.isArray(results)) return undefined;
  const layers = new Set(results.map(item => Number(item.layerId)));
  return FLOOD_LAYERS.find(([id]) => layers.has(id))?.[1] ?? null;
}

const query = (params: Record<string, string>): string => new URLSearchParams({ ...params, f: "json" }).toString();
const ask = (url: string): Promise<unknown> =>
  fetchJson<unknown>(url, { headers: { "user-agent": USER_AGENT, accept: "application/json" }, timeoutMs: 20_000, retries: 1 });

/** `null` = the service did not answer: nothing is stored and the point is asked again next time. */
export async function askSoil(geo: LandGeo, readAt: string): Promise<LandSoil | null> {
  const point = `${geo.lng},${geo.lat}`;
  const category = readCategory(await ask(`${CATEGORY}?${query({
    geometry: point, geometryType: "esriGeometryPoint", inSR: "4326", spatialRel: "esriSpatialRelIntersects",
    outFields: "NOMBRE,NOMBRE_INSTRUM", returnGeometry: "false",
  })}`));
  if (!category) return null;
  const box = 0.01;
  const flood = readFlood(await ask(`${FLOOD}?${query({
    geometry: point, geometryType: "esriGeometryPoint", sr: "4326", layers: "all:2,3,4,5,6", tolerance: "0",
    mapExtent: [geo.lng - box, geo.lat - box, geo.lng + box, geo.lat + box].join(","), imageDisplay: "400,400,96", returnGeometry: "false",
  })}`));
  if (flood === undefined) return null;
  return { ...category, flood, readAt };
}
